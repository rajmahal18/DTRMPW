# Changelog

## 1.1.1 — 2026-12-03

- Added high-priority best-effort transcription instructions for ordinary cellphone photographs with rotation, perspective, lighting and clarity imperfections.
- Require returning reliable data before requesting replacement photographs, with uncertainty handled per field and unreadable reports isolated from other verified sources.
- Clarified that incomplete CSV is editable intermediate transcription data, not an officially certified DTR. Retained employee/period verification, chronology, reconciliation, exact CSV schema and no-fabrication safeguards.
- Removed all-or-nothing readability wording and added worked examples for partial blur, one readable report among two, an isolated unreadable timestamp and rotated readable reports.
- Added prompt regression coverage. No changes to attendance processing, document layout, storage, deployment, dependencies or workflow.

## 1.1.0 — 2026-12-03

- Added a typed, dynamic and standalone ChatGPT transcription prompt with current reporting dates and supplied office hours, both known biometric formats, continuation-row reading, earlier-IN/later-OUT reconciliation, worked examples and mandatory source verification.
- Added prompt preview, copy feedback and manual-copy fallback without including personal details in the prompt.
- Added typed errors/warnings and pure chronological validation across all populated fields, including missing intermediate fields and sessions hidden by calendar exceptions.
- Improved CSV extraction from fenced ChatGPT responses, BOM/line-ending handling, ambiguity rejection, atomic structural validation, calendar ordering and blank omitted dates. Existing five-column schema is unchanged.
- Chronological errors can be imported for editing. Invalid structure, dates and time formats preserve prior attendance. Existing-punch replacement still requires confirmation.
- Added a live review summary, compact filters, date indicators, affected-field highlighting and first-error navigation. Hidden source punches remain editable and retained.
- Revalidate before DOCX assembly and download. Blocking errors cannot be bypassed; warnings require explicit review confirmation, including intended statuses that hide punches.
- Suppress undertime for invalid chronology or incomplete data. Retained the provisional calculation policy, partial-total behavior and original two-copy Word template.
- Expanded automated regression tests and added dependency-free browser QA, synthetic DOCX fixtures and an optional Word rendering script. Added lint checks using TypeScript unused-symbol checks and JavaScript syntax validation.
- Preserved local-only attendance, existing preference keys, deployment configuration and dependencies. No schema migration, database, AI API, image upload or paid service added.

Known limitations: AI transcription/source authority still needs employee verification. The app does not inspect source images. Actual Microsoft Word pagination and physical printing remain pending because Word COM could not start in the implementation environment (`0x80070520`).

## 1.0.0

Initial release candidate: employee/signatory details and profiles, schedules/presets, calendar exceptions, CSV/manual attendance, provisional undertime, approximate two-copy preview, template-based DOCX export, theme and opt-in local preferences.
