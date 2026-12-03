'use client';
import {dateKey,daysInMonth,dayStatus,monthName,weekday,weekdays,type Config} from '../lib/model';
export function MonthCalendar({config:c,selected=[],toggle}:{config:Config;selected?:number[];toggle?:(day:number)=>void}){
 const transition=c.schedule.periods?.map(p=>p.start)??[];
 return <div className="month-calendar"><div className="calendar-heading"><strong>{monthName(c.month)} {c.year}</strong><small>{toggle?`${selected.length} selected`:'Schedule preview'}</small></div>
  <div className="calendar">{weekdays.map(w=><span className="day-heading" key={w}>{w.slice(0,2)}</span>)}
   {Array.from({length:weekday(c.year,c.month,1)},(_,i)=><span key={'empty'+i}/>)}
   {Array.from({length:daysInMonth(c.year,c.month)},(_,i)=>{
    const d=i+1,key=dateKey(c.year,c.month,d),s=dayStatus(c,d),special=c.exceptions[key],change=transition.includes(key);
    const label=s?`${s.scope==='all'?'':s.scope.toUpperCase()+' '}${s.label}`:'Working day';
    const contents=<><b>{d}</b><small>{change?'New schedule':special?label:s?'Off':'Work'}</small></>;
    const cls=`day ${special?'special':s?'off':'work'} ${selected.includes(d)?'selected':''} ${change?'transition':''}`;
    return toggle?<button key={d} className={cls} title={label} aria-label={`${key}: ${label}${change?', new schedule':''}`} aria-pressed={selected.includes(d)} onClick={()=>toggle(d)}>{contents}</button>:
      <div key={d} className={cls} title={`${key}: ${label}`} aria-label={`${key}: ${label}${change?', new schedule':''}`}>{contents}</div>;
   })}
  </div><div className="legend"><span><i className="work"/> Work</span><span><i className="off"/> Off</span>{toggle&&<span><i className="special"/> Special date</span>}{transition.length>0&&<span>◇ New schedule begins</span>}</div>
 </div>;
}
