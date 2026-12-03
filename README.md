# DTR Generator v1.2.0

Browser-based utility for preparing an editable Philippine government Civil Service Form No. 48. Uses the existing Word template to generate two DTR copies side by side. No authentication, database, external AI API, paid service or server-side attendance processing.

## Run and verify

Use Node 22.13+ (Node 22 or 24 recommended).

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Validation commands:

```sh
npm run check
npm run test:docx
npm run test:preview
```

`check` runs the automated tests, lint/static checks, strict TypeScript checks and production build. Lint uses TypeScript unused-local/unused-parameter checks and JavaScript syntax checks; ESLint is not installed. `next build` produces the static site in `out/`.

## Six-step workflow

1. **Details:** employee full name, signatory name/designation, month and year, and optional Remember preference. The reporting period defaults to the current month/year in Asia/Manila. Saved signatories are available in a small expandable section.
2. **Schedule:** choose four-day, five-day, custom, or a schedule change during the month. Check the live calendar before continuing.
3. **Calendar:** select dates individually or use an inclusive date range. Apply holidays, suspensions, travel orders, leave, official business, working-day overrides or custom remarks. Continue immediately if there are no special dates.
4. **Import:** copy the AI prompt, manually open ChatGPT, attach biometric pictures there, and paste the returned CSV. An expandable prompt provides a copy fallback. No images are uploaded by this application.
5. **Review:** check the compact summary, filter problematic dates and edit or clear timestamps against verified source records. Return to Calendar or Schedule without losing attendance.
6. **Download:** review the full two-copy preview and download the editable Word document. After download, download again, return to Review or start another DTR.

The horizontal stepper marks completed/current/upcoming steps. Back and Continue stay in consistent locations. Previously reached steps are clickable. Required details and valid schedules must be completed before advancing; chronological errors prevent entry to Download and cannot be bypassed by warning confirmation. Selecting an option does not advance automatically.

The permanent side preview, employee designation/office fields, prescribed office-hour inputs, undertime estimates and dedicated master-prompt dialog have been removed from the standard workflow. Theme support, saved signatories and optional saved schedules remain available.

## Work schedules and transitions

New users default to **Monday–Friday**, with Saturday/Sunday off. Four-day schedules use Monday–Thursday with Friday/Saturday/Sunday off. Custom toggles explicitly select **working** weekdays.

A changing schedule has a previous regular schedule, an effective date within the selected reporting month and a new schedule. Both sides support four-day, five-day and custom choices. The new schedule applies **on** the effective date; earlier dates use the previous schedule. Changes on the first or last date are supported. The November 16, 2026 transition used in tests is illustrative, not a hardcoded policy.

`Schedule.off` remains the backward-compatible regular baseline. Optional `Schedule.periods` contains ordered entries with an effective `start` date and `working` weekdays. `workingDaysAt` resolves each date independently; the latest applicable period wins. The model supports multiple effective periods, while the standard wizard configures one change per month. Duplicate/unordered/out-of-month dates and invalid/empty working weekdays are blocking configuration errors.

Precedence is explicit date/session exception, then the effective schedule for that date, then the regular baseline. Importing punches never changes working status. Schedule changes retain exceptions and recorded timestamps and recalculate review warnings.

Changing the reporting month/year asks for confirmation before clearing attendance, exceptions or a dated transition. It retains employee/signatory details and uses the latest regular weekday pattern without transferring transition dates. Starting another DTR follows the same rule. Raw attendance is never silently transferred into a new month.

## Calendar and grouped events

Supported statuses: Holiday, Suspended, AM Suspended, PM Suspended, Travel Order, On Leave, Official Business, Working Day and Custom. Calendar cells include text labels in addition to color. Range selection includes both endpoints and cannot cross a month.

Travel Order asks for one reference, such as `TRAVEL ORDER NO. 011 004 A`, and applies it to every selected date. Custom remarks preserve the entered text and support whole-day, morning-only or afternoon-only scope. Clear selection leaves existing exceptions intact; **Restore regular schedule** removes selected overrides. Individual exceptions can also be removed from the configured-date list.

