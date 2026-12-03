import {dateKey, daysInMonth, dayStatus, type Config, type Attendance} from './model.ts';
import {issue, type AttendanceIssue, type TimeField} from './issues.ts';
export type {TimeField, AttendanceIssue};
export const fields = ['am_in', 'am_out', 'pm_in', 'pm_out'] as const;
export const fieldLabels = {am_in: 'AM arrival', am_out: 'AM departure', pm_in: 'PM arrival', pm_out: 'PM departure'};
export type Records = Record<string, Attendance>;
export const blank = (date: string): Attendance => ({date, am_in: '', am_out: '', pm_in: '', pm_out: ''});
export function minutes(s: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return null;
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}

/** Validate source punches even when a date exception hides them in the document. */
export function validateChronology(a: Attendance): AttendanceIssue[] {
  const issues: AttendanceIssue[] = [];
  const preceding: {field: TimeField; value: number}[] = [];
  for (const field of fields) {
    if (!a[field]) continue;
    const value = minutes(a[field]);
    if (value === null) {
      issues.push(issue('INVALID_TIME', 'error', `${fieldLabels[field]} (${a[field]}) must use HH:mm.`,
        'Enter a valid 24-hour time or clear the field.', a.date, [field], {[field]: a[field]}));
      continue;
    }
    for (const previous of preceding) {
      if (value > previous.value || value === previous.value && previous !== preceding.at(-1)) continue;
      const earlier = value < previous.value;
      issues.push(issue(earlier ? 'CHRONOLOGY' : 'EQUAL_TIMES', earlier ? 'error' : 'warning',
        `${fieldLabels[field]} (${a[field]}) is ${earlier ? 'earlier than' : 'identical to'} ${fieldLabels[previous.field]} (${a[previous.field]}). Verify the original biometric report.`,
        earlier ? 'Correct or clear an affected field using the source report.' : 'Confirm both equal timestamps against the source report.',
        a.date, [previous.field, field], {[previous.field]: a[previous.field], [field]: a[field]}));
    }
    preceding.push({field, value});
  }
  return issues;
}

// RFC-style quoted cells, escaped quotes, CRLF and multiline quoted values.
export function parseRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, closed = false;
  const push = () => {row.push(cell.trim()); cell = ''; closed = false;};
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      if (ch === '"') {if (raw[i + 1] === '"') {cell += '"'; i++;} else {quoted = false; closed = true;}}
      else cell += ch;
      continue;
    }
    if (ch === '"' && !cell.trim() && !closed) {cell = ''; quoted = true;}
    else if (ch === ',') push();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      push(); if (row.some(Boolean)) rows.push(row); row = [];
    } else if (closed && !/\s/.test(ch) || ch === '"') throw Error('Malformed CSV quoting.');
    else if (!closed) cell += ch;
  }
  if (quoted) throw Error('Unclosed CSV quote.');
  push(); if (row.some(Boolean)) rows.push(row);
  return rows;
}

