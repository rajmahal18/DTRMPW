'use client';
import {useState} from 'react';
import {dateKey,daysInMonth,type Config,type Scope} from '../lib/model';
import {applyException,dateRange,removeExceptions} from '../lib/calendar';
import {MonthCalendar} from './month-calendar';
const statuses=['Holiday','Suspended','AM Suspended','PM Suspended','Travel Order','On Leave','Official Business','Working Day','Custom'];
export function CalendarEditor({config:c,change}:{config:Config;change:(c:Config)=>void}){
 const [selected,setSelected]=useState<number[]>([]),[status,setStatus]=useState('Holiday'),[reference,setReference]=useState(''),[remark,setRemark]=useState(''),[scope,setScope]=useState<Scope>('all');
 const [start,setStart]=useState(''),[end,setEnd]=useState(''),[error,setError]=useState('');
 const first=dateKey(c.year,c.month,1),last=dateKey(c.year,c.month,daysInMonth(c.year,c.month));
 const apply=()=>{
  if(!selected.length)return;
  const label=status==='Custom'?remark.trim():status==='Travel Order'?reference.trim():status.includes('Suspended')?'SUSPENDED':status.toUpperCase();
  if(!label){setError(status==='Travel Order'?'Enter the travel order reference.':'Enter the custom remark.');return;}
  const affected:Scope=status==='AM Suspended'?'am':status==='PM Suspended'?'pm':status==='Custom'?scope:'all';
  change(applyException(c,selected,{label,scope:affected,...(status==='Travel Order'||status==='Custom'?{eventId:crypto.randomUUID()}:{})}));setSelected([]);setError('');
 };
 return <>
  <p className="muted">Select dates to mark holidays, suspensions, travel orders or other special dates. Otherwise, continue to Import.</p>
  <MonthCalendar config={c} selected={selected} toggle={d=>setSelected(old=>old.includes(d)?old.filter(x=>x!==d):[...old,d])}/>
  <details className="range-selection"><summary>Select a date range</summary><div className="fields two">
   <label className="field"><span>From date</span><input type="date" value={start} min={first} max={last} onChange={e=>setStart(e.target.value)}/></label>
   <label className="field"><span>Through date</span><input type="date" value={end} min={first} max={last} onChange={e=>setEnd(e.target.value)}/></label>
  </div><button className="quiet" onClick={()=>{const days=dateRange(c,start,end);if(!days.length){setError('Select an ordered date range within this month.');return;}setSelected(old=>[...new Set([...old,...days])].sort((a,b)=>a-b));setError('');}}>Select range</button></details>
  {selected.length>0&&<div className="exception-controls">
   <strong>{selected.length} dates selected</strong><label className="field"><span>Status for selected dates</span><select value={status} onChange={e=>{setStatus(e.target.value);setError('');}}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
   {status==='Travel Order'&&<label className="field"><span>Travel order reference</span><input value={reference} onChange={e=>setReference(e.target.value)} placeholder="TRAVEL ORDER NO. 011 004 A"/></label>}
   {status==='Custom'&&<><label className="field"><span>Text to display in the DTR</span><input value={remark} onChange={e=>setRemark(e.target.value)}/></label>
    <label className="field"><span>Affected session</span><select value={scope} onChange={e=>setScope(e.target.value as Scope)}><option value="all">Whole day</option><option value="am">Morning only</option><option value="pm">Afternoon only</option></select></label></>}
   <div className="inline wrap"><button className="primary" onClick={apply}>Apply status</button><button className="quiet" onClick={()=>setSelected([])}>Clear selection</button><button className="quiet" onClick={()=>{change(removeExceptions(c,selected));setSelected([]);}}>Restore regular schedule</button></div>
  </div>}
  {error&&<p role="alert" className="issue-error">{error}</p>}
  {Object.keys(c.exceptions).length>0&&<details><summary>Configured special dates ({Object.keys(c.exceptions).length})</summary><ul className="exception-list">{Object.entries(c.exceptions).sort(([a],[b])=>a.localeCompare(b)).map(([date,e])=><li key={date}><span><b>{date}</b> {e.scope==='all'?'':e.scope.toUpperCase()+' '}{e.label}</span><button className="text-button" onClick={()=>change(removeExceptions(c,[Number(date.slice(-2))]))} aria-label={'Remove exception '+date}>Remove</button></li>)}</ul></details>}
 </>;
}
