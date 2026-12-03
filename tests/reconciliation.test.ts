import test from 'node:test';
import assert from 'node:assert/strict';
import {initialConfig, dateKey, daysInMonth, dayStatus, type Config, type Attendance} from '../lib/model.ts';
import {buildCsvPrompt} from '../lib/csv-prompt.ts';
import {validateChronology, importCsv, blank, assess, total, validateMonth, exportDecision, mergeImport, type Records} from '../lib/attendance.ts';
import {buildDocx, documentXml} from '../lib/word.ts';
import {template} from '../lib/word-template.ts';

const config: Config = {...initialConfig(), month: 11, year: 2026,
  employee: {name: 'PRIVATE EMPLOYEE', position: 'PRIVATE DESIGNATION'}, office: 'PRIVATE OFFICE',
  signatory: {name: 'PRIVATE SIGNATORY', position: 'PRIVATE TITLE'},
  schedule: {off: [0, 6], hours: ['08:00', '12:00', '13:00', '17:00']}, exceptions: {}};
const header = 'date,am_in,am_out,pm_in,pm_out\n';
const record = (times: string[], date = '2026-11-03'): Attendance => ({date, am_in: times[0], am_out: times[1], pm_in: times[2], pm_out: times[3]});

for (const [year, month, days] of [[2027, 2, 28], [2028, 2, 29], [2026, 4, 30], [2026, 12, 31]]) {
  test(`prompt reporting period ${year}-${month} has ${days} calendar dates`, () => {
    const c = {...config, year, month}, prompt = buildCsvPrompt(c);
    assert.ok(prompt.includes(`Start date: ${dateKey(year, month, 1)}`));
    assert.ok(prompt.includes(`End date: ${dateKey(year, month, days)}`));
    assert.ok(prompt.includes(`Expected number of calendar dates: ${days}`));
    assert.ok(!prompt.includes('[DYNAMIC'));
  });
}
test('prompt updates immediately with configuration and excludes all personal data', () => {
  const first = buildCsvPrompt(config);
  assert.match(first, /Reporting month: November 2026/);
  assert.match(first, /08:00–12:00/);
  assert.match(first, /13:00–17:00/);
  const next = buildCsvPrompt({...config, month: 2, year: 2028, schedule: {...config.schedule, hours: ['07:00', '11:00', '12:30', '16:30']}});
  assert.notEqual(next, first);
  assert.match(next, /February 2028/);
  assert.match(next, /07:00–11:00/);
  for (const value of [config.employee.name, config.employee.position, config.office, config.signatory.name, config.signatory.position]) assert.ok(!first.includes(value));
});
test('prompt supplies no default prescribed hours for empty or incomplete sessions', () => {
  const prompt = buildCsvPrompt({...config, schedule: {...config.schedule, hours: ['', '', '', '']}});
  assert.equal((prompt.match(/no prescribed schedule has been supplied/g) ?? []).length, 2);
  assert.match(buildCsvPrompt({...config, schedule: {...config.schedule, hours: ['08:00', '', '', '']}}), /configured session is incomplete or invalid/);
});
test('prompt contains complete format, reconciliation, source verification and output instructions', () => {
  const prompt = buildCsvPrompt(config);
  for (const text of ['Attend. Report', 'Timecard Report', 'continuation row', 'side by side',
    'am_in: Select the earliest', 'am_out: Select the latest', 'pm_in: Select the earliest', 'pm_out: Select the latest',
    'am_in ≤ am_out ≤ pm_in ≤ pm_out', 'intermediate fields are empty', 'date,am_in,am_out,pm_in,pm_out',
    'Never output a row containing an unresolved chronological inversion', '12:00 AM to 00:00',
    'Do not automatically remove attendance punches', 'different employees', 'Example 8', 'After the CSV',
    'not proof that the selected record is officially authoritative', 'Do not simply sort all four timestamps']) assert.ok(prompt.includes(text), text);
});

