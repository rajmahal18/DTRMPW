'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,ChevronLeft,ChevronRight,Copy,Download,ExternalLink,FileText,Moon,Sun} from 'lucide-react';
import {initialConfig,monthName,type Config,type Person} from '../lib/model';
import {blank,fields,importCsv,mergeImport,validateMonth,type Records,type TimeField} from '../lib/attendance';
import {buildCsvPrompt} from '../lib/csv-prompt';
import {changePeriod,detailsErrors,hasDraftData,steps} from '../lib/draft';
import {scheduleErrors} from '../lib/schedules';
import {PREFERENCE_KEY,preferenceData,readPreferences,type SavedSchedule} from '../lib/preferences';
import {downloadDocx} from '../lib/word';
import {AttendanceReview,type ReviewFilter} from './attendance-review';
import {ScheduleEditor} from './schedule-editor';
import {CalendarEditor} from './calendar-editor';
import {FormPreview} from './form-preview';
import {ExportReview} from './export-review';

function Field({label,value,change,placeholder='',required=false}:{label:string;value:string;change:(value:string)=>void;placeholder?:string;required?:boolean}){
 return <label className="field"><span>{label}</span><input required={required} aria-required={required||undefined} value={value} onChange={e=>change(e.target.value)} placeholder={placeholder}/></label>;
}
export default function Home(){
 const [c,setC]=useState<Config>(()=>({...initialConfig(),month:1,year:2026}));
 const [records,setRecords]=useState<Records>({}),[ready,setReady]=useState(false),[remember,setRemember]=useState(false),[dark,setDark]=useState(false);
 const [profiles,setProfiles]=useState<Person[]>([]),[presets,setPresets]=useState<SavedSchedule[]>([]),[presetName,setPresetName]=useState('');
 const [step,setStep]=useState(0),[reached,setReached]=useState(0),[messages,setMessages]=useState<string[]>([]);
 const [csv,setCsv]=useState(''),[importErrors,setImportErrors]=useState<string[]>([]),[importMessage,setImportMessage]=useState('');
 const [notice,setNotice]=useState(''),[filter,setFilter]=useState<ReviewFilter>('all'),[exportReview,setExportReview]=useState(false),[downloaded,setDownloaded]=useState(false);
 const [promptOpen,setPromptOpen]=useState(false);
 const provenance=useRef<Record<string,Partial<Record<TimeField,'imported'|'manual'>>>>({});
 const heading=useRef<HTMLHeadingElement>(null);
 const validation=validateMonth(c,records),prompt=buildCsvPrompt(c);
 useEffect(()=>{
  try{const restored=readPreferences(localStorage.getItem(PREFERENCE_KEY));setC(restored.config);setProfiles(restored.profiles);setPresets(restored.presets);setRemember(restored.remember);setDark(restored.dark);}catch{setC(initialConfig());}
  setReady(true);
 },[]);
 useEffect(()=>{
  if(!ready)return;
  try{if(remember)localStorage.setItem(PREFERENCE_KEY,JSON.stringify(preferenceData(c,profiles,dark,presets)));else localStorage.removeItem(PREFERENCE_KEY);}catch{setNotice('Preferences could not be saved on this device. Your current draft is retained.');}
 },[ready,remember,c,profiles,dark,presets]);
 useEffect(()=>{if(ready)heading.current?.focus();},[step,ready]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),6000);return()=>clearTimeout(timer);},[notice]);
 useEffect(()=>{if(!promptOpen)return;const frame=requestAnimationFrame(()=>{const text=document.getElementById('ai-prompt') as HTMLTextAreaElement|null;text?.focus();text?.select();});return()=>cancelAnimationFrame(frame);},[promptOpen]);
 const update=(next:Config)=>{setC(next);setMessages([]);setDownloaded(false);};
 const changePerson=(name:'employee'|'signatory',field:keyof Person,value:string)=>update({...c,[name]:{...c[name],[field]:value}});
 function setPeriod(year:number,month:number){
  if(year===c.year&&month===c.month)return;
  if(hasDraftData(c,records)&&!window.confirm('Change the reporting period? Attendance, special dates and schedule transitions in this draft will be cleared. Employee and signatory details are retained.'))return;
  update(changePeriod(c,year,month));setRecords({});provenance.current={};setCsv('');setImportErrors([]);setImportMessage('');setReached(0);setFilter('all');
 }
 function firstError(){
  setExportReview(false);
  if(detailsErrors(c).length){setStep(0);setMessages(detailsErrors(c));return;}
  if(scheduleErrors(c).length){setStep(1);setMessages(scheduleErrors(c));return;}
  setStep(4);setFilter('errors');setMessages([]);const first=validation.errors.find(i=>i.date);
  setTimeout(()=>{const row=document.getElementById('attendance-'+first?.date);row?.scrollIntoView({block:'center'});row?.querySelector<HTMLElement>('input[aria-invalid=true]')?.focus();},0);
 }
 function navigate(target:number){
  if(target>step){
   const errors=detailsErrors(c);if(target>=2)errors.push(...scheduleErrors(c));
   if(errors.length){setMessages(errors);return;}
   if(target===5&&validation.errors.length){setNotice('Correct the blocking errors before continuing to Download.');firstError();return;}
  }
  setMessages([]);setStep(target);setReached(old=>Math.max(old,target));
 }
 async function copyPrompt(){
  try{await navigator.clipboard.writeText(buildCsvPrompt(c));setNotice('AI prompt copied.');}
  catch{setPromptOpen(true);setNotice('Clipboard unavailable. Select and copy the prompt below.');setTimeout(()=>{const text=document.getElementById('ai-prompt') as HTMLTextAreaElement|null;text?.focus();text?.select();},0);}
 }
 function runImport(){
  const result=importCsv(csv,c);setImportErrors(result.errors);if(result.errors.length)return;
  if(Object.values(records).some(r=>fields.some(f=>r[f]))&&!window.confirm('Replace attendance for this month? Dates omitted from the CSV will become blank.'))return;
  setRecords(mergeImport({},result));provenance.current=Object.fromEntries(Object.keys(result.records).map(date=>[date,Object.fromEntries(fields.filter(f=>result.records[date][f]).map(f=>[f,'imported' as const]))]));
  setDownloaded(false);setFilter('all');setImportMessage(result.emptyExtraction?'No attendance timestamps were found in the imported CSV.':`${result.sourceDates.length} dates imported. Continue to Review to check the attendance.`);
 }
 function editRecord(date:string,field:TimeField,value:string){
  setRecords(old=>({...old,[date]:{...(old[date]??blank(date)),[field]:value}}));
  provenance.current[date]={...provenance.current[date],[field]:'manual'};setDownloaded(false);setNotice('');
 }
 function exportDocument(confirmed=false){
  const check=validateMonth(c,records);
  if(check.errors.length){firstError();return;}
  if(check.warnings.length&&!confirmed){setExportReview(true);return;}
  try{downloadDocx(c,records,confirmed);setExportReview(false);setDownloaded(true);setNotice('Word document downloaded.');}
  catch(e){setNotice('Download failed: '+(e as Error).message);}
 }
 function newDtr(){
  if(hasDraftData(c,records)&&!window.confirm('Start another DTR? Current attendance, special dates and transitions will be cleared. Employee and signatory details are retained.'))return;
  setC(changePeriod(c,c.year,c.month));setRecords({});provenance.current={};setCsv('');setImportErrors([]);setImportMessage('');setStep(0);setReached(0);setMessages([]);setDownloaded(false);setFilter('all');
 }
 if(!ready)return <main className="loading" role="status">Loading DTR Generator…</main>;
 return <div className={dark?'shell dark':'shell'}>
  <header className="topbar"><div className="brand"><span className="brand-icon"><FileText size={22}/></span><div><strong>DTR Generator</strong><small>Civil Service Form No. 48</small></div></div><button className="icon-button" aria-label="Toggle theme" onClick={()=>setDark(!dark)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button></header>
  <main className={`wizard ${step===5?'download-step':''}`}>
   <nav aria-label="DTR preparation steps"><ol className="stepper">{steps.map((title,index)=>{
    const complete=index<reached&&(index!==0||!detailsErrors(c).length)&&(index!==1||!scheduleErrors(c).length)&&(index!==4||!validation.errors.length);
    return <li key={title} className={`${index===step?'current':complete?'completed':''}`}><button disabled={index>reached} aria-current={index===step?'step':undefined} aria-label={`${index+1}. ${title}${complete?', completed':''}`} onClick={()=>navigate(index)}><span className="step-circle">{complete&&index!==step?<Check size={16}/>:index+1}</span><span className="step-name">{title}</span></button></li>;
   })}</ol></nav>
   <div className="wizard-title"><small>Step {step+1} of 6</small><h1 ref={heading} tabIndex={-1}>{step===3?'Import biometric attendance':steps[step]}</h1></div>
   {messages.length>0&&<div className="import-feedback error" role="alert">{messages.map(m=><p key={m}>{m}</p>)}</div>}
   <section className="step-content" aria-label={steps[step]}>
    {step===0&&<>
     <h2>Employee information</h2><Field required label="Employee full name" value={c.employee.name} change={v=>changePerson('employee','name',v)} placeholder="Juan D. Dela Cruz"/>
     <h2>Signatory information</h2><div className="fields two"><Field required label="Signatory full name" value={c.signatory.name} change={v=>changePerson('signatory','name',v)}/><Field required label="Signatory position / designation" value={c.signatory.position} change={v=>changePerson('signatory','position',v)}/></div>
     <details><summary>Saved signatories</summary><div className="saved-controls">{profiles.length>0&&<label className="field"><span>Choose saved signatory</span><select aria-label="Saved signatory" value="" onChange={e=>{const p=profiles[Number(e.target.value)];if(e.target.value!==''&&p)update({...c,signatory:{...p}});}}><option value="">Select a signatory</option>{profiles.map((p,i)=><option key={i} value={i}>{p.name} — {p.position}</option>)}</select></label>}
      <div className="inline wrap"><button className="quiet" disabled={!c.signatory.name.trim()||!c.signatory.position.trim()} onClick={()=>{setProfiles(old=>[...old.filter(p=>p.name!==c.signatory.name),{...c.signatory}]);setNotice('Signatory saved. Enable Remember to keep it on this device.');}}>Save / update signatory</button><button className="quiet" disabled={!profiles.some(p=>p.name===c.signatory.name)} onClick={()=>setProfiles(old=>old.filter(p=>p.name!==c.signatory.name))}>Delete signatory</button></div></div></details>
     <h2>Reporting period</h2><div className="fields two"><label className="field"><span>Month</span><select value={c.month} onChange={e=>setPeriod(c.year,Number(e.target.value))}>{Array.from({length:12},(_,i)=><option value={i+1} key={i}>{monthName(i+1)}</option>)}</select></label><label className="field"><span>Year</span><select value={c.year} onChange={e=>setPeriod(Number(e.target.value),c.month)}>{Array.from({length:121},(_,i)=><option key={i}>{1980+i}</option>)}</select></label></div>
     <label className="check"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember my details on this device</label>
     <button className="text-button privacy-action" onClick={()=>{if(!window.confirm('Remove saved personal information and clear this draft on this device?'))return;setRemember(false);setProfiles([]);setPresets([]);setC(initialConfig());setRecords({});provenance.current={};setCsv('');setReached(0);setMessages([]);setImportMessage('');setImportErrors([]);setDownloaded(false);try{localStorage.removeItem(PREFERENCE_KEY);}catch{}setNotice('Saved personal information and draft cleared.');}}>Clear saved personal information</button>
    </>}
    {step===1&&<><ScheduleEditor config={c} change={update}/><details><summary>Saved schedules</summary><div className="saved-controls"><Field label="Schedule preset name" value={presetName} change={setPresetName}/><button className="quiet" disabled={!presetName.trim()||!!scheduleErrors(c).length} onClick={()=>{const schedule=preferenceData(c,[],false).schedule;setPresets(old=>[...old.filter(p=>p.name!==presetName),{name:presetName,schedule}]);}}>Save schedule</button>{presets.length>0&&<><select aria-label="Saved schedule" value="" onChange={e=>{const p=presets[Number(e.target.value)];if(e.target.value!==''&&p){setPresetName(p.name);update({...c,schedule:p.schedule});}}}><option value="">Choose saved schedule</option>{presets.map((p,i)=><option key={i} value={i}>{p.name}</option>)}</select><button className="text-button" onClick={()=>setPresets(old=>old.filter(p=>p.name!==presetName))}>Delete selected schedule</button></>}</div></details></>}
    {step===2&&<CalendarEditor config={c} change={update}/>}
    {step===3&&<>
     <ol className="import-instructions"><li>Copy the AI prompt.</li><li>Open ChatGPT, attach your biometric report pictures, and paste the prompt.</li><li>Paste the generated CSV below. CSV is the attendance data returned by the AI.</li></ol>
     <div className="inline wrap"><button className="primary" onClick={copyPrompt}><Copy size={16}/> Copy AI Prompt</button><a className="quiet" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Open ChatGPT</a></div>
     <details open={promptOpen} onToggle={e=>setPromptOpen(e.currentTarget.open)}><summary>View or manually copy the prompt</summary><textarea id="ai-prompt" aria-label="AI prompt" readOnly value={prompt} rows={10}/></details>
     <label className="field"><span>Paste attendance data (CSV)</span><textarea aria-label="Attendance CSV" rows={8} value={csv} onChange={e=>setCsv(e.target.value)} placeholder="date,am_in,am_out,pm_in,pm_out"/></label>
     <div className="inline wrap"><button className="primary" disabled={!csv.trim()} onClick={runImport}>Import Attendance</button><button className="quiet" disabled={!Object.keys(records).length} onClick={()=>{if(window.confirm('Clear attendance for this draft?')){setRecords({});provenance.current={};setImportMessage('');setImportErrors([]);setDownloaded(false);}}}>Clear attendance</button></div>
     {importErrors.length>0&&<div role="alert" className="import-feedback error"><b>Import rejected. No attendance changed.</b>{importErrors.map((e,i)=><p key={i}>{e}</p>)}</div>}
     {importMessage&&<div role="status" className="import-feedback"><b>{importMessage}</b>{!validation.summary.recordedDates&&<p>If the reports contain visible punches, the AI extraction may have failed. Retry extraction or continue to Review to enter verified records manually.</p>}</div>}
     <p className="muted">Images are shared only when you attach them in ChatGPT. Follow office rules and crop out unrelated employees.</p>
    </>}
    {step===4&&<>
     <div className="attendance-summary" aria-live="polite"><span><b>{validation.summary.recordedDates}</b> dates with attendance</span><span><b>{validation.summary.incompleteRecords}</b> incomplete records</span><span><b>{validation.errors.length}</b> blocking errors</span><span><b>{validation.summary.specialDates}</b> special / non-working dates</span></div>
     {validation.warnings.some(i=>i.code==='EMPTY_ATTENDANCE')&&<p className="import-feedback">No attendance timestamps were found in the imported CSV. If the source has visible punches, return to Import and retry extraction, or enter verified times below.</p>}
     <p className="muted">Check each entry against your source. You may edit or clear any timestamp.</p>
     <div className="inline wrap"><button className="quiet" onClick={()=>navigate(2)}>Edit calendar</button><button className="quiet" onClick={()=>navigate(1)}>Edit schedule</button>{validation.errors.some(i=>i.date)&&<button className="quiet" onClick={firstError}>Review first error</button>}</div>
     <AttendanceReview config={c} records={records} setRecord={editRecord} filter={filter} setFilter={setFilter}/>
    </>}
    {step===5&&<>
     <p className="muted">Review both copies before submitting the DTR. Office hours and undertime fields remain blank.</p>
     <FormPreview config={c} records={records}/>
     <div className="download-actions"><button className="primary" onClick={()=>exportDocument()}><Download size={17}/>{downloaded?'Download again':'Download Word Document'}</button><button className="quiet" onClick={()=>navigate(4)}>Return to review</button>{downloaded&&<button className="quiet" onClick={newDtr}>Start another DTR</button>}</div>
    </>}
   </section>
   <footer className="wizard-navigation"><button className="quiet" disabled={step===0} onClick={()=>navigate(step-1)}><ChevronLeft size={16}/> Back</button><span>{step+1} / 6</span>{step<5?<button className="primary" onClick={()=>navigate(step+1)}>Continue<ChevronRight size={16}/></button>:<span/>}</footer>
   <p className="local-note">Attendance stays in this browser session. Saved preferences are optional.</p>
  </main>
  {exportReview&&<ExportReview warnings={validation.warnings} close={()=>setExportReview(false)} confirm={()=>exportDocument(true)}/>}
  {notice&&<div className="toast" role="status">{notice}<button aria-label="Dismiss" onClick={()=>setNotice('')}>×</button></div>}
 </div>;
}
