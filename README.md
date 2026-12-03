# DTR Generator v1.1.1

Browser-based utility for Philippine government Civil Service Form No. 48. Generates editable, two-copy DOCX files from employee details, work schedules, calendar exceptions and attendance CSV. No authentication, database, AI API or server-side attendance processing.

## Run locally

Use Node 22.13+ (Node 22 or 24 recommended).

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

```sh
npm run check
npm run test:docx
```

`check` runs the automated tests, lint checks, TypeScript checks and production build. Lint uses TypeScript's unused-local/unused-parameter checks and a JavaScript syntax check; the project does not install ESLint. Static output is in `out/`.

## Workflow

1. Enter employee and verifying official details, reporting month, prescribed office hours if available, regular non-working days and calendar exceptions.
2. Select **Copy ChatGPT prompt**, attach biometric report pictures in your own ChatGPT conversation and paste the prompt. Crop unrelated employees' details and follow office rules before sharing images with any external service.
3. Paste the resulting CSV into the app and select **Import CSV**.
4. Review the summary and use **Errors**, **Warnings** or **Incomplete records** to locate affected dates. Compare values with the original reports and correct or clear fields manually.
5. Select **Download DOCX**. Resolve blocking errors first. If warnings remain, review the warning summary and confirm the intended date statuses before downloading.
6. Open the Word document and verify both copies before certifying or printing.

## Dynamic ChatGPT prompt

`lib/csv-prompt.ts` exports the pure, typed `buildCsvPrompt(config)` function. The copied prompt always uses the current reporting month, year, exact start/end dates, number of calendar dates and configured morning/afternoon hours. Changes take effect immediately. Missing or incomplete session hours are explicitly described as not provided; no default office hours are invented. Employee, signatory, position and office details are excluded.

v1.1.1 adds high-priority best-effort transcription for ordinary cellphone photographs with rotation, perspective, lighting or blur problems. The prompt requires returning all readable, verified data before asking for replacement photographs, leaving uncertainty in individual fields and reporting it separately. Incomplete CSV is supported for manual correction; it is intermediate transcription data, not an officially certified DTR. Employee/period verification and all existing accuracy safeguards still apply.

The self-contained instructions cover two biometric report formats:

- **Attend. Report:** maps Time1 In/Out to morning arrival/departure and Time2 In/Out to afternoon arrival/departure; reads both side-by-side date sections and ignores overtime/totals.
- **Timecard Report:** reads every IN/OUT continuation row, including rows with blank date cells, before assigning work sessions. Session labels are not determined solely by an AM/PM suffix.

For confidently classified corresponding fields from the same employee and month, the prompt selects earlier AM IN, later AM OUT, earlier PM IN and later PM OUT. It retains complementary punches, does not adjust machine clocks, and requires separate reporting of conflicting source and selected values. Chronological validity takes priority. Unreadable or unresolved fields stay blank; timestamps are never invented, sorted into new fields or copied from another date. Genuine recorded punches on non-working days are retained.

**Preview prompt** opens a keyboard-accessible modal with the complete prompt and a copy action. Clipboard failures open this preview so the text can be selected manually.

## CSV import and review

The existing schema is unchanged:

```csv
date,am_in,am_out,pm_in,pm_out
2026-11-03,07:25,12:04,12:06,18:30
2026-11-04,07:25,,,18:30
```

Dates use `YYYY-MM-DD`; times use 24-hour `HH:mm`; missing values are empty. Supports plain CSV, quoted cells, UTF-8 BOM, CRLF/LF, surrounding whitespace and one identifiable fenced CSV block inside a ChatGPT response. Surrounding explanations outside that fenced block are excluded. Multiple candidate CSV datasets are rejected rather than selected automatically. For an unfenced response containing explanations, paste only its CSV portion.

Invalid headers, column counts, dates, out-of-month dates, duplicate date rows, quoting and time formats reject the entire import and preserve previous attendance. Structurally valid rows with chronological errors are imported into the editable workspace. Rows are normalized into calendar order without changing times; omitted dates become blank records, not absences.

Replacing existing punches requires confirmation. An import replaces the selected month's attendance, including omitted dates, while retaining other months. Cancelling replacement preserves the draft.

The live summary reports calendar dates, dates with recorded attendance, complete four-punch records, expected records missing punches, blocking errors and warnings. Expected sessions follow the configured non-working days and exceptions. An AM suspension normally expects only afternoon punches; a full-day holiday expects none. The editor distinguishes no attendance expected, attendance missing, attendance incomplete and chronological correction required.

## Validation and document safeguards

The pure validator compares each valid populated field with preceding populated fields:

```text
am_in ≤ am_out ≤ pm_in ≤ pm_out
```

It catches inversions across empty fields as well as midday overlaps. All retained punches are validated, including punches on non-working days, holidays and full/partial suspensions. Date status never conceals an invalid source time. Fields remain editable even when their date status hides them in the printed form. The app never automatically rearranges, deletes, rounds or repairs source values.

