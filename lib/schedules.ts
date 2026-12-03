import {dateKey, daysInMonth, type Config, type Schedule} from './model.ts';
export type ScheduleKind='four'|'five'|'custom';
export const workingPresets={four:[1,2,3,4],five:[1,2,3,4,5]};
export const scheduleKind=(working:number[]):ScheduleKind=>
  working.length===4&&workingPresets.four.every(w=>working.includes(w))?'four':
  working.length===5&&workingPresets.five.every(w=>working.includes(w))?'five':'custom';
export function regularSchedule(working:number[],kind:ScheduleKind=scheduleKind(working)):Schedule{
 return {off:[0,1,2,3,4,5,6].filter(w=>!working.includes(w)),hours:['','','',''],kind};
}
export function validMonthDate(c:Pick<Config,'year'|'month'>,date:string){
 const day=Number(date.slice(-2));return /^\d{4}-\d{2}-\d{2}$/.test(date)&&day>=1&&day<=daysInMonth(c.year,c.month)&&date===dateKey(c.year,c.month,day);
}
export function scheduleErrors(c:Config):string[]{
 const errors:string[]=[],validDays=(days:number[])=>days.length>0&&new Set(days).size===days.length&&days.every(w=>Number.isInteger(w)&&w>=0&&w<=6);
 if(!validDays([0,1,2,3,4,5,6].filter(w=>!c.schedule.off.includes(w))))errors.push('Select at least one working weekday.');
 if(c.schedule.off.some(w=>!Number.isInteger(w)||w<0||w>6)||new Set(c.schedule.off).size!==c.schedule.off.length)errors.push('Regular weekdays are invalid.');
 const periods=c.schedule.periods;
 if(periods){
  if(!periods.length)errors.push('Add an effective schedule period or select a regular schedule.');
  periods.forEach((p,i)=>{
   if(!validMonthDate(c,p.start))errors.push('Schedule effective dates must be within the selected month.');
   if(i&&p.start<=periods[i-1].start)errors.push('Schedule periods must have distinct effective dates in ascending order.');
   if(!validDays(p.working))errors.push('Each schedule period needs at least one valid working weekday.');
  });
 }
 return [...new Set(errors)];
}
