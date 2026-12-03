import {initialConfig,dateKey,daysInMonth,dayStatus,type Config} from '../lib/model.ts';
import {regularSchedule} from '../lib/schedules.ts';
import {applyException} from '../lib/calendar.ts';
import {blank,type Records} from '../lib/attendance.ts';
const initial:Config={...initialConfig(),year:2026,month:11,employee:{name:'Synthetic Employee',position:''},office:'',signatory:{name:'Synthetic Verifying Official',position:'Director'},schedule:regularSchedule([1,2,3,4])};
let november:Config={...initial,schedule:{...initial.schedule,periods:[{start:'2026-11-16',working:[1,2,3,4,5]}]}};
november=applyException(november,[4,5,6,7],{label:'TRAVEL ORDER NO. QA 001',scope:'all',eventId:'qa-travel-a'});
november=applyException(november,[30],{label:'HOLIDAY',scope:'all'});
const leap:Config={...initial,year:2028,month:2,schedule:regularSchedule([1,2,3,4,5])};
let mixed:Config={...initial,month:7,employee:{name:'Synthetic Maria Alexandra Dela Cruz Santiago',position:''},signatory:{name:'Synthetic Jonathan Alejandro Santos Reyes',position:'Officer-in-Charge, Administrative and Financial Management Division'},schedule:regularSchedule([1,2,4,5])};
mixed=applyException(mixed,[1],{label:'SUSPENDED',scope:'am'});
mixed=applyException(mixed,[2],{label:'SUSPENDED',scope:'pm'});
mixed=applyException(mixed,[7,8,9],{label:'TRAVEL ORDER NO. QA 003',scope:'all',eventId:'qa-travel-c'});
mixed=applyException(mixed,[14,16,17],{label:'Authorized field assignment',scope:'all',eventId:'qa-custom-c'});
mixed=applyException(mixed,[21,22],{label:'Authorized afternoon activity',scope:'pm',eventId:'qa-partial-c'});
function attendance(c:Config):Records{
 const records:Records={};
 for(let d=1;d<=daysInMonth(c.year,c.month);d++){
  const date=dateKey(c.year,c.month,d),status=dayStatus(c,d),a=blank(date);
  if(status?.scope!=='all'){
   if(status?.scope!=='am'){a.am_in='07:45';a.am_out='12:03';}
   if(status?.scope!=='pm'){a.pm_in='12:12';a.pm_out='17:15';}
  }
  records[date]=a;
 }
 return records;
}
export const qaSamples=[{name:'A-November-2026-transition',config:november},{name:'B-February-2028-leap-year',config:leap},{name:'C-Mixed-exceptions',config:mixed}].map(s=>({...s,records:attendance(s.config)}));
