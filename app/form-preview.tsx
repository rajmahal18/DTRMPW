import {dateKey,daysInMonth,dayStatus,monthName,type Config} from '../lib/model';
import {blank,type Records} from '../lib/attendance';
import {eventMerge} from '../lib/calendar';
export function FormCopy({config:c,records}:{config:Config;records:Records}){
 return <article className="form-copy"><i>Civil Service Form No. 48</i><h2>DAILY TIME RECORD</h2><div className="ornament">-----o0o-----</div>
  <div className="name-line">{c.employee.name.trim().toUpperCase()||'EMPLOYEE NAME'}</div><div className="designation">(Name)</div>
  <div className="month-line">For the month of <b>{monthName(c.month).toUpperCase()} {c.year}</b></div>
  <div className="hours-line"><span>Official hours for<br/>arrival and departure</span><span>Regular days <u>________________</u><br/>Saturdays <u>________________</u></span></div>
  <table className="dtr-table"><colgroup><col style={{width:'11%'}}/>{Array.from({length:4},(_,i)=><col key={i} style={{width:'15.5%'}}/>)}<col style={{width:'15%'}}/><col style={{width:'12%'}}/></colgroup>
   <thead><tr><th rowSpan={2}>Day</th><th colSpan={2}>A.M.</th><th colSpan={2}>P.M.</th><th colSpan={2}>Undertime</th></tr><tr>{['Arrival','Depar-ture','Arrival','Depar-ture','Hours','Minutes'].map((l,i)=><th key={i}>{l}</th>)}</tr></thead>
   <tbody>{Array.from({length:31},(_,i)=>{
    const d=i+1,valid=d<=daysInMonth(c.year,c.month),s=valid?dayStatus(c,d):null,a=records[dateKey(c.year,c.month,d)]??blank(''),group=eventMerge(c,d);
    const merged=(span:number)=>group.continuation?null:<td className="day-label" colSpan={span} rowSpan={group.span}>{s?.label}</td>;
    return <tr key={d}><th>{valid?d:''}</th>{s?.scope==='all'?merged(4):<>{s?.scope==='am'?merged(2):<><td>{valid?a.am_in:''}</td><td>{valid?a.am_out:''}</td></>}{s?.scope==='pm'?merged(2):<><td>{valid?a.pm_in:''}</td><td>{valid?a.pm_out:''}</td></>}</>}<td/><td/></tr>;
   })}<tr><td colSpan={5} className="total">Total</td><td/><td/></tr></tbody>
  </table>
  <p className="cert">I certify on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily at the time of arrival and departure from office.</p>
  <div className="employee-sign"/><p className="verify">VERIFIED as to the prescribed office hours:</p><div className="signatory">{c.signatory.name.trim().toUpperCase()||'SIGNATORY NAME'}</div><div className="designation">{c.signatory.position||'Position / Designation'}</div>
 </article>;
}
export function FormPreview({config,records}:{config:Config;records:Records}){
 return <div className="paper-stage"><div className="paper"><FormCopy config={config} records={records}/><FormCopy config={config} records={records}/></div></div>;
}
