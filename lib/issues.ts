import type {Attendance} from './model.ts';

export type TimeField = Exclude<keyof Attendance, 'date'>;
export type IssueCode = 'CSV_STRUCTURE' | 'CSV_HEADERS' | 'CSV_AMBIGUOUS' | 'INVALID_DATE' |
  'OUTSIDE_PERIOD' | 'DUPLICATE_DATE' | 'INVALID_TIME' | 'CHRONOLOGY' | 'EQUAL_TIMES' |
  'MISSING_PUNCHES' | 'HIDDEN_PUNCHES' | 'OFFICE_HOURS' | 'REQUIRED_CONFIG' | 'SESSION_REVIEW' | 'SCHEDULE' | 'EMPTY_ATTENDANCE';
export type AttendanceIssue = {
  code: IssueCode;
  severity: 'error' | 'warning';
  date?: string;
  fields: TimeField[];
  message: string;
  originalValues: Partial<Record<TimeField, string>>;
  action: string;
};

export function issue(
  code: IssueCode, severity: AttendanceIssue['severity'], message: string,
  action: string, date?: string, fields: TimeField[] = [],
  originalValues: AttendanceIssue['originalValues'] = {},
): AttendanceIssue {
  return {code, severity, date, fields, message, action, originalValues};
}
