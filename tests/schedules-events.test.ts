import test from 'node:test';
import assert from 'node:assert/strict';
import {initialConfig,dateKey,daysInMonth,dayStatus,workingDaysAt,type Config} from '../lib/model.ts';
import {regularSchedule,scheduleErrors} from '../lib/schedules.ts';
import {applyException,removeExceptions,dateRange,eventMerge} from '../lib/calendar.ts';
import {blank,importCsv,validateMonth,exportDecision,type Records} from '../lib/attendance.ts';
import {readPreferences,preferenceData} from '../lib/preferences.ts';
import {changePeriod,detailsErrors,hasDraftData,steps} from '../lib/draft.ts';
import {documentXml,buildDocx} from '../lib/word.ts';
import {template} from '../lib/word-template.ts';
const base:Config={...initialConfig(),year:2026,month:11,employee:{name:'Synthetic Employee',position:'REMOVED EMPLOYEE POSITION'},office:'REMOVED OFFICE',signatory:{name:'Synthetic Signatory',position:'Director'},schedule:regularSchedule([1,2,3,4])};
const transition:Config={...base,schedule:{...base.schedule,periods:[{start:'2026-11-16',working:[1,2,3,4,5]}]}};
test('new users default to five working weekdays',()=>assert.deepEqual([...initialConfig().schedule.off].sort(),[0,6]));
for(const [name,working,off] of [['four',[1,2,3,4],[0,5,6]],['five',[1,2,3,4,5],[0,6]],['custom',[0,2,4,6],[1,3,5]]] as const)test(`${name} schedule resolves every weekday`,()=>{
 const c={...base,schedule:regularSchedule([...working])};assert.deepEqual(c.schedule.off,[...off]);assert.deepEqual(scheduleErrors(c),[]);
 for(let day=1;day<=7;day++)assert.equal(!!dayStatus(c,day),!workingDaysAt(c,dateKey(2026,11,day)).includes(new Date(Date.UTC(2026,10,day)).getUTCDay()));
});
test('illustrative November four-to-five-day transition classifies Fridays independently',()=>{
 for(const day of [6,13])assert.equal(dayStatus(transition,day)?.label,'FRIDAY');
 for(const day of [20,27])assert.equal(dayStatus(transition,day),null);
 assert.deepEqual(scheduleErrors(transition),[]);
});
test('reverse transition changes only dates from the effective date onward',()=>{
 const c={...base,schedule:{...regularSchedule([1,2,3,4,5]),periods:[{start:'2026-11-16',working:[1,2,3,4]}]}};
 assert.equal(dayStatus(c,13),null);assert.equal(dayStatus(c,20)?.label,'FRIDAY');
});
test('custom transition is inclusive with first and last date support',()=>{
 const first={...base,schedule:{...regularSchedule([2]),periods:[{start:'2026-11-01',working:[0,1]}]}};
 assert.equal(dayStatus(first,1),null);assert.equal(dayStatus(first,3)?.label,'TUESDAY');
 const last={...base,schedule:{...regularSchedule([2]),periods:[{start:'2026-11-30',working:[1]}]}};
 assert.equal(dayStatus(last,23)?.label,'MONDAY');assert.equal(dayStatus(last,30),null);assert.deepEqual(scheduleErrors(last),[]);
});
test('multiple sorted effective periods are supported without a special transition date',()=>{
 const c={...base,schedule:{...regularSchedule([1]),periods:[{start:'2026-11-05',working:[2]},{start:'2026-11-18',working:[3]}]}};
 assert.deepEqual(workingDaysAt(c,'2026-11-02'),[1]);assert.deepEqual(workingDaysAt(c,'2026-11-10'),[2]);assert.deepEqual(workingDaysAt(c,'2026-11-25'),[3]);assert.deepEqual(scheduleErrors(c),[]);
});
for(const [name,periods] of [
 ['outside month',[{start:'2026-12-01',working:[1]}]],['invalid date',[{start:'2026-11-31',working:[1]}]],
 ['empty effective date',[{start:'',working:[1]}]],['no working days',[{start:'2026-11-16',working:[]}]],
 ['invalid weekday',[{start:'2026-11-16',working:[7]}]],['duplicate weekday',[{start:'2026-11-16',working:[1,1]}]],
 ['duplicate effective dates',[{start:'2026-11-16',working:[1]},{start:'2026-11-16',working:[2]}]],
 ['unsorted periods',[{start:'2026-11-20',working:[1]},{start:'2026-11-10',working:[2]}]],
] as const)test(`invalid schedule blocks export: ${name}`,()=>{
 const c={...base,schedule:{...base.schedule,periods:periods.map(p=>({start:p.start,working:[...p.working]}))}};
 assert.ok(scheduleErrors(c).length);assert.equal(exportDecision(c,{},true).allowed,false);
});
test('explicit full and partial exceptions take precedence over effective schedules',()=>{
 let c=applyException(transition,[13],{label:'WORKING DAY',scope:'all'});assert.equal(dayStatus(c,13),null);
 c=applyException(c,[20],{label:'HOLIDAY',scope:'all'});assert.equal(dayStatus(c,20)?.label,'HOLIDAY');
 c=applyException(c,[6],{label:'SUSPENDED',scope:'am'});assert.equal(dayStatus(c,6)?.scope,'am');
});
for(const [year,month,count] of [[2027,2,28],[2028,2,29],[2026,4,30],[2026,12,31],[2027,1,31]])test(`timezone-safe calendar and transitions ${year}-${month}`,()=>{
 const c={...base,year,month,schedule:{...base.schedule,periods:[{start:dateKey(year,month,count),working:[0,1,2,3,4,5,6]}]}};
 assert.equal(daysInMonth(year,month),count);assert.equal(dayStatus(c,count),null);assert.equal(dayStatus(c,count+1),null);assert.deepEqual(scheduleErrors(c),[]);
});
test('date ranges are inclusive, reject invalid ranges and never cross a month',()=>{
 assert.deepEqual(dateRange(base,'2026-11-04','2026-11-07'),[4,5,6,7]);
 for(const [start,end] of [['2026-11-07','2026-11-04'],['2026-10-31','2026-11-02'],['2026-11-30','2026-12-01'],['2026-11-31','2026-11-31']])assert.deepEqual(dateRange(base,start,end),[]);
});
const event={label:'TRAVEL ORDER NO. SYNTHETIC 001',scope:'all' as const,eventId:'travel-1'};
test('single and multi-date exceptions are immutable and preserve source attendance',()=>{
 const records={'2026-11-04':{...blank('2026-11-04'),am_in:'07:25'}};
 const snapshot=structuredClone(records),c=applyException(base,[4,5,6,7],event);
 assert.equal(Object.keys(base.exceptions).length,0);assert.equal(Object.keys(c.exceptions).length,4);assert.deepEqual(records,snapshot);
 assert.equal(validateMonth(c,records).warnings.find(i=>i.date==='2026-11-04')?.code,'HIDDEN_PUNCHES');
});
test('explicit events merge only their contiguous dates',()=>{
 const c=applyException(base,[4,5,6,7,10,11],event);
 assert.deepEqual(eventMerge(c,4),{start:4,span:4,continuation:false});assert.deepEqual(eventMerge(c,7),{start:4,span:4,continuation:true});
 assert.deepEqual(eventMerge(c,10),{start:10,span:2,continuation:false});assert.equal(eventMerge(c,8).span,1);
});
test('removal or replacement splits event groups without joining unrelated labels',()=>{
 const original=applyException(base,[4,5,6,7],event),removed=removeExceptions(original,[5]);
 assert.equal(eventMerge(removed,4).span,1);assert.equal(eventMerge(removed,6).span,2);
 const replaced=applyException(original,[6],{...event,eventId:'other-event'});
 assert.equal(eventMerge(replaced,4).span,2);assert.equal(eventMerge(replaced,6).span,1);assert.equal(eventMerge(replaced,7).span,1);
 const holidays=applyException(base,[4,5],{label:'HOLIDAY',scope:'all'});assert.equal(eventMerge(holidays,4).span,1);
});
test('group scope and exact custom text prevent invalid overlapping merges',()=>{
 let c=applyException(base,[4,5,6],{label:'Exact custom remark',scope:'am',eventId:'custom'});
 c=applyException(c,[5],{label:'Different remark',scope:'pm',eventId:'custom'});
 assert.equal(eventMerge(c,4).span,1);assert.equal(eventMerge(c,5).span,1);assert.equal(dayStatus(c,4)?.label,'Exact custom remark');
});
test('events never merge outside selected month and working overrides break their group',()=>{
 let c=applyException(base,[29,30,31],event);assert.equal(eventMerge(c,29).span,2);assert.equal(c.exceptions['2026-11-31'],undefined);
 c=applyException(c,[30],{label:'WORKING DAY',scope:'all'});assert.equal(eventMerge(c,29).span,1);
});
test('schedule changes re-evaluate expectations without changing punches or exceptions',()=>{
 const records={'2026-11-20':{...blank('2026-11-20'),am_in:'07:25'}},withException=applyException(base,[6],{label:'HOLIDAY',scope:'all'});
 const changed={...withException,schedule:transition.schedule},snapshot=structuredClone(records);
 assert.equal(validateMonth(withException,records).dates[19].state,'not-expected');assert.equal(validateMonth(changed,records).dates[19].state,'incomplete');assert.deepEqual(records,snapshot);assert.deepEqual(changed.exceptions,withException.exceptions);
});
test('empty extraction is explicit while valid partial attendance remains editable',()=>{
 const empty=importCsv('date,am_in,am_out,pm_in,pm_out\n2026-11-02,,,,',base);assert.equal(empty.emptyExtraction,true);assert.deepEqual(empty.errors,[]);
 assert.ok(validateMonth(base,empty.records).warnings.some(i=>i.code==='EMPTY_ATTENDANCE'));
 const valid=importCsv('date,am_in,am_out,pm_in,pm_out\n2026-11-02,07:25,,,',base);assert.equal(valid.emptyExtraction,false);assert.equal(exportDecision(base,valid.records,true).allowed,true);
});
test('removed employee details and office hours are not required for standard export',()=>{
 const c={...base,employee:{name:'Synthetic Employee',position:''},office:'',schedule:regularSchedule([1,2,3,4,5])};
 assert.equal(exportDecision(c,{},true).allowed,true);assert.ok(!validateMonth(c,{}).issues.some(i=>i.code==='OFFICE_HOURS'));
});
test('invalid reporting periods block direct DOCX generation as well as wizard navigation',()=>{
 for(const c of [{...base,month:13},{...base,month:0},{...base,year:NaN}]){
  assert.ok(detailsErrors(c).length);assert.equal(exportDecision(c,{},true).allowed,false);assert.throws(()=>buildDocx(c,{},true),/blocking errors/);
 }
});
test('legacy preferences preserve names, signatories and schedules while ignoring removed fields and transitions',()=>{
 const old=JSON.stringify({employee:{name:'Saved Name',position:'Old Position'},office:'Old Office',signatory:{name:'Saved Signatory',position:'Director'},schedule:{off:[0,5,6],hours:['08:00','12:00','13:00','17:00'],periods:transition.schedule.periods},profiles:[{name:'Saved Signatory',position:'Director'}],presets:[{name:'Legacy',schedule:{off:[0,6],hours:[]}}],dark:true});
 const restored=readPreferences(old,base);assert.equal(restored.config.employee.name,'Saved Name');assert.equal(restored.config.employee.position,'');assert.equal(restored.config.office,'');assert.equal(restored.config.signatory.position,'Director');assert.deepEqual(restored.config.schedule.off,[0,5,6]);assert.equal(restored.config.schedule.periods,undefined);assert.deepEqual(restored.config.schedule.hours,['','','','']);assert.equal(restored.profiles.length,1);assert.equal(restored.presets.length,1);assert.equal(restored.dark,true);
});
test('preference writes never include raw attendance, dated transitions or exceptions',()=>{
 const data=preferenceData(transition,[],false),json=JSON.stringify(data);assert.equal(data.schedule.periods,undefined);assert.deepEqual(data.schedule.off,[0,6]);
 for(const field of ['records','exceptions','2026-11-16','csv','office'])assert.ok(!json.includes(field));
 assert.doesNotThrow(()=>readPreferences('{invalid'));assert.doesNotThrow(()=>readPreferences(JSON.stringify({employee:null,schedule:{off:'bad'},profiles:[null]})));
});
test('six-step draft model preserves reusable details and clears dated data on period change',()=>{
 assert.deepEqual(steps,['Details','Schedule','Calendar','Import','Review','Download']);assert.deepEqual(detailsErrors(base),[]);assert.equal(detailsErrors({...base,employee:{name:'',position:''}}).length,1);
 const c=applyException(transition,[4],event),next=changePeriod(c,2027,1);assert.equal(hasDraftData(c,{}),true);assert.equal(next.employee,base.employee);assert.equal(next.signatory,base.signatory);assert.equal(next.schedule.periods,undefined);assert.deepEqual(next.exceptions,{});assert.equal(dayStatus(next,1),null);assert.deepEqual(next.schedule.off,[0,6]);
});