const chronologicalCases: [string, string[], 'valid' | 'error' | 'warning'][] = [
  ['complete', ['07:25', '12:00', '13:00', '18:30'], 'valid'],
  ['morning reversed', ['12:00', '07:25', '13:00', '18:30'], 'error'],
  ['afternoon reversed', ['07:25', '12:00', '18:30', '13:00'], 'error'],
  ['midday overlap', ['07:25', '12:19', '12:14', '18:30'], 'error'],
  ['missing two intermediate fields', ['18:30', '', '', '07:25'], 'error'],
  ['missing afternoon arrival', ['', '12:30', '', '11:30'], 'error'],
  ['equal midday', ['07:25', '12:00', '12:00', '18:30'], 'warning'],
  ['equal across blank fields', ['07:25', '', '', '07:25'], 'warning'],
  ['morning only', ['07:25', '12:00', '', ''], 'valid'],
  ['afternoon only', ['', '', '12:35', '17:00'], 'valid'],
  ['no midday punches', ['07:25', '', '', '18:30'], 'valid'],
  ['all blank', ['', '', '', ''], 'valid'],
  ['legitimate unusual hours', ['00:01', '10:01', '13:49', '23:59'], 'valid'],
];
for (const [name, times, expected] of chronologicalCases) test(`chronology: ${name}`, () => {
  const a = record(times), original = {...a}, issues = validateChronology(a);
  assert.equal(issues.some(i => i.severity === 'error'), expected === 'error');
  assert.equal(issues.some(i => i.severity === 'warning'), expected === 'warning');
  assert.deepEqual(a, original, 'never repair source values');
  for (const i of issues) {assert.equal(i.date, a.date); assert.ok(i.fields.length); assert.ok(i.action); assert.ok(Object.keys(i.originalValues).length);}
});
test('invalid times are errors, never string comparisons', () => {
  const issues = validateChronology(record(['8:00', '25:00', 'N/A', '17:00']));
  assert.equal(issues.filter(i => i.code === 'INVALID_TIME').length, 3);
});
test('every preceding populated field is compared and implicated fields are identified', () => {
  const issues = validateChronology(record(['18:00', '08:00', '13:00', '17:00']));
  assert.ok(issues.some(i => i.fields.includes('am_in') && i.fields.includes('pm_out')));
  assert.ok(issues.some(i => i.fields.includes('am_in') && i.fields.includes('pm_in')));
});
test('unusual session assignments are warnings using configured boundaries, never blocking errors', () => {
  const r = assess(config, 3, record(['14:00', '15:00', '16:00', '18:00']));
  assert.ok(r.details.some(i => i.code === 'SESSION_REVIEW' && i.severity === 'warning'));
  assert.ok(!r.details.some(i => i.severity === 'error'));
  const noHours = {...config, schedule: {...config.schedule, hours: ['', '', '', ''] as Config['schedule']['hours']}};
  assert.ok(!assess(noHours, 3, record(['14:00', '15:00', '16:00', '18:00'])).details.some(i => i.code === 'SESSION_REVIEW'));
});
for (const scope of ['all', 'am', 'pm'] as const) test(`chronology applies during ${scope} suspension and suppresses undertime`, () => {
  const a = record(['18:30', '', '', '07:25']);
  const c = {...config, exceptions: {[a.date]: {label: 'SUSPENDED', scope}}};
  const check = assess(c, 3, a);
  assert.ok(check.details.some(i => i.code === 'CHRONOLOGY'));
  assert.equal(check.deficit, null);
  assert.equal(exportDecision(c, {[a.date]: a}, true).allowed, false);
});
test('chronology is checked on regular non-working days and holidays', () => {
  const a = record(['18:30', '', '', '07:25'], '2026-11-01');
  assert.ok(assess(config, 1, a).details.some(i => i.code === 'CHRONOLOGY'));
  assert.ok(assess({...config, exceptions: {[a.date]: {label: 'HOLIDAY', scope: 'all'}}}, 1, a).details.some(i => i.code === 'CHRONOLOGY'));
});
test('partial suspension expects only active session punches; hidden values are retained', () => {
  const c = {...config, exceptions: {'2026-11-03': {label: 'SUSPENDED', scope: 'am' as const}}};
  const a = record(['', '', '13:05', '17:00']);
  const check = assess(c, 3, a);
  assert.equal(check.state, 'complete'); assert.equal(check.deficit, 5); assert.equal(check.details.length, 0);
  const hidden = {...a, am_in: '08:00'};
  assert.equal(assess(c, 3, hidden).details[0].code, 'HIDDEN_PUNCHES');
  assert.equal(hidden.am_in, '08:00');
});
test('blank working dates are missing, blank holidays are not expected, neither means absence or zero undertime', () => {
  assert.equal(assess(config, 3, blank('2026-11-03')).state, 'missing');
  const off = assess(config, 1, blank('2026-11-01'));
  assert.equal(off.state, 'not-expected'); assert.equal(off.details.length, 0);
  assert.equal(assess(config, 3, blank('2026-11-03')).deficit, null);
  assert.ok(total(config, {}).unresolved > 0);
});

