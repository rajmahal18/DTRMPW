export type Person={name:string;position:string};
export type Scope='all'|'am'|'pm';
export type Exception={label:string;scope:Scope};
export type Schedule={off:number[];hours:[string,string,string,string]};
export type Config={employee:Person;office:string;signatory:Person;month:number;year:number;schedule:Schedule;exceptions:Record<string,Exception>};
export type Attendance={date:string;am_in:string;am_out:string;pm_in:string;pm_out:string};
export const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const dateKey=(y:number,m:number,d:number)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
export const daysInMonth=(y:number,m:number)=>new Date(Date.UTC(y,m,0)).getUTCDate();
export const weekday=(y:number,m:number,d:number)=>new Date(Date.UTC(y,m-1,d)).getUTCDay();
export function dayStatus(c:Config,d:number):Exception|null {if(d>daysInMonth(c.year,c.month))return null; const e=c.exceptions[dateKey(c.year,c.month,d)];if(e)return e.label==='WORKING DAY'?null:e;const w=weekday(c.year,c.month,d);return c.schedule.off.includes(w)?{label:weekdays[w].toUpperCase(),scope:'all'}:null;}
export function initialConfig():Config{const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric',month:'numeric'}).formatToParts(new Date());return {employee:{name:'',position:''},office:'',signatory:{name:'',position:''},month:Number(p.find(x=>x.type==='month')?.value),year:Number(p.find(x=>x.type==='year')?.value),schedule:{off:[5,6,0],hours:['','','','']},exceptions:{}};}
export const monthName=(m:number)=>new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1)));
export const csvPrompt='Transcribe the attached biometric record into CSV with exactly these columns: date,am_in,am_out,pm_in,pm_out. Use YYYY-MM-DD and HH:mm (24-hour). Leave missing or uncertain entries blank. Never invent, adjust, or infer timestamps. Output CSV in a code block and list ambiguous records separately. Verify against the image before returning.';