const text=(xml:string)=>[...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m=>m[1]).join('');
const tables=(xml:string)=>xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g)!;
const rows=(xml:string)=>xml.match(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)!;
const cells=(xml:string)=>xml.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g)!;
test('standard DOCX retains literal Name, blank hours and undertime, original certification and section settings',()=>{
 const records:Records={'2026-11-02':{date:'2026-11-02',am_in:'08:10',am_out:'11:55',pm_in:'13:05',pm_out:'17:00'}};
 const c={...base,schedule:{...base.schedule,hours:['08:00','12:00','13:00','17:00'] as Config['schedule']['hours']}};
 const xml=documentXml(c,records);assert.equal((xml.match(/>\(Name\)<\/w:t>/g)??[]).length,2);assert.ok(!xml.includes(base.employee.position));assert.ok(!xml.includes(base.office));assert.ok(!xml.includes('08:00'));
 for(const t of [tables(xml)[2],tables(xml)[7]])for(const row of rows(t).slice(2))for(const cell of cells(row).slice(-2))assert.equal(text(cell),'');
 const cert='I certify on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily at the time of arrival and departure from office.';assert.equal(xml.split(cert).length-1,2);
 assert.equal(xml.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/)?.[0],template.document.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/)?.[0]);
 assert.equal((xml.match(/>SYNTHETIC SIGNATORY<\/w:t>/g)??[]).length,2);assert.ok(xml.includes('NOVEMBER 2026'));assert.ok(xml.includes('>Director</w:t>'));
});
test('travel-order DOCX uses genuine horizontal and vertical merges, preserving days and separate undertime cells',()=>{
 const c=applyException(transition,[4,5,6,7],event),xml=documentXml(c,{});
 for(const table of [tables(xml)[2],tables(xml)[7]]){
  const data=rows(table);for(const day of [4,5,6,7]){
   const parts=cells(data[day+1]);assert.equal(parts.length,4);assert.equal(text(parts[0]),String(day));assert.match(parts[1],/<w:gridSpan w:val="4"/);assert.match(parts[1],new RegExp(`<w:vMerge w:val="${day===4?'restart':'continue'}"`));assert.equal(text(parts[1]),day===4?event.label:'');assert.equal(text(parts[2]),'');assert.equal(text(parts[3]),'');assert.ok(!parts[0].includes('vMerge'));assert.ok(!parts[2].includes('vMerge'));
  }
 }
 assert.equal(xml.split(event.label).length-1,2);assert.ok(buildDocx(c,{},true).length>0);
});
test('partial event merges preserve the unaffected session and split nonconsecutive groups',()=>{
 const c=applyException(base,[2,3,5,6],{label:'Morning event',scope:'am',eventId:'partial'});
 const records:Records={'2026-11-02':{...blank('2026-11-02'),pm_in:'13:10',pm_out:'17:00'}};
 const xml=documentXml(c,records),data=rows(tables(xml)[2]);
 const parts=cells(data[3]);assert.equal(parts.length,6);assert.match(parts[1],/<w:gridSpan w:val="2"/);assert.equal(text(parts[2]),'13:10');assert.equal(text(parts[3]),'17:00');
 const attendance=[tables(xml)[2],tables(xml)[7]].flatMap(t=>rows(t).slice(2)).join('');
 assert.equal((attendance.match(/<w:vMerge w:val="restart"/g)??[]).length,4);assert.equal(xml.split('Morning event').length-1,4);
});
test('February leap-year unused rows stay completely blank and copies share matching content',()=>{
 const c={...base,year:2028,month:2,schedule:regularSchedule([1,2,3,4,5])},xml=documentXml(c,{}),t=tables(xml);
 assert.deepEqual(t.slice(0,5).map(text),t.slice(5).map(text));const data=rows(t[2]);assert.equal(text(cells(data[30])[0]),'29');for(const i of [31,32])assert.ok(cells(data[i]).every(cell=>text(cell)===''));assert.ok(xml.includes('FEBRUARY 2028'));
});