const row = '2026-11-03,07:25,12:04,12:06,18:30';
for (const [name, csv] of [
  ['plain', header + row], ['fenced', '```csv\n' + header + row + '\n```'],
  ['AI prose', 'Here is the CSV:\n```csv\n' + header + row + '\n```\nReview: check your images.'],
  ['BOM', '\uFEFF' + header + row], ['CRLF', (header + row).replaceAll('\n', '\r\n')],
  ['whitespace', ' \n' + header + row + '\n '], ['empty fields', header + '2026-11-03,,,,'],
  ['quoted fields', header + '"2026-11-03","07:25","12:04","12:06","18:30"'],
]) test(`CSV supports ${name}`, () => {
  const result = importCsv(csv, config);
  assert.deepEqual(result.errors, []); assert.equal(Object.keys(result.records).length, 30);
});
test('unsorted source dates are normalized and omitted dates become blank without absence classification', () => {
  const result = importCsv(header + '2026-11-04,,,,\n' + row, config);
  assert.equal(result.records['2026-11-03'].pm_out, '18:30');
  assert.deepEqual(Object.keys(result.records), Array.from({length: 30}, (_, i) => dateKey(2026, 11, i + 1)));
  assert.deepEqual(result.records['2026-11-02'], blank('2026-11-02'));
});
for (const [name, csv] of [
  ['duplicates', header + row + '\n' + row], ['invalid date', header + '2026-11-31,,,,'],
  ['invalid leap date', header + '2026-02-29,,,,'], ['out of month', header + '2026-12-03,,,,'],
  ['incorrect headers', 'date,in,out\n2026-11-03,,'], ['extra column', header + row + ',note'],
  ['missing column', header + '2026-11-03,,,'], ['invalid time', header + '2026-11-03,7:25,,,'],
  ['placeholder', header + '2026-11-03,NULL,,,'], ['malformed quote', header + '"2026-11-03,,,,'],
  ['ambiguous blocks', '```csv\n' + header + row + '\n```\n```csv\n' + header + row + '\n```'],
  ['unfenced duplicate dataset', '```csv\n' + header + row + '\n```\n' + header + row],
]) test(`structural import rejects ${name} and preserves previous state`, () => {
  const old = {'2026-11-03': record(['08:00', '12:00', '13:00', '17:00'])};
  const result = importCsv(csv, config);
  assert.ok(result.errors.length, name); assert.deepEqual(result.records, {}); assert.equal(mergeImport(old, result), old);
});
test('invalid non-leap February date and leap date use calendar validity', () => {
  assert.equal(importCsv(header + '2027-02-29,,,,', {...config, year: 2027, month: 2}).structuralIssues[0].code, 'INVALID_DATE');
  assert.equal(importCsv(header + '2028-02-29,,,,', {...config, year: 2028, month: 2}).errors.length, 0);
});
test('chronological errors are editable imports, never structural rejection', () => {
  const result = importCsv(header + '2026-11-03,07:25,12:19,12:14,18:30', config);
  assert.equal(result.errors.length, 0);
  assert.ok(result.issues.some(i => i.code === 'CHRONOLOGY' && i.severity === 'error'));
  assert.equal(mergeImport({}, result)['2026-11-03'].am_out, '12:19');
});
test('import summary counts dates and follows expected sessions', () => {
  const c = {...config, exceptions: {'2026-11-03': {label: 'SUSPENDED', scope: 'am' as const}}};
  const records = {'2026-11-03': record(['', '', '13:00', '17:00']), '2026-11-04': record(['08:00', '12:00', '13:00', '17:00'], '2026-11-04')};
  const v = validateMonth(c, records);
  assert.equal(v.summary.calendarDates, 30); assert.equal(v.summary.recordedDates, 2); assert.equal(v.summary.completeRecords, 1);
  assert.ok(!v.warnings.some(i => i.date === '2026-11-01' || i.date === '2026-11-03'));
});

