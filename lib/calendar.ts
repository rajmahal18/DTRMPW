import {dateKey, daysInMonth, dayStatus, type Config, type Exception} from './model.ts';
import {validMonthDate} from './schedules.ts';
export function dateRange(c:Config,start:string,end:string):number[]{
 if(!validMonthDate(c,start)||!validMonthDate(c,end)||start>end)return [];
 return Array.from({length:Number(end.slice(-2))-Number(start.slice(-2))+1},(_,i)=>Number(start.slice(-2))+i);
}
/** One immutable assignment per application; an explicit group never spreads to unrelated exceptions. */
export function applyException(c:Config,days:number[],exception:Exception):Config{
 const exceptions={...c.exceptions};
 for(const day of days)if(Number.isInteger(day)&&day>=1&&day<=daysInMonth(c.year,c.month))exceptions[dateKey(c.year,c.month,day)]={...exception};
 return {...c,exceptions};
}
export function removeExceptions(c:Config,days:number[]):Config{
 const exceptions={...c.exceptions};for(const d of days)delete exceptions[dateKey(c.year,c.month,d)];return {...c,exceptions};
}
export function eventMerge(c:Config,day:number):{start:number;span:number;continuation:boolean}{
 const current=dayStatus(c,day),same=(d:number)=>{
  if(d<1||d>daysInMonth(c.year,c.month))return false;
  const other=dayStatus(c,d);return !!current?.eventId&&other?.eventId===current.eventId&&other.label===current.label&&other.scope===current.scope;
 };
 if(!current?.eventId)return {start:day,span:1,continuation:false};
 let start=day,end=day;while(same(start-1))start--;while(same(end+1))end++;
 return {start,span:end-start+1,continuation:day!==start};
}
