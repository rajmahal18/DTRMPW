import test from 'node:test';
import assert from 'node:assert/strict';
import {initialConfig,monthName} from '../lib/model.ts';
import {buildCsvPrompt} from '../lib/csv-prompt.ts';
const config={...initialConfig(),month:11,year:2026};
test('canonical prompt uses the selected month and year immediately',()=>{
 for(const [year,month] of [[2027,2],[2028,2],[2026,4],[2026,12]])assert.ok(buildCsvPrompt({...config,year,month}).includes(`${monthName(month)} ${year}`));
 assert.notEqual(buildCsvPrompt(config),buildCsvPrompt({...config,month:12}));
});
test('canonical prompt preserves primary MPW and supplementary division context',()=>{
 const p=buildCsvPrompt(config);assert.match(p,/MPW Attendance Report as the primary reference/);assert.match(p,/Division Timecard Report as a supplementary source/);assert.match(p,/especially for lunch departure and return/);
});
test('canonical prompt allows contextual interpretation of misleading IN\/OUT labels',()=>{
 const p=buildCsvPrompt(config);assert.match(p,/two biometric machines operate independently/);assert.match(p,/Missed punches can cause misleading IN\/OUT labels/);assert.match(p,/rather than relying strictly on those labels/);assert.match(p,/Use your judgment/);
});
test('canonical prompt retains chronological reconciliation and no invented timestamps',()=>{
 const p=buildCsvPrompt(config);assert.match(p,/earlier arrivals and later departures when corresponding records conflict/);assert.match(p,/Ensure chronological order/);assert.match(p,/maximize the use of readable records/);assert.match(p,/leave genuinely missing punches blank/);assert.match(p,/Never invent timestamps/);assert.match(p,/Briefly flag uncertain interpretations for review/);
});
test('canonical prompt preserves exact CSV schema and monthly coverage',()=>{
 const p=buildCsvPrompt(config);assert.match(p,/date,am_in,am_out,pm_in,pm_out/);assert.match(p,/YYYY-MM-DD and 24-hour HH:mm/);assert.match(p,/Include every calendar date of the month/);assert.match(p,/Output the CSV in a code block/);
});
test('canonical prompt excludes personal information and office-hour configuration',()=>{
 const c={...config,employee:{name:'PRIVATE EMPLOYEE',position:'PRIVATE POSITION'},office:'PRIVATE OFFICE',signatory:{name:'PRIVATE SIGNATORY',position:'PRIVATE TITLE'}};
 const p=buildCsvPrompt(c);for(const v of [c.employee.name,c.employee.position,c.office,c.signatory.name,c.signatory.position])assert.ok(!p.includes(v));
 assert.equal(p,buildCsvPrompt({...c,schedule:{off:[0,6],hours:['08:00','12:00','13:00','17:00']}}));
});
test('canonical prompt remains concise without previous protocol or worked examples',()=>{
 const p=buildCsvPrompt(config);assert.ok(p.length<2000);for(const obsolete of ['##','Example','MASTER PROMPT','Mandatory verification','BEST-EFFORT TRANSCRIPTION','Time1 In','Start date:'])assert.ok(!p.includes(obsolete));
});
