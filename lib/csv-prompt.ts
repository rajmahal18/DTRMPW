import {monthName,type Config} from './model.ts';

/** Canonical concise transcription template; validation remains inside the application. */
export function buildCsvPrompt(config:Config):string{
 return `Extract and reconcile the attendance records from all attached biometric reports for ${monthName(config.month)} ${config.year}.

Use the MPW Attendance Report as the primary reference and the Division Timecard Report as a supplementary source, especially for lunch departure and return.

The two biometric machines operate independently. Missed punches can cause misleading IN/OUT labels in the Division Timecard Report, so use the actual timestamps, chronological sequence, and attendance context rather than relying strictly on those labels.

Prefer earlier arrivals and later departures when corresponding records conflict. Use your judgment to determine the most sensible assignment of recorded timestamps to the four attendance fields.

Ensure chronological order, maximize the use of readable records, and leave genuinely missing punches blank. Never invent timestamps. Briefly flag uncertain interpretations for review.

Return the complete monthly attendance as CSV with these exact columns:

date,am_in,am_out,pm_in,pm_out

Use YYYY-MM-DD and 24-hour HH:mm formats. Include every calendar date of the month. Output the CSV in a code block.`;
}
