# DTR Generator — Phase 4 (v1.0.0 release candidate)
Standalone, static-export Next.js utility for Civil Service Form No. 48. No authentication, database, AI API, or server-side personal-data storage.

## Run locally
Node 22.13+ or 24 LTS.

```sh
npm install
npm run dev
```
Open http://localhost:3000. Run `npm test`, `npm run typecheck`, `npm run build` for checks. Static output is in `out/`.

## Workflow
Configure employee and signatory details, month, recurring non-working days, prescribed hours, and date exceptions. Copy the biometric transcription prompt, paste the CSV (`date,am_in,am_out,pm_in,pm_out`, ISO dates and 24-hour HH:mm times), review warnings and edit punches. Download DOCX from the preview panel. Missing entries are never invented. Excluded punches remain in memory but are hidden in the generated form; review conflicts before export. Raw records are not persisted by default. Preferences are opt-in and removable.

## Word export
`lib/word.ts` fills the sanitized OOXML template in `lib/word-template.ts`, derived from the original `.doc` after one-time LibreOffice conversion. A dependency-free store-only ZIP writer assembles the editable DOCX locally in the browser. Original page setup, fonts, table borders, headings, certification and signature areas retained. Both copies use the same data and explicit column break. Employee designation replaces the original `(Name)` caption; signatory name centered instead of using leading spaces. The optional office/division field is not printed. Prescribed hours, when set, can wrap onto two lines; Saturday hours field remains blank as in the original (no separate Saturday schedule). Non-working and partial-day labels merge the appropriate cells. Thirty-one row slots retained; impossible dates blank. Personal records and original reference file are deliberately excluded from this ZIP. Template regeneration requires a local converted reference DOCX, Python and lxml (`scripts/build-template.py`).

Undertime is a provisional schedule-based estimate (late arrival plus early departure per required session, capped at session duration, without overtime offsets). Confirm office rules before official use. Invalid/missing punches or hours suppress daily calculations; unresolved dates suppress monthly total. Export asks for confirmation when there are outstanding issues.

## Verification
12 Node tests; standalone strict TypeScript check for logic modules. DOCX fixtures generated with actual TypeScript engine, ZIP/XML verified, and two one-page renders visually inspected in LibreOffice (July 2026, February 2028 with configured hours and partial suspensions). The HTML preview is approximate. Full Next.js build, browser download workflow, Microsoft Word layout/physical print, very long field values, and deployment remain Phase 4 checks. Dependencies unavailable in creation environment; no lockfile yet. No new runtime dependencies.

## Phase 4 — v1.0.0 release candidate
Final polish: hydration-safe initial loading, consistent schedule display, corrected saved-profile placeholder behavior, confirmation before clearing personal data, mobile attendance spacing, sticky export controls, and privacy guidance for AI transcription. No new dependencies. GitHub Actions runs the tests, full typecheck and production build on pushes and pull requests. `vercel.json` uses the Next.js preset and explicitly selects `.next` to override stale Vercel dashboard output settings.

### Deployment (Vercel)
1. Extract the ZIP and open the `dtr-generator` folder in a terminal with Node 22.13+ (Node 22 or 24 recommended).
2. Run `npm install` to generate a lockfile, then `npm run check`. Commit the generated `package-lock.json` together with the source.
3. Run `npm run dev` and complete the acceptance checklist below. Do not share the app until the production build and document checks succeed.
4. Push to a GitHub repository (private is fine). Import that repository into Vercel, use Next.js preset and Node 22.x or 24.x, and deploy. The repository sets Vercel's Output Directory to `.next` so a stale dashboard override cannot redirect manifest lookup to `out`. You can also disable the Output Directory override in Vercel's Build & Development Settings. Setting it to `out` causes `NEXT_NO_ROUTES_MANIFEST` because Next.js build manifests are in `.next/`. No environment variables or database needed. For an ordinary static host, publish the `out/` directory after a successful build.
5. Share the resulting HTTPS URL with your office friends. The app has no login; anyone with the URL can access it. Data entered in the app is not sent to the server. Remembered profiles live on the current browser only.

### Acceptance checklist
- [ ] `npm run check` passes with installed dependencies; run `npm audit` and review findings.
- [ ] Open on desktop and mobile; confirm no horizontal overflow and working preview close/download controls.
- [ ] Set July 2026, Fri/Sat/Sun off; apply AM suspension on July 20; import a CSV and verify each timestamp against the source.
- [ ] Reject a duplicate or invalid date; verify existing records are unchanged.
- [ ] Download DOCX; open in Microsoft Word and inspect both copies, certification, signatory, line heights, page size and margins; print at actual size.
- [ ] Repeat for February 2028 and long employee/signatory names. Very long values may wrap; shorten only with employee approval or adjust template before use.
- [ ] Test remember/clear controls on a shared computer; confirm raw CSV and punches do not persist after reload.
- [ ] Confirm prescribed hours and undertime rules with the office. Separate Saturday hours are not implemented; office/division is optional metadata and not printed.
- [ ] Only share biometric images with external AI tools when authorized; crop out unrelated employees' details and verify transcriptions manually.

### Phase 4 verification in creation environment
15/15 Node tests pass. Standalone strict TypeScript check for `lib/*.ts` passes; TSX transpilation syntax checks pass. Phase 3 LibreOffice single-page render checks remain applicable because the Word engine/template were unchanged. `npm install` failed with DNS error EAI_AGAIN reaching registry.npmjs.org; full application build, full typecheck, dependency audit, browser QA, Microsoft Word and physical printing remain unverified. No lockfile or deployed URL has been fabricated. This is a release candidate pending the acceptance checklist.
