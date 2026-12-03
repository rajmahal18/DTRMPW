'use client';
import {Dialog} from './dialog';
import type {AttendanceIssue} from '../lib/issues';

export function ExportReview({warnings, close, confirm}: {warnings: AttendanceIssue[]; close: () => void; confirm: () => void}) {
  const labels: Partial<Record<AttendanceIssue['code'], string>> = {
    MISSING_PUNCHES: 'Dates with missing or incomplete attendance', HIDDEN_PUNCHES: 'Dates with punches hidden by a date status',
    EQUAL_TIMES: 'Identical consecutive timestamps', OFFICE_HOURS: 'Missing or invalid prescribed office hours',
    SESSION_REVIEW: 'Dates requiring work-session confirmation',EMPTY_ATTENDANCE:'No attendance timestamps recorded',
  };
  const counts = new Map<AttendanceIssue['code'], number>();
  for (const warning of warnings) counts.set(warning.code, (counts.get(warning.code) ?? 0) + 1);
  return <Dialog title="Review before download" close={close}>
    <p>Some attendance needs review. Check the source records and intended date statuses before downloading.</p>
    <ul className="export-issues">{[...counts].map(([code, count]) => <li key={code}>{labels[code] ?? 'Attendance requiring manual review'}: <b>{count}</b></li>)}</ul>
    {warnings.filter(i => i.code === 'HIDDEN_PUNCHES').map((i, n) => <p className="issue-warning" key={n}><b>{i.date}:</b> {i.message} {i.action}</p>)}
    <details><summary>Review all warning details</summary><ul className="export-issues">{warnings.map((i, n) => <li key={n}><strong>{i.date ? i.date + ': ' : ''}</strong>{i.message} {i.action}</li>)}</ul></details>
    <p className="muted">Missing punches remain blank. This confirmation does not certify attendance.</p>
    <button className="primary" onClick={confirm}>Confirm and download</button>
  </Dialog>;
}