function completeMonth(c: Config): Records {
  const records: Records = {};
  for (let d = 1; d <= daysInMonth(c.year, c.month); d++) {
    const date = dateKey(c.year, c.month, d);
    records[date] = dayStatus(c, d)?.scope === 'all' ? blank(date) : record(['08:00', '12:00', '13:00', '17:00'], date);
  }
  return records;
}
test('valid attendance permits final DOCX export with no warnings', () => {
  const records = completeMonth(config);
  assert.equal(exportDecision(config, records).allowed, true);
  assert.ok(buildDocx(config, records).length > 0);
});
test('blocking errors cannot be bypassed by warning confirmation; correction permits export', () => {
  const records = completeMonth(config);
  records['2026-11-03'].am_out = '13:19';
  assert.equal(exportDecision(config, records, true).allowed, false);
  assert.throws(() => buildDocx(config, records, true), /blocking errors/);
  records['2026-11-03'].am_out = '12:00';
  assert.ok(buildDocx(config, records).length > 0);
});
test('required document details block export and malformed active-month dates cannot bypass validation', () => {
  assert.throws(() => buildDocx({...config, employee: {name: '', position: ''}}, completeMonth(config), true), /blocking errors/);
  assert.equal(exportDecision(config, {'2026-11-31': blank('2026-11-31')}, true).allowed, false);
});
test('warning-only export requires confirmation; absent source punches stay blank', () => {
  const records = completeMonth(config);
  records['2026-11-03'].am_out = '';
  assert.throws(() => buildDocx(config, records), /review warnings/);
  assert.ok(buildDocx(config, records, true).length > 0);
  assert.equal(records['2026-11-03'].am_out, '');
  assert.ok(total(config, records).unresolved > 0);
});
test('DOCX template layout, package entries and two identical copies remain intact', () => {
  const c = {...config, exceptions: {'2026-11-03': {label: 'SUSPENDED', scope: 'am' as const}, '2026-11-04': {label: 'SUSPENDED', scope: 'pm' as const}}};
  const xml = documentXml(c, completeMonth(c));
  const tables = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g)!;
  assert.equal(tables.length, 10); // Five original template tables per copy.
  // The original template has minor per-copy border/style differences; preserve those.
  // Both copies must carry exactly the same text and attendance values.
  const text = (table: string) => [...table.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => m[1]);
  assert.deepEqual(tables.slice(0, 5).map(text), tables.slice(5).map(text));
  assert.equal((xml.match(/>SUSPENDED<\/w:t>/g) ?? []).length, 4);
  for (const tag of ['sectPr', 'pgSz', 'pgMar', 'cols']) {
    assert.equal(xml.match(new RegExp(`<w:${tag}[^>]*>`))?.[0], template.document.match(new RegExp(`<w:${tag}[^>]*>`))?.[0]);
  }
  const bytes = buildDocx(c, completeMonth(c), true), view = new DataView(bytes.buffer);
  let offset = 0;
  const entries: Record<string, Uint8Array> = {};
  while (view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 18, true), nameLength = view.getUint16(offset + 26, true), extra = view.getUint16(offset + 28, true);
    const name = new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLength));
    const start = offset + 30 + nameLength + extra;
    entries[name] = bytes.slice(start, start + size); offset = start + size;
  }
  assert.deepEqual(Object.keys(entries).sort(), [...Object.keys(template.entries), 'word/document.xml'].sort());
  for (const [name, base64] of Object.entries(template.entries)) {
    if (name === 'word/document.xml') continue;
    assert.deepEqual(entries[name], new Uint8Array(Buffer.from(base64, 'base64')), name);
  }
  assert.match(new TextDecoder().decode(entries['word/document.xml']), /w:type="column"/);
});
