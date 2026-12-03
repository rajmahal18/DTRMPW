import {type Config} from './model.ts';
import {type Records} from './attendance.ts';
import {regularSchedule} from './schedules.ts';
export const steps=['Details','Schedule','Calendar','Import','Review','Download'] as const;
export function detailsErrors(c:Config):string[]{
 return [!c.employee.name.trim()?'Enter the employee full name.':'',!c.signatory.name.trim()?'Enter the signatory full name.':'',!c.signatory.position.trim()?'Enter the signatory position / designation.':'',
  !Number.isInteger(c.year)||c.year<1980||c.year>2100||!Number.isInteger(c.month)||c.month<1||c.month>12?'Select a valid reporting month and year.':''].filter(Boolean);
}
/** Caller obtains confirmation before applying this reset; reusable details remain intact. */
export function changePeriod(c:Config,year:number,month:number):Config{
 const latest=c.schedule.periods?.at(-1);
 return {...c,year,month,schedule:latest?regularSchedule(latest.working,latest.kind):{...c.schedule,periods:undefined},exceptions:{}};
}
export const hasDraftData=(c:Config,records:Records)=>Object.keys(records).length>0||Object.keys(c.exceptions).length>0||!!c.schedule.periods?.length;
