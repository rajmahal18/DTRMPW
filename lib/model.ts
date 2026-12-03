export type Person={name:string;position:string};
export type Scope='all'|'am'|'pm';
export type Exception={label:string;scope:Scope;eventId?:string};
export type SchedulePeriod={start:string;working:number[];kind?:'four'|'five'|'custom'};
export type Schedule={off:number[];hours:[string,string,string,string];periods?:SchedulePeriod[];kind?:'four'|'five'|'custom'};
export type Config={employee:Person;office:string;signatory:Person;month:number;year:number;schedule:Schedule;exceptions:Record<string,Exception>};
export type Attendance={date:string;am_in:string;am_out:string;pm_in:string;pm_out:string};
export const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const dateKey=(y:number,m:number,d:number)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
export const daysInMonth=(y:number,m:number)=>new Date(Date.UTC(y,m,0)).getUTCDate();
export const weekday=(y:number,m:number,d:number)=>new Date(Date.UTC(y,m-1,d)).getUTCDay();
export function workingDaysAt(c:Config,date:string):number[]{
 const period=c.schedule.periods?.filter(p=>p.start<=date&&p.start.slice(0,7)===date.slice(0,7)).sort((a,b)=>a.start.localeCompare(b.start)).at(-1);
 return period?.working??[0,1,2,3,4,5,6].filter(w=>!c.schedule.off.includes(w));
}
export function dayStatus(c:Config,d:number):Exception|null {if(d<1||d>daysInMonth(c.year,c.month))return null; const key=dateKey(c.year,c.month,d),e=c.exceptions[key];if(e)return e.label==='WORKING DAY'?null:e;const w=weekday(c.year,c.month,d);return !workingDaysAt(c,key).includes(w)?{label:weekdays[w].toUpperCase(),scope:'all'}:null;}
export function initialConfig():Config{const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric',month:'numeric'}).formatToParts(new Date());return {employee:{name:'',position:''},office:'',signatory:{name:'',position:''},month:Number(p.find(x=>x.type==='month')?.value),year:Number(p.find(x=>x.type==='year')?.value),schedule:{off:[6,0],hours:['','','','']},exceptions:{}};}
export const monthName=(m:number)=>new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1)));
