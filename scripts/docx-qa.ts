import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {initialConfig, dateKey, daysInMonth, dayStatus, type Config} from '../lib/model.ts';
import {blank, type Records} from '../lib/attendance.ts';
import {buildDocx} from '../lib/word.ts';

const directory = join(process.cwd(), 'artifacts', 'qa');
mkdirSync(directory, {recursive: true});
for (const [year, month] of [[2026, 7], [2028, 2]]) {
  const c: Config = {...initialConfig(), year, month, employee: {name: 'QA Employee', position: 'Engineer II'},
    signatory: {name: 'QA Signatory', position: 'Director'},
    schedule: {off: [5, 6, 0], hours: ['08:00', '12:00', '13:00', '17:00']}, exceptions: {
      [dateKey(year, month, 1)]: {label: 'SUSPENDED', scope: 'am'},
      [dateKey(year, month, 2)]: {label: 'SUSPENDED', scope: 'pm'},
    }};
  const records: Records = {};
  for (let d = 1; d <= daysInMonth(year, month); d++) {
    const date = dateKey(year, month, d), status = dayStatus(c, d), a = blank(date);
    if (status?.scope !== 'all') {
      if (status?.scope !== 'am') {a.am_in = '08:05'; a.am_out = '12:00';}
      if (status?.scope !== 'pm') {a.pm_in = '13:00'; a.pm_out = '17:00';}
    }
    records[date] = a;
  }
  const file = join(directory, `DTR-QA-${year}-${String(month).padStart(2, '0')}.docx`);
  writeFileSync(file, buildDocx(c, records));
  console.log('Generated synthetic sample: ' + file);
}
