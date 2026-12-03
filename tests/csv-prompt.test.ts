import test from 'node:test';
import assert from 'node:assert/strict';
import {initialConfig, dateKey} from '../lib/model.ts';
import {buildCsvPrompt} from '../lib/csv-prompt.ts';
import {importCsv} from '../lib/attendance.ts';

const config = {...initialConfig(), year: 2026, month: 11};

test('best-effort instructions precede other master prompt sections and cover expected photo imperfections', () => {
  const prompt = buildCsvPrompt(config);
  const priority = prompt.indexOf('## HIGH PRIORITY: BEST-EFFORT TRANSCRIPTION');
  assert.ok(priority > 0 && priority < prompt.indexOf('## A. Purpose and context'));
  for (const instruction of ['Ordinary cellphone photographs are expected inputs', 'rotated, angled',
    'perspective distortion', 'uneven lighting', 'glare', 'partial blur', 'ambiguous timestamps',
    'Handle uncertainty at the field level', 'Return all confidently readable timestamps',
    'An unreadable field, row, or report must not prevent extraction',
    'Do not request replacement photographs before extracting and returning',
    'After returning that CSV', 'manually correct or complete fields',
    'intermediate transcription data, not an officially certified DTR']) assert.ok(prompt.includes(instruction), instruction);
});

test('readability and verification instructions do not require all-or-nothing document acceptance', () => {
  const prompt = buildCsvPrompt(config);
  for (const obsolete of ['Accuracy is more important than completeness', 'Read both sections completely.',
    'If the images cannot be read reliably, explain the limitation instead of guessing.',
    'Perform a complete verification pass before returning the final answer.',
    'All attached reports have been inspected.', 'have been read.',
    'First, output the complete CSV inside one fenced code block.']) assert.ok(!prompt.includes(obsolete), obsolete);
  assert.ok(prompt.includes('it does not require every source cell or report to be readable'));
  assert.ok(prompt.includes('unreadable cells do not invalidate other entries'));
  assert.ok(prompt.includes('retain readable punches even if another continuation row is unreadable'));
  assert.ok(prompt.includes('An unreadable report is not evidence against readable values from another verified report'));
  assert.ok(prompt.includes('Describe unreadable or unverified source areas without inventing their dates, identities, or values'));
  const closing = 'Extract as much reliable data as possible. Preserve accuracy for each individual timestamp. Leave uncertain fields blank rather than withholding the entire CSV.';
  assert.equal(prompt.split(closing).length - 1, 1);
  assert.ok(prompt.indexOf(closing) > prompt.indexOf('## L. Required response format'));
});

test('best effort preserves identity, period, source, reconciliation, chronology and exact-schema safeguards', () => {
  const prompt = buildCsvPrompt(config);
  for (const instruction of ['employee, reporting period, date, and attendance-field associations can be verified',
    'Exclude mismatched reports or reports whose identity or period cannot be verified, and continue with other verified reports',
    "If no eligible timestamps can be verified, return the reporting month's dates with blank attendance fields",
    'incomplete means blank attendance fields, not omitted dates or altered columns',
    'Never fabricate, adjust, or assume attendance timestamps', 'Every selected timestamp appears in the correct source report',
    'am_in: Select the earliest', 'am_out: Select the latest', 'pm_in: Select the earliest', 'pm_out: Select the latest',
    'am_in ≤ am_out ≤ pm_in ≤ pm_out', 'Never output a row containing an unresolved chronological inversion',
    'leave the affected fields blank', 'After the CSV, provide a separate review section',
    'Use exactly these column names:\n\ndate,am_in,am_out,pm_in,pm_out',
    'Attend. Report', 'Timecard Report', 'Start date: 2026-11-01', 'End date: 2026-11-30']) assert.ok(prompt.includes(instruction), instruction);
});

const examples = [
  {number: 9, title: 'Partially blurry report', days: [11, 12], times: ['07:25,,,18:30', '07:24,12:00,12:05,18:32'], review: 'both midday cells are blurred'},
  {number: 10, title: 'Two reports where only one is readable', days: [13], times: ['07:24,12:00,12:05,18:32'], review: 'verified matching employee and reporting-period headings'},
  {number: 11, title: 'One isolated unreadable timestamp', days: [14], times: ['07:25,,12:06,18:30'], review: 'only AM OUT blank'},
  {number: 12, title: 'Rotated but readable report', days: [15], times: ['07:25,12:04,12:06,18:30'], review: 'No replacement photograph or blank fields are needed merely because of rotation'},
];
for (const example of examples) test(`best-effort worked example: ${example.title}`, () => {
  // The examples must remain usable for any selected period, including both kinds of February.
  for (const [year, month] of [[2027, 2], [2028, 2], [2026, 4], [2026, 12]]) {
    const c = {...config, year, month}, prompt = buildCsvPrompt(c);
    const section = prompt.split(`### Example ${example.number}: ${example.title}\n`)[1]?.split(/\n(?:### Example|## J\.)/)[0];
    assert.ok(section, example.title);
    assert.ok(section.includes(example.review));
    const rows = section.match(/^\d{4}-\d{2}-\d{2},.*$/gm) ?? [];
    assert.deepEqual(rows, example.days.map((day, i) => `${dateKey(year, month, day)},${example.times[i]}`));
    const imported = importCsv('date,am_in,am_out,pm_in,pm_out\n' + rows.join('\n'), c);
    assert.deepEqual(imported.errors, []);
    assert.ok(!imported.issues.some(i => i.severity === 'error'));
  }
});
