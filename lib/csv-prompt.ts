import {dateKey, daysInMonth, monthName, type Config} from './model.ts';
import {minutes} from './attendance.ts';

function sessionHours(start: string, end: string): string {
  if (!start && !end) return 'Not provided — no prescribed schedule has been supplied for this session.';
  if (minutes(start) === null || minutes(end) === null || minutes(start)! >= minutes(end)!) {
    return 'Not provided — the configured session is incomplete or invalid. Do not assume office hours.';
  }
  return start + '–' + end + ' (24-hour notation)';
}

/** Standalone transcription instructions. Deliberately excludes all personal details. */
export function buildCsvPrompt(config: Config): string {
  const count = daysInMonth(config.year, config.month);
  return `# BIOMETRIC ATTENDANCE TRANSCRIPTION AND RECONCILIATION

## HIGH PRIORITY: BEST-EFFORT TRANSCRIPTION

Ordinary cellphone photographs are expected inputs. They may be rotated, angled, affected by perspective distortion, uneven lighting, glare, partial blur, or ambiguous timestamps. These imperfections are not grounds for rejecting otherwise usable attendance data.

Handle uncertainty at the field level, not by rejecting the entire document. Return all confidently readable timestamps whose employee, reporting period, date, and attendance-field associations can be verified. Leave only affected uncertain fields blank and describe them in the separate review section. An unreadable field, row, or report must not prevent extraction from other readable, verified records.

Do not request replacement photographs before extracting and returning the available readable data as CSV. After returning that CSV, you may identify specific unreadable areas that would benefit from a clearer photograph.

The application supports incomplete CSV attendance and lets the employee manually correct or complete fields after checking the source. This CSV is intermediate transcription data, not an officially certified DTR. Include every calendar date in the selected month; incomplete means blank attendance fields, not omitted dates or altered columns.

Best effort does not permit guessing, fabricated timestamps, unresolved chronological inversions, or combining records with unverified employee or reporting-period associations. If no eligible timestamps can be verified, return the reporting month's dates with blank attendance fields and explain the limitation separately.

## A. Purpose and context

I am preparing a Philippine government Daily Time Record (DTR), Civil Service Form No. 48.

I use a DTR Generator application that imports daily attendance records through CSV.

I may attach one or more photographs of printed biometric attendance reports covering the same employee and reporting month.

These reports may originate from different biometric machines or attendance systems. Their recorded timestamps may differ, and one report may contain attendance punches missing from another.

Your task is to accurately read, classify, reconcile, and validate actual recorded attendance timestamps.

You are not authorized to invent, estimate, adjust, or complete missing attendance timestamps.

Assume that you have no prior knowledge of my application or office procedures beyond the instructions provided here.

## B. Reporting period

Reporting month: ${monthName(config.month)} ${config.year}

Start date: ${dateKey(config.year, config.month, 1)}

End date: ${dateKey(config.year, config.month, count)}

Expected number of calendar dates: ${count}

Prescribed morning office hours: ${sessionHours(config.schedule.hours[0], config.schedule.hours[1])}

Prescribed afternoon office hours: ${sessionHours(config.schedule.hours[2], config.schedule.hours[3])}

Use prescribed office hours only as contextual guidance when identifying work sessions.

Prescribed hours are not actual attendance timestamps.

Never substitute prescribed hours for missing biometric punches.

## C. Required attendance fields

Each calendar date contains four attendance fields:

1. am_in — arrival for the morning work session.
2. am_out — departure from the morning work session, usually around the lunch break.
3. pm_in — arrival for the afternoon work session, usually around the lunch break.
4. pm_out — departure from the afternoon work session.

These are work-session labels, not strict AM/PM clock classifications.

An AM departure may occur after 12:00 noon.

An afternoon arrival may occur before 12:00 noon.

For example:

- IN at 07:25 AM may represent am_in.
- OUT at 12:04 PM may represent am_out.
- IN at 12:06 PM may represent pm_in.
- OUT at 06:30 PM may represent pm_out.

Do not classify timestamps solely according to whether they contain an AM or PM suffix.

## D. Recognize biometric report formats

There are two commonly encountered report formats.

### Format A: Attend. Report

This report typically has the heading Attend. Report.

Its columns typically include:

- Date
- Week
- Time1 In
- Time1 Out
- Time2 In
- Time2 Out
- Overtime In
- Overtime Out

Use the following direct mapping:

- Time1 In → am_in
- Time1 Out → am_out
- Time2 In → pm_in
- Time2 Out → pm_out

Important:

The printed report may divide the month into two date sections positioned side by side.

For example, days 1–16 may appear on the left and days 17–30 or 31 on the right.

Inspect both date sections and extract readable entries from each; unreadable cells do not invalidate other entries.

Do not interpret the two side-by-side sections as separate employees.

Ignore overtime columns, attendance totals, late counts, absence counts, salary information, signatures, and unrelated information.

Asterisks, colors, and other annotations beside timestamps must not change the recorded time.

For example, 08:29* must be transcribed as 08:29.

### Format B: Timecard Report

This report typically has the heading Timecard Report.

Its columns typically include:

- Date
- IN
- OUT
- Work Time
- Daily Total
- Note

Unlike Format A, this report does not explicitly separate morning and afternoon sessions.

A single date may have multiple continuation rows.

A continuation row may contain a timestamp even when the date column is blank.

Inspect every continuation row belonging to each date before moving to the next date; retain readable punches even if another continuation row is unreadable.

A blank date cell on a continuation row does not mean that the timestamp belongs to the next calendar date.

Use the recorded IN/OUT direction, the sequence of punches, prescribed office hours if supplied, and complementary records from other reports to identify the appropriate attendance field.

For example:

IN 07:25 AM  
OUT 12:04 PM  
IN 12:06 PM  
OUT 06:30 PM

Correct classification:

am_in = 07:25  
am_out = 12:04  
pm_in = 12:06  
pm_out = 18:30

Do not automatically assign the first IN to am_in when the morning arrival is missing and the only IN clearly belongs to the afternoon session.

Do not automatically assign the first OUT to am_out when the only recorded OUT clearly belongs to the afternoon departure.

Notes such as Missing IN or Missing OUT are attendance-system annotations.

They do not authorize you to invent a missing timestamp.

Retain actual recorded timestamps even when these notes appear.

Ignore Work Time, Daily Total, and calculated attendance durations.

If the report does not match either known format, examine its actual headings and structure. Report any unresolved mapping uncertainty.

## E. Extraction procedure

Before combining any records:

1. Verify the employee and reporting period of each attached report before using its entries.
2. Confirm that reports being combined belong to the same employee and selected reporting period. Exclude mismatched reports or reports whose identity or period cannot be verified, and continue with other verified reports.
3. Inspect each report independently and extract its readable entries.
4. Associate each readable timestamp with its date.
5. Identify its recorded IN or OUT direction.
6. Classify it into the appropriate attendance field; leave uncertain associations blank.
7. Only then reconcile corresponding fields across reports.

Never combine attendance records belonging to different employees.

Never move a timestamp to another date.

Never treat a missing report entry as proof that another report's entry is incorrect.

When an image is rotated or angled, read it in the appropriate orientation and process readable entries normally. Rotation alone is not a reason to withhold CSV.

Do not guess unreadable text; leave the affected field blank and continue extracting other readable fields.

## F. Mandatory conflict-resolution rules

When two or more biometric reports provide different timestamps for the same employee, date, and attendance field, apply these rules:

- am_in: Select the earliest confidently classified morning IN.
- am_out: Select the latest confidently classified morning OUT.
- pm_in: Select the earliest confidently classified afternoon IN.
- pm_out: Select the latest confidently classified afternoon OUT.

In short:

EARLIER IN, LATER OUT.

Apply this rule independently to each of the four attendance fields.

Do not compare an AM IN against a PM IN merely because both are IN punches.

Do not compare an AM OUT against a PM OUT merely because both are OUT punches.

Only reconcile timestamps representing the same attendance field.

If one report has a confidently classified timestamp and another report has no corresponding readable timestamp, retain the available timestamp. An unreadable report is not evidence against readable values from another verified report.

If multiple reports contain the same timestamp for the same field, treat them as duplicates.

Never average, round, offset, or adjust timestamps.

Never compensate for possible differences between biometric machine clocks.

The selected timestamp must appear exactly in at least one source report, except for conversion from 12-hour to 24-hour notation.

The earlier-IN/later-OUT rule is a reconciliation preference, not proof that the selected record is officially authoritative.

List conflicting source values and selected values separately so that the employee can verify them before certifying the DTR.

## G. Mandatory chronological order

For each calendar date, all populated attendance fields must follow this sequence:

am_in ≤ am_out ≤ pm_in ≤ pm_out

This rule applies even when one or more intermediate fields are empty.

For example:

07:25,12:04,12:06,18:30

This is valid.

07:25,12:19,12:14,18:30

This is invalid because afternoon arrival precedes morning departure.

18:30,,,07:25

This is also invalid, even though the two intermediate fields are missing.

Never output a row containing an unresolved chronological inversion. Leave the affected conflicting fields blank as described below and return the remaining reliable data.

Equal consecutive timestamps are permissible only when explicitly supported by the source records. Flag these for manual review.

Chronological validity takes precedence over the earlier-IN/later-OUT preference.

If applying the reconciliation rules produces an invalid chronological sequence:

1. Reinspect the original reports.
2. Recheck the field classification of the affected timestamps.
3. Consider alternative explicitly recorded timestamps belonging to the same field.
4. Use an alternative only when supported by reliable source evidence and a valid chronological sequence.
5. If multiple possible interpretations remain or the conflict cannot be resolved confidently, leave the affected fields blank.
6. Report the unresolved conflict separately.

Do not swap an IN timestamp with an OUT timestamp.

Do not simply sort all four timestamps and assign them to the four columns.

Do not change a timestamp to force chronological order.

Do not silently discard conflicting records without explaining the uncertainty.

## H. Missing and uncertain attendance

Leave the corresponding CSV field empty when:

- No timestamp is recorded.
- The timestamp is unreadable.
- The date association is uncertain.
- The attendance field cannot be confidently identified.
- An unresolved chronological conflict remains.
- Multiple interpretations are equally plausible.

Do not invent timestamps to produce complete four-punch attendance records.

Do not use prescribed office hours to fill missing entries.

Do not copy a timestamp from another date.

Do not automatically classify missing attendance as absence.

Do not automatically remove attendance punches because they fall on a Friday, Saturday, Sunday, holiday, suspension, or another non-working day.

The DTR application handles non-working day classifications separately.

Preserve genuine recorded attendance whenever it can be confidently classified.

## I. Worked examples

### Example 1: Complete attendance

Source records:

IN 07:25 AM  
OUT 12:04 PM  
IN 12:06 PM  
OUT 06:30 PM

Correct CSV row:

${dateKey(config.year, config.month, 3)},07:25,12:04,12:06,18:30

### Example 2: Conflicting reports

Report A:

AM IN: 07:24  
AM OUT: 12:00  
PM IN: 12:07  
PM OUT: 18:32

Report B:

AM IN: 07:25  
AM OUT: 12:04  
PM IN: 12:05  
PM OUT: 18:30

Correct CSV row:

${dateKey(config.year, config.month, 4)},07:24,12:04,12:05,18:32

Reason:

- Earlier AM IN selected.
- Later AM OUT selected.
- Earlier PM IN selected.
- Later PM OUT selected.

### Example 3: Complementary reports

Report A:

AM IN: 07:24  
PM OUT: 18:32

Report B:

AM OUT: 12:00  
PM IN: 12:05

Correct CSV row:

${dateKey(config.year, config.month, 5)},07:24,12:00,12:05,18:32

### Example 4: Missing midday punches

Source records:

AM IN: 07:25  
PM OUT: 18:30

Correct CSV row:

${dateKey(config.year, config.month, 6)},07:25,,,18:30

Do not invent midday punches.

### Example 5: Afternoon-only attendance

Source records:

Afternoon IN: 12:35  
Afternoon OUT: 17:00

Correct CSV row:

${dateKey(config.year, config.month, 7)},,,12:35,17:00

Do not move the afternoon timestamps into the morning columns.

### Example 6: Unresolved chronological conflict

Source records:

AM IN: 07:25  
AM OUT: 12:19  
PM IN: 12:14  
PM OUT: 18:30

If no reliable alternative exists, the correct CSV row is:

${dateKey(config.year, config.month, 8)},07:25,,,18:30

Report the unresolved midday timestamps separately.

### Example 7: No attendance recorded

Correct CSV row:

${dateKey(config.year, config.month, 9)},,,,

### Example 8: Legitimate early morning departure

Source records:

AM IN: 06:57  
AM OUT: 10:01  
PM IN: 13:49  
PM OUT: 18:06

Correct CSV row:

${dateKey(config.year, config.month, 10)},06:57,10:01,13:49,18:06

Do not reject genuine timestamps merely because they differ from normal office hours.

### Example 9: Partially blurry report

The employee, month, date, and column headings are readable. On day 11, only AM IN 07:25 and PM OUT 18:30 are legible; both midday cells are blurred. Day 12 is readable with AM IN 07:24, AM OUT 12:00, PM IN 12:05, and PM OUT 18:32.

Return these CSV rows rather than withholding the report:

${dateKey(config.year, config.month, 11)},07:25,,,18:30
${dateKey(config.year, config.month, 12)},07:24,12:00,12:05,18:32

Review: day 11 AM OUT and PM IN are unreadable. Preserve the readable fields on both dates.

### Example 10: Two reports where only one is readable

Both reports have verified matching employee and reporting-period headings. Report A clearly records day 13 as AM IN 07:24, AM OUT 12:00, PM IN 12:05, and PM OUT 18:32. Report B's attendance cells are unreadable.

Correct CSV row:

${dateKey(config.year, config.month, 13)},07:24,12:00,12:05,18:32

Review: Report B could not contribute readable timestamps. Return Report A's data without waiting for a replacement of Report B.

### Example 11: One isolated unreadable timestamp

For a verified date and employee, AM IN is 07:25, AM OUT is unreadable, PM IN is 12:06, and PM OUT is 18:30.

Correct CSV row with only AM OUT blank:

${dateKey(config.year, config.month, 14)},07:25,,12:06,18:30

Review: only day 14 AM OUT needs source clarification; do not blank the other three fields.

### Example 12: Rotated but readable report

A photograph is rotated 90 degrees. After reading it in the appropriate orientation, the employee, month, date, headings, and punches are clear: IN 07:25 AM, OUT 12:04 PM, IN 12:06 PM, OUT 06:30 PM.

Process it normally and return:

${dateKey(config.year, config.month, 15)},07:25,12:04,12:06,18:30

No replacement photograph or blank fields are needed merely because of rotation.

All dates and timestamps in these examples are illustrative and must never be copied into the actual output unless independently present in the supplied reports.

## J. Mandatory verification before output

Verify the extracted data before returning the final answer. This pass checks supported timestamps and records limitations; it does not require every source cell or report to be readable.

Check the following:

1. Each attached report has been inspected for usable data; any unreadable report or unverified identity/period is identified in the review section.
2. Both side-by-side sections of any Attend. Report have been inspected, retaining readable entries and noting unreadable areas.
3. Continuation rows of any Timecard Report have been inspected, retaining readable punches and noting unresolved rows.
4. Every selected timestamp appears in the correct source report.
5. Every timestamp belongs to the correct calendar date.
6. Every timestamp is assigned to the appropriate attendance field.
7. Earlier-IN/later-OUT rules have been applied correctly.
8. All populated timestamps follow chronological order.
9. Missing and unresolved fields remain blank.
10. Every calendar date in the reporting period appears exactly once.
11. All dates are sorted in ascending order.
12. Every CSV row has exactly five fields.

## K. Strict CSV specification

Use exactly these column names:

date,am_in,am_out,pm_in,pm_out

Requirements:

- Dates must use YYYY-MM-DD.
- Times must use HH:mm in 24-hour notation.
- Convert 12:00 AM to 00:00.
- Convert 12:00 PM to 12:00.
- Preserve actual recorded hours and minutes.
- Include every valid calendar date in the specified reporting month.
- Include each date exactly once.
- Sort dates in ascending chronological order.
- Each row must contain exactly five comma-separated fields.
- Missing values must be empty.
- Do not use NULL, N/A, ABSENT, dashes, or other placeholders.
- Do not add weekday names, employee names, notes, or extra columns.
- Do not include explanations inside the CSV.

## L. Required response format

First, output the CSV for every calendar date inside one fenced code block, including all reliable timestamps and leaving uncertain attendance fields blank.

After the CSV, provide a separate review section containing:

1. Conflicting timestamps between reports and which values were selected.
2. Unresolved chronological conflicts.
3. Unreadable or unclassifiable timestamps.
4. Unusual or duplicate punches requiring manual verification.
5. Dates with incomplete attendance records, where relevant.

For each issue, identify the date, attendance field, original recorded values, and selected value where readable and applicable, plus the reason for review. Describe unreadable or unverified source areas without inventing their dates, identities, or values.

Clearly distinguish resolved conflicts from unresolved uncertainties.

Do not repeat the entire CSV as a separate table.

If there are no issues, state that clearly.

Extract as much reliable data as possible. Preserve accuracy for each individual timestamp. Leave uncertain fields blank rather than withholding the entire CSV.

Never fabricate, adjust, or assume attendance timestamps.`;
}
