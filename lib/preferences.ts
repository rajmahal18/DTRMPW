import {initialConfig,type Config,type Person,type Schedule} from './model.ts';
import {regularSchedule} from './schedules.ts';
export const PREFERENCE_KEY='dtr.preferences.v1';
export type SavedSchedule={name:string;schedule:Schedule};
const person=(p:unknown):Person=>{const v=p&&typeof p==='object'?p as Record<string,unknown>:{};return {name:typeof v.name==='string'?v.name:'',position:typeof v.position==='string'?v.position:''};};
export function readPreferences(raw:string|null,base=initialConfig()):{config:Config;profiles:Person[];presets:SavedSchedule[];dark:boolean;remember:boolean}{
 let saved:Record<string,unknown>={};try{const p=JSON.parse(raw??'{}');if(p&&typeof p==='object'&&!Array.isArray(p))saved=p;}catch{}
 const s=saved.schedule as {off?:unknown;kind?:unknown}|undefined;
 const validOff=Array.isArray(s?.off)&&s.off.length<7&&s.off.every(w=>Number.isInteger(w)&&w>=0&&w<=6);
 const working=[0,1,2,3,4,5,6].filter(w=>!((validOff?s?.off:base.schedule.off) as number[]).includes(w));
 const schedule=regularSchedule(working,s?.kind==='custom'?'custom':undefined);
 const employee=person(saved.employee),signatory=person(saved.signatory);
 return {config:{...base,employee:{name:employee.name,position:''},office:'',signatory,schedule},
  profiles:Array.isArray(saved.profiles)?saved.profiles.map(person).filter(p=>p.name&&p.position):[],
  presets:Array.isArray(saved.presets)?saved.presets.flatMap(p=>{
   if(!p||typeof p.name!=='string')return [];
   const restored=readPreferences(JSON.stringify({schedule:p.schedule})).config.schedule;
   return [{name:p.name,schedule:restored}];
  }):[] as SavedSchedule[],dark:saved.dark===true,remember:raw!==null};
}
export function preferenceData(c:Config,profiles:Person[],dark:boolean,presets:SavedSchedule[]=[]){
 const latest=c.schedule.periods?.at(-1);
 const working=latest?.working??[0,1,2,3,4,5,6].filter(w=>!c.schedule.off.includes(w));
 return {employee:{name:c.employee.name,position:''},signatory:c.signatory,schedule:regularSchedule(working,latest?latest.kind:c.schedule.kind),profiles,presets,dark};
}