Each travel/custom application receives an explicit event ID. Only consecutive dates with the same ID, exact text and scope merge. Non-consecutive dates form separate groups. Editing/removing/overwriting one date splits groups as needed; a working-day override or unrelated event breaks the merge. Adjacent ordinary holidays/suspensions do not vertically merge merely because their labels match. A new assignment replaces that date's prior exception rather than creating overlapping cells.

The preview uses table row spans; DOCX uses genuine `w:gridSpan` horizontal merges and `w:vMerge` restart/continuation cells. Day numbers and both undertime cells remain separate per date. Partial-day events merge only their affected session and retain the other session's genuine punches. Groups never cross month boundaries.

## AI import and independent review

`buildCsvPrompt(config)` now returns only the concise canonical prompt with the selected month/year. MPW Attendance Report is primary; Division Timecard Report is supplementary, especially for lunch punches. It explains that independent machines and missed punches can produce misleading division IN/OUT labels, asks for contextual timestamp assignments and earlier-arrival/later-departure reconciliation, and prohibits invented timestamps. The previous multi-section master protocol and worked examples are not appended. Personal details and office hours are excluded.

The schema is unchanged:

```csv
date,am_in,am_out,pm_in,pm_out
2026-11-02,07:25,12:04,12:06,18:30
2026-11-03,07:25,,,18:30
```

Dates use `YYYY-MM-DD`, times use 24-hour `HH:mm`, and missing values are empty. Import supports plain CSV, quoted cells, UTF-8 BOM, CRLF/LF and one identifiable fenced CSV block inside explanatory AI text. Ambiguous datasets are rejected. With unfenced explanations, paste only the CSV portion.

Invalid headers, dates, duplicate dates, quoting, column counts or time formats reject the entire import and preserve the previous draft. Chronological errors in structurally valid CSV are imported for manual correction. Rows are placed in calendar order, omitted dates become blank, and replacing existing punches requires confirmation.

An entirely empty extraction displays **“No attendance timestamps were found in the imported CSV.”** Users can retry extraction or enter verified records manually. An empty month is not classified as absence, fraud or an impossible record; it requires review/confirmation before export.

Every populated timestamp must satisfy `am_in ≤ am_out ≤ pm_in ≤ pm_out`, including across blank intermediate fields and on dates whose statuses hide punches. The application never silently sorts, repairs, deletes or generates attendance. Errors block export; missing expected punches, equal consecutive times and hidden punches are warnings. Expected attendance follows the effective schedule and exceptions. A full-day non-working date is not an incomplete working day.

Review explains AM In as arrival at work, AM Out as lunch departure, PM In as lunch return and PM Out as departure from work. Imported and manually corrected fields are distinguished in session-only provenance metadata; no provenance labels are printed. The original source remains the employee's responsibility: the app does not inspect biometric images or establish which machine is authoritative.

## Standard Word document

`lib/word.ts` uses the original sanitized OOXML in `lib/word-template.ts`, preserving the editable tables, two copies, explicit column break, A4 section size (`11906 × 16838` twips), margins, column settings, original fonts/styles, borders, certification text and signature areas. The submitted `DTR - Alrahje D. Paute - November 2026.docx` was **not available** in the repository; direct comparison against that reference could not be performed. The existing template and the explicit requested changes were used instead.

Both copies print the uppercase bold employee name followed by literal **`(Name)`**. Employee designation and office/division are not printed. Signatory name/designation remain configurable. Dates and timestamps retain the template's structure and use 24-hour values. All 31 date slots remain; nonexistent dates are entirely blank.

The official hours lines, daily undertime cells and total undertime cells remain **blank**, including when legacy configuration contains office hours or complete attendance. Their headers and borders remain intact. The pure legacy undertime helpers are retained internally for compatibility, but do not influence standard document generation or warnings.

`buildDocx(config, records, warningsConfirmed)` and the UI both revalidate current state. Errors always block generation. Warning-only drafts require confirmation. Hidden-punch warnings explicitly identify the affected date/status before download. `documentXml` is a low-level preview/template renderer, not the guarded final-export API.

## Privacy and preference compatibility

No authentication, database, image storage, image upload, external AI API, API key or paid service is used. **Open ChatGPT** opens only its homepage with `noopener noreferrer`; no employee data is appended to the URL or transmitted automatically.