const header = 'date,am_in,am_out,pm_in,pm_out';
const expectedHeader = (row: string[]) => row.length === 5 && row.join(',').toLowerCase() === header;
function extractCsv(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '').trim();
  const blocks = [...text.matchAll(/^\s*(`{3,}|~{3,})[^\r\n]*\r?\n([\s\S]*?)^\s*\1\s*$/gm)];
  if (!blocks.length) return text;
  const candidates = blocks.filter(b => {
    try {return expectedHeader(parseRows(b[2].trim())[0] ?? []);} catch {return /^\s*date\s*,/i.test(b[2]);}
  });
  if (candidates.length !== 1) throw Error(candidates.length > 1 ?
    'Multiple CSV blocks found. Paste only the intended CSV.' : 'No CSV block with the expected header found. Paste only the intended CSV.');
  let outside = text;
  for (const block of blocks) outside = outside.replace(block[0], '');
  if (/^\s*date\s*,\s*am_in\s*,/im.test(outside)) throw Error('Multiple CSV datasets found. Paste only the intended CSV.');
  return candidates[0][2].trim();
}

export function importCsv(raw: string, c: Config) {
  const records: Records = {}, structuralIssues: AttendanceIssue[] = [], sourceDates: string[] = [];
  const fail = (code: AttendanceIssue['code'], message: string, date?: string) =>
    structuralIssues.push(issue(code, 'error', message, 'Correct the CSV and import again. Existing attendance is unchanged.', date));
  const result = () => ({records: structuralIssues.length ? {} as Records : records,
    errors: structuralIssues.map(i => i.message),
    // Keep legacy import feedback scoped to supplied rows; workspace validation includes omitted dates.
    warnings: structuralIssues.length ? [] : sourceDates.flatMap(k => assess(c, Number(k.slice(-2)), records[k]).details.filter(i => i.severity === 'warning').map(i => i.message)),
    structuralIssues,
    issues: structuralIssues.length ? structuralIssues : sourceDates.flatMap(k => assess(c, Number(k.slice(-2)), records[k]).details),
    sourceDates,
  });
  let rows: string[][];
  try {rows = parseRows(extractCsv(raw));}
  catch (e) {fail(String(e).includes('Multiple CSV') ? 'CSV_AMBIGUOUS' : 'CSV_STRUCTURE', (e as Error).message); return result();}
  if (!rows.length || !expectedHeader(rows[0])) {fail('CSV_HEADERS', `Expected header: ${header}`); return result();}
  const seen = new Set<string>();
  for (const [i, row] of rows.slice(1).entries()) {
    const line = i + 2;
    if (row.length !== 5) {fail('CSV_STRUCTURE', `Row ${line}: expected five columns.`); continue;}
    const [date, ...times] = row;
    const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7)), day = Number(date.slice(-2));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
      fail('INVALID_DATE', `Row ${line}: ${date} is not a valid calendar date.`, date); continue;
    }
    if (year !== c.year || month !== c.month) {fail('OUTSIDE_PERIOD', `Row ${line}: ${date} is outside the selected month.`, date); continue;}
    if (seen.has(date)) {fail('DUPLICATE_DATE', `Row ${line}: duplicate date ${date}.`, date); continue;}
    seen.add(date);
    if (times.some(t => t !== '' && minutes(t) === null)) {
      const invalid = fields.filter((_, n) => times[n] !== '' && minutes(times[n]) === null);
      structuralIssues.push(issue('INVALID_TIME', 'error', `Row ${line}: invalid time; use HH:mm.`,
        'Correct the CSV time format and import again.', date, invalid, Object.fromEntries(invalid.map(f => [f, times[fields.indexOf(f)]]))));
      continue;
    }
    records[date] = {date, am_in: times[0], am_out: times[1], pm_in: times[2], pm_out: times[3]};
    sourceDates.push(date);
  }
  if (!sourceDates.length && !structuralIssues.length) fail('CSV_STRUCTURE', 'No attendance rows found.');
  if (!structuralIssues.length) {
    const supplied = {...records};
    for (const key of Object.keys(records)) delete records[key];
    for (let d = 1; d <= daysInMonth(c.year, c.month); d++) {
      const key = dateKey(c.year, c.month, d);
      records[key] = supplied[key] ?? blank(key);
    }
    sourceDates.sort();
  }
  return result();
}

/** A failed structural import never changes the previous draft. */
export function mergeImport(previous: Records, result: ReturnType<typeof importCsv>): Records {
  return result.errors.length ? previous : {...previous, ...result.records};
}
export function scheduleValid(c: Config) {
  const h = c.schedule.hours.map(minutes);
  return h.every(v => v !== null) && h[0]! < h[1]! && h[1]! <= h[2]! && h[2]! < h[3]!;
}
export function assess(c: Config, d: number, a: Attendance) {
  const status = dayStatus(c, d), details = validateChronology(a);
  const required = fields.filter((_, i) => status?.scope !== 'all' && status?.scope !== (i < 2 ? 'am' : 'pm'));
  const missing = required.filter(f => !a[f]);
  const hidden = fields.filter((f, i) => a[f] && (status?.scope === 'all' || status?.scope === (i < 2 ? 'am' : 'pm')));
  if (hidden.length) details.push(issue('HIDDEN_PUNCHES', 'warning',
    `Recorded punches are retained but hidden in the DTR by ${status?.label}${status?.scope === 'all' ? '' : ` (${status?.scope.toUpperCase()})`}.`,
    'Confirm the intended date status against the source before export, or change the calendar exception.',
    a.date, hidden, Object.fromEntries(hidden.map(f => [f, a[f]]))));
  if (missing.length) details.push(issue('MISSING_PUNCHES', 'warning',
    `${fields.some(f => a[f]) ? 'Incomplete attendance' : 'Attendance missing'}: ${missing.map(f => fieldLabels[f]).join(', ')}. Undertime is unavailable.`,
    'Verify the source. Leave unrecorded punches blank; blank attendance is not classified as absence.', a.date, missing));
  let deficit = 0;
  const valid = scheduleValid(c), errors = details.some(i => i.severity === 'error');
  if (valid) {
    // Use supplied session boundaries only; unusual times remain valid source data.
    const amStart = minutes(c.schedule.hours[0])!, amEnd = minutes(c.schedule.hours[1])!;
    const pmStart = minutes(c.schedule.hours[2])!, pmEnd = minutes(c.schedule.hours[3])!;
    const unusual = fields.filter(f => {
      const value = minutes(a[f]);
      if (value === null) return false;
      return f === 'am_in' ? value >= pmStart : f === 'am_out' ? value > pmEnd :
        f === 'pm_in' ? value < amStart : value <= amEnd;
    });
    if (unusual.length) details.push(issue('SESSION_REVIEW', 'warning',
      'Recorded times fall outside the corresponding prescribed session. Verify the session assignment; source times are retained.',
      'Check the original IN/OUT direction. Unusual hours alone are not an error.', a.date, unusual,
      Object.fromEntries(unusual.map(f => [f, a[f]]))));
  }
  if (valid && !errors && !missing.length && required.length) {
    for (const i of [0, 2]) {
      if (!required.includes(fields[i])) continue;
      const x = minutes(a[fields[i]])!, y = minutes(a[fields[i + 1]])!;
      const p = minutes(c.schedule.hours[i])!, q = minutes(c.schedule.hours[i + 1])!;
      deficit += Math.min(q - p, Math.max(0, x - p) + Math.max(0, q - y));
    }
  }
  const state = errors ? 'error' : !required.length ? 'not-expected' : missing.length ?
    (required.some(f => a[f]) ? 'incomplete' : 'missing') : 'complete';
  return {details, issues: details.map(i => i.message), state, required,
    deficit: valid && !errors && !missing.length && required.length ? deficit : null};
}
export function total(c: Config, records: Records) {
  let sum = 0, unresolved = 0;
  for (let d = 1; d <= daysInMonth(c.year, c.month); d++) {
    if (dayStatus(c, d)?.scope === 'all') continue;
    const k = dateKey(c.year, c.month, d), r = assess(c, d, records[k] ?? blank(k));
    if (r.deficit === null) unresolved++; else sum += r.deficit;
  }
  return {sum, unresolved};
}
export function validateMonth(c: Config, records: Records) {
  const dates = Array.from({length: daysInMonth(c.year, c.month)}, (_, i) => {
    const date = dateKey(c.year, c.month, i + 1), record = records[date] ?? blank(date);
    return {date, record, ...assess(c, i + 1, record)};
  });
  const issues = dates.flatMap(d => d.details);
  for (const [label, value] of [['Employee name', c.employee.name], ['Employee position', c.employee.position],
    ['Signatory name', c.signatory.name], ['Signatory position', c.signatory.position]]) {
    if (!value.trim()) issues.push(issue('REQUIRED_CONFIG', 'error', `${label} is required.`, 'Complete Employee & signatory details.'));
  }
  if (!scheduleValid(c)) issues.push(issue('OFFICE_HOURS', 'warning',
    'Prescribed office hours are missing, incomplete or out of order. Undertime cannot be computed.',
    'Set valid prescribed hours, or confirm export with undertime left blank.'));
  const prefix = dateKey(c.year, c.month, 1).slice(0, 7) + '-';
  for (const [key, a] of Object.entries(records)) {
    if (!key.startsWith(prefix)) continue;
    if (!dates.some(d => d.date === key) || a.date !== key) issues.push(issue('INVALID_DATE', 'error',
      `Attendance date ${a.date} does not match a valid date in the active month.`, 'Correct or clear the record.', key));
  }
  const errors = issues.filter(i => i.severity === 'error'), warnings = issues.filter(i => i.severity === 'warning');
  return {dates, issues, errors, warnings, summary: {
    calendarDates: dates.length,
    recordedDates: dates.filter(d => fields.some(f => d.record[f])).length,
    completeRecords: dates.filter(d => fields.every(f => !!d.record[f])).length,
    incompleteRecords: dates.filter(d => d.required.some(f => !d.record[f])).length,
    errors: errors.length, warnings: warnings.length,
  }};
}
export function exportDecision(c: Config, records: Records, warningsConfirmed = false) {
  const validation = validateMonth(c, records);
  return {...validation, allowed: validation.errors.length === 0 && (validation.warnings.length === 0 || warningsConfirmed)};
}
