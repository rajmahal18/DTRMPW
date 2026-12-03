'use client';
import {AlertCircle, AlertTriangle, CheckCircle2} from 'lucide-react';
import {dateKey, daysInMonth, dayStatus, weekday, weekdays, type Config} from '../lib/model';
import {assess, blank, fields, fieldLabels, type Records} from '../lib/attendance';

export type ReviewFilter = 'all' | 'errors' | 'warnings' | 'incomplete';
export function AttendanceReview({config: c, records, setRecord, filter, setFilter}: {
  config: Config; records: Records; setRecord: (date: string, field: typeof fields[number], value: string) => void;
  filter: ReviewFilter; setFilter: (filter: ReviewFilter) => void;
}) {
  const rows = Array.from({length: daysInMonth(c.year, c.month)}, (_, i) => {
    const d = i + 1, date = dateKey(c.year, c.month, d), record = records[date] ?? blank(date);
    return {d, date, record, result: assess(c, d, record), status: dayStatus(c, d)};
  });
  const matches = (r: typeof rows[number], f: ReviewFilter) => f === 'all' ||
    (f === 'errors' ? r.result.details.some(i => i.severity === 'error') :
      f === 'warnings' ? r.result.details.some(i => i.severity === 'warning') : r.result.required.some(k => !r.record[k]));
  const labels: Record<ReviewFilter, string> = {all: 'All dates', errors: 'Errors', warnings: 'Warnings', incomplete: 'Incomplete records'};
  const visible = rows.filter(r => matches(r, filter));
  return <>
    <div className="review-filters" role="group" aria-label="Attendance review filters">
      {(Object.keys(labels) as ReviewFilter[]).map(f => <button key={f} className={filter === f ? 'chosen' : ''}
        aria-pressed={filter === f} onClick={() => setFilter(f)}>{labels[f]} <span>{rows.filter(r => matches(r, f)).length}</span></button>)}
    </div>
    <div className="attendance-list">{visible.length === 0 && <p className="muted">No dates match this filter.</p>}
      {visible.map(({d, date, record: a, result: r, status: s}) => {
        const errors = r.details.filter(i => i.severity === 'error'), warnings = r.details.filter(i => i.severity === 'warning');
        const stateLabel = errors.length ? 'Chronological correction required' : r.state === 'not-expected' ? 'No attendance expected' :
          r.state === 'missing' ? 'Attendance missing' : r.state === 'incomplete' ? 'Attendance incomplete' : 'Attendance complete';
        return <div key={date} id={`attendance-${date}`} tabIndex={-1} className={`attendance-row ${errors.length ? 'has-error' : ''}`}>
          <div className="attendance-day"><strong>{errors.length ? <AlertCircle size={14} aria-label="Error"/> : warnings.length ? <AlertTriangle size={14} aria-label="Warning"/> : <CheckCircle2 size={14} aria-label="No issues"/>}{d} · {weekdays[weekday(c.year, c.month, d)].slice(0, 3)}</strong>
            <small>{s ? `${s.scope === 'all' ? '' : s.scope.toUpperCase() + ' '}${s.label}` : 'Working day'}</small></div>
          <div className="attendance-times">{fields.map((f, j) => {
            const invalid = errors.some(i => i.fields.includes(f));
            const hidden = s?.scope === 'all' || s?.scope === (j < 2 ? 'am' : 'pm');
            const hints=['Arrival at work','Departure for lunch','Return from lunch','Departure from work'];
            return <label key={f} title={hints[j]}><span>{['AM In','AM Out','PM In','PM Out'][j]}{hidden ? ' (hidden)' : ''}</span>
              <input aria-label={`${date} ${f}`} aria-invalid={invalid || undefined} aria-describedby={`${date}-issues`}
                title={fieldLabels[f]+': '+hints[j]} type="time" value={a[f]} onChange={e => setRecord(date, f, e.target.value)}/></label>;
          })}</div>
          <div className={`attendance-result ${errors.length?'issue-error':''}`}><small>Status</small>{stateLabel}</div>
          <div id={`${date}-issues`} className="row-issues">
            {errors.map((issue,i)=><p key={i} className="issue-error">{issue.message}</p>)}
            {warnings.length>0&&<details><summary>Review notes</summary>{warnings.map((issue,i)=><p key={i}>{issue.message}</p>)}</details>}
          </div>
        </div>;
      })}
    </div>
  </>;
}
