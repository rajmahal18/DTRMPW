'use client';
import {dateKey,daysInMonth,weekdays,type Config} from '../lib/model';
import {regularSchedule,scheduleKind,workingPresets,type ScheduleKind} from '../lib/schedules';
import {MonthCalendar} from './month-calendar';
function WeekSchedule({label,working,kind,change}:{label:string;working:number[];kind:ScheduleKind;change:(days:number[],kind:ScheduleKind)=>void}){
 return <fieldset className="schedule-subform"><legend>{label}</legend><label className="field"><span>Schedule type</span><select aria-label={label+' type'} value={kind} onChange={e=>{const k=e.target.value as ScheduleKind;change(k==='custom'?working:[...workingPresets[k]],k);}}>
  <option value="four">4-day workweek (Monday–Thursday)</option><option value="five">5-day workweek (Monday–Friday)</option><option value="custom">Custom working weekdays</option></select></label>
  {kind==='custom'&&<><p className="muted">Selected days are working days.</p><div className="weekdays">{[1,2,3,4,5,6,0].map(w=><button key={w} aria-label={label+' '+weekdays[w]} aria-pressed={working.includes(w)} className={working.includes(w)?'chosen':''} onClick={()=>change(working.includes(w)?working.filter(d=>d!==w):[...working,w],'custom')}>{weekdays[w].slice(0,3)}</button>)}</div></>}
 </fieldset>;
}
export function ScheduleEditor({config:c,change}:{config:Config;change:(c:Config)=>void}){
 const periods=c.schedule.periods,working=[0,1,2,3,4,5,6].filter(w=>!c.schedule.off.includes(w));
 const mode=periods?'change':c.schedule.kind??scheduleKind(working);
 return <>
  <h2>What is your work schedule?</h2><p className="muted">We will automatically mark your regular non-working days based on your schedule.</p>
  <div className="schedule-options" role="group" aria-label="Work schedule">
   {([['four','4-day workweek','Monday to Thursday'],['five','5-day workweek','Monday to Friday'],['custom','Custom schedule','Select your working weekdays'],['change','My schedule changed during the month','Previous schedule, effective date and new schedule']] as const).map(([key,title,hint])=><button key={key} className={mode===key?'selected':''} aria-pressed={mode===key} onClick={()=>{
    if(key==='change'){
     if(periods)return;
     change({...c,schedule:{...c.schedule,periods:[{start:dateKey(c.year,c.month,1),working:[...workingPresets.five],kind:'five'}]}});
    }else change({...c,schedule:regularSchedule(key==='custom'?working:[...workingPresets[key]],key)});
   }}><span className="option-radio" aria-hidden="true"/><span><strong>{title}</strong><small>{hint}</small></span></button>)}
  </div>
  {mode==='custom'&&<WeekSchedule label="Working weekdays" working={working} kind="custom" change={(days)=>change({...c,schedule:regularSchedule(days,'custom')})}/>}
  {periods&&<div className="schedule-transition">
   <WeekSchedule label="Previous work schedule" working={working} kind={c.schedule.kind??scheduleKind(working)} change={(days,kind)=>change({...c,schedule:{...regularSchedule(days,kind),periods}})}/>
   <label className="field"><span>New schedule effective date</span><input type="date" min={dateKey(c.year,c.month,1)} max={dateKey(c.year,c.month,daysInMonth(c.year,c.month))} value={periods[0].start} onChange={e=>{
    change({...c,schedule:{...c.schedule,periods:[{...periods[0],start:e.target.value}]}});
   }}/></label>
   <p className="muted">The new schedule applies beginning on this date.</p>
   <WeekSchedule label="New work schedule" working={periods[0].working} kind={periods[0].kind??scheduleKind(periods[0].working)} change={(days,kind)=>change({...c,schedule:{...c.schedule,periods:[{...periods[0],working:days,kind}]}})}/>
  </div>}
  <MonthCalendar config={c}/>
 </>;
}