Attendance, pasted CSV, date exceptions, schedule transition dates and correction provenance stay in memory and disappear on reload. Opt-in Remember uses the existing `dtr.preferences.v1` key for reusable names, signatories, regular weekday preference, saved schedules and theme. Legacy employee designation/office/hour values are safely ignored, while saved names and profiles are retained. Transition dates are never persisted or reused for another month. **Clear saved personal information** removes saved preferences and clears the draft after confirmation.

## Deployment

Use Vercel's Next.js preset with Node 22.x or 24.x. Existing `vercel.json` keeps manifest lookup in `.next` and Singapore function region `sin1`; static files use Vercel's CDN. No environment variables are required. For an ordinary static host, publish `out/` after a successful build.

## QA and known limitations

Executed for v1.2.0: **119/119 automated tests**, lint/static checks, strict TypeScript checks and production build passed. Browser QA passed against both development and generated production output at all five tested widths, including an actual DOCX download, warning confirmation and all six wizard steps. All three synthetic DOCX files and supplementary HTML previews were generated; the three preview images were rendered and inspected. Word rendering remains limited as described below.

The test suite covers schedules/transitions, precedence, month/leap-year boundaries, grouped-event splitting, exact custom text, preference migration, draft resets, concise prompt content, CSV/chronology validation, empty extraction and DOCX structure. Previous tests are retained, with intentional updates for the new canonical prompt, five-day default and blank undertime document behavior.

`npm run test:docx` generates synthetic QA documents in ignored `artifacts/qa/v1.2.0/`:

- `DTR-QA-A-November-2026-transition.docx`: four-to-five-day transition on November 16, travel order November 4–7, holiday and representative attendance.
- `DTR-QA-B-February-2028-leap-year.docx`: five-day schedule, 29 valid dates and blank unused rows.
- `DTR-QA-C-Mixed-exceptions.docx`: custom weekdays, AM/PM suspensions, travel order, non-consecutive custom groups, partial events and long synthetic names/designation.

`npm run test:preview` generates supplementary HTML versions of these samples using the same preview component. These are **not** an independent DOCX renderer or proof of Word pagination.

For browser QA, run the app and a dedicated Chrome instance on remote-debugging port 9223, then run `npm run test:browser`. The dependency-free CDP script exercises all six steps at 320/375/390/768/1365px, required fields, Back/Continue, draft preservation, schedule transitions, date ranges/events, clipboard fallback, structural/chronological errors, hidden punches, download, new DTR, period-change confirmation, saved preferences/theme and legacy migration. It enters synthetic data and clears its dedicated test profile's saved preferences. Screenshots and downloads are ignored under `artifacts/qa/`; generated sample HTML previews are also captured when present.

`powershell -NoProfile -File scripts/word-qa.ps1` attempts read-only Word opening, pagination measurement and PDF export of the three samples. In this environment COM initialization fails with **`0x80070520`**, “a specified logon session does not exist.” No LibreOffice or other independent DOCX renderer was available. Actual Word rendering, page count, long-field fit and physical printing remain unverified. Check the editable samples in Word before official submission. The HTML preview is approximate and long text can wrap. Overnight shifts spanning dates are outside the same-day four-field attendance model. AI transcription and contextual field assignment still require source verification.

## Implementation files

New production modules: `lib/schedules.ts`, `lib/calendar.ts`, `lib/draft.ts`, `lib/preferences.ts`, `app/schedule-editor.tsx`, `app/month-calendar.tsx`, `app/calendar-editor.tsx`, `app/form-preview.tsx`.

Updated production modules: `app/page.tsx`, `app/globals.css`, `app/attendance-review.tsx`, `app/export-review.tsx`, `lib/model.ts`, `lib/attendance.ts`, `lib/issues.ts`, `lib/csv-prompt.ts`, `lib/word.ts`. The original `lib/word-template.ts` remains unchanged.

QA changes: new `tests/schedules-events.test.ts`, `scripts/qa-fixtures.ts`, `scripts/preview-qa.mjs`; updated prompt/model/attendance-document regression tests, browser QA, DOCX fixture generator and optional Word QA script. Package/lockfile versions, README and changelog are updated without new dependencies.

See [CHANGELOG.md](CHANGELOG.md) for release history.