Typed issues include a code, severity, date/affected fields where applicable, explanation, original values and corrective action.

- **Errors block DOCX export:** invalid times/dates, chronological inversions and missing required document details. Structural CSV errors block import. The export button directs users to the first blocking error.
- **Warnings require confirmation:** missing expected punches, identical consecutive times, hidden punches, unavailable office hours and session assignments outside the supplied schedule boundaries. Unusual times alone are not invalid; there are no hardcoded office-hour cutoffs.

Both the UI and `buildDocx` revalidate current data at export. Warning confirmation cannot bypass errors. `buildDocx(config, records, warningsConfirmed)` requires explicit confirmation for warning-only data; a two-argument call is permitted only when no warnings remain. `documentXml` is a low-level preview/template renderer, not a final export API.

Hidden-punch warnings identify the date and status before export. The confirmation explicitly covers warnings and date statuses. Original punches remain in memory even when the DOCX shows a merged non-working-day label.

## Undertime

Undertime remains a provisional schedule-based estimate: late arrival plus early departure per required session, capped at session duration, without overtime offsets. Confirm office policy before official use. Required missing/invalid punches, chronological errors or missing/invalid prescribed hours make a daily computation unavailable. Blank attendance is neither zero undertime nor automatically a full-day deficit. The workspace labels incomplete monthly totals as partial; unresolved totals remain blank in the document. Separate Saturday hours are not implemented.

## Word template and privacy

`lib/word.ts` fills the sanitized OOXML template in `lib/word-template.ts`, derived from the original `.doc` through a one-time LibreOffice conversion. The dependency-free ZIP writer assembles the DOCX in the browser. Original page setup, fonts, borders, two copies, column break, certification, signatures, 31 date slots and conditional cell merging are preserved. Employee designation replaces the original `(Name)` caption. Office/division is optional metadata and is not printed. Template regeneration requires a local reference DOCX, Python and lxml (`scripts/build-template.py`).

There is no biometric image upload, image storage, automatic AI request or automatic personal-data transmission. CSV and raw attendance remain in memory and disappear on reload. Opt-in **Remember** persists only details, schedules, saved signatories, presets and theme under the existing `dtr.preferences.v1` key. Existing preferences remain compatible. **Clear saved personal information** clears saved preferences and the current draft after confirmation.

AI transcription can still be wrong. The application validates imported values but does not independently inspect original biometric images, establish source authority, detect every plausible misclassification or verify that a source timestamp actually exists. Source verification and certification remain the employee's responsibility. Overnight work spanning calendar dates is outside the current same-day four-field model; verify such records before using this utility.

## Deployment (Vercel)

Import the repository using Vercel's Next.js preset and Node 22.x or 24.x. No environment variables, API keys or database are needed. `vercel.json` uses `.next` for Next.js manifest lookup, overriding a stale dashboard `out` setting; do not change it to `out`. Singapore function region `sin1` is retained. Static files are served through Vercel's global CDN. For an ordinary static host, publish `out/` after a successful build.

## Verification

Executed for v1.1.0: all 73 automated tests, lint/static checks, strict TypeScript checks and the Next.js production build pass. Browser QA passed against both the development server and the generated production static export, including an actual DOCX download and desktop/mobile layout checks. Synthetic July 2026 and February 2028 DOCX samples were generated successfully. Word rendering remains limited as described below.

v1.1.0 automated coverage includes prompt periods/leap years/privacy, formats and reconciliation instructions, chronological validation across missing/hidden fields, CSV rejection/state preservation, summaries, warning confirmation, export blocking, undertime and original DOCX package/layout properties. All prior tests are retained; the original ZIP test now explicitly confirms its warning-only fixture.

`npm run test:docx` writes synthetic July 2026 and February 2028 DOCX samples to ignored `artifacts/qa/`. Package tests check unchanged non-document ZIP entries, page/column settings, partial-session merges and identical attendance/text content in both original template copies. The original template contains minor per-copy styling differences, which remain intact.

For optional browser QA, run the dev server and start a dedicated Chrome instance with remote debugging on port 9223, then run `npm run test:browser`. The dependency-free CDP script tests live prompt copy (with a clipboard stub), clipboard failure, dialog focus/Escape, invalid import repair, first-error navigation, export rejection/confirmed download, replacement cancellation, hidden punches, preferences and mobile widths of 320/375/390/768px plus desktop at 1365px. Screenshots and synthetic downloads are written to ignored `artifacts/qa/`. Use a dedicated test browser/profile; the script enters synthetic data and clears its saved preferences.

`powershell -NoProfile -File scripts/word-qa.ps1` optionally opens the synthetic samples read-only in an installed Microsoft Word, measures pagination and exports PDFs. In this implementation environment Word COM could not start (`0x80070520`: a specified logon session does not exist). Actual Word rendering, page count and physical printing therefore remain unverified. The HTML preview is approximate; long names can wrap. Inspect both samples in Word and print at actual size before official use.

See [CHANGELOG.md](CHANGELOG.md) for release changes.
