import {template} from './word-template.ts';
import {dateKey,dayStatus,daysInMonth,monthName,type Config} from './model.ts';
import {blank,exportDecision,type Records} from './attendance.ts';
import {eventMerge} from './calendar.ts';
const enc=new TextEncoder();
const esc=(s:string)=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const fill=(xml:string,values:Record<string,string>)=>xml.replace(/\{\{([A-Z0-9_]+)\}\}/g,(_,k:string)=>esc(values[k]??''));
const cells=template.row.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g)!;
const width=(s:string)=>Number(s.match(/<w:tcW w:w="(\d+)"/)?.[1]);
function merged(start:number,span:number,label:string,vertical?:'restart'|'continue'){
 let cell=template.merged.replace(/(<w:tcW w:w=")\d+/,`$1${cells.slice(start,start+span).reduce((a,c)=>a+width(c),0)}`).replace(/(<w:gridSpan w:val=")\d+/,`$1${span}`);
 if(vertical)cell=cell.replace('</w:tcPr>',`<w:vMerge w:val="${vertical}"/><w:vAlign w:val="center"/></w:tcPr>`);
 return fill(cell,{LABEL:vertical==='continue'?'':label});
}
export function documentXml(c:Config,records:Records){
 const count=daysInMonth(c.year,c.month), rows:string[]=[];
 for(let d=1;d<=31;d++){
  const valid=d<=count,k=dateKey(c.year,c.month,d),a=records[k]??blank(k),s=valid?dayStatus(c,d):null;
  const group=eventMerge(c,d),vertical=group.span>1?(group.continuation?'continue':'restart'):undefined;
  const vals=[valid?String(d):'',valid?a.am_in:'',valid?a.am_out:'',valid?a.pm_in:'',valid?a.pm_out:'','',''];
  const cell=(i:number)=>fill(cells[i],{['CELL'+i]:vals[i]});
  const middle=s?.scope==='all'?merged(1,4,s.label,vertical):(s?.scope==='am'?merged(1,2,s.label,vertical):cell(1)+cell(2))+(s?.scope==='pm'?merged(3,2,s.label,vertical):cell(3)+cell(4));
  rows.push(template.row.slice(0,template.row.indexOf(cells[0]))+cell(0)+middle+cell(5)+cell(6)+'</w:tr>');
 }
 const values={EMPLOYEE:c.employee.name.trim().toUpperCase(),POSITION:'(Name)',SIGNATORY:c.signatory.name.trim().toUpperCase(),SIGN_POSITION:c.signatory.position.trim(),PERIOD:`${monthName(c.month).toUpperCase()} ${c.year}`,HOURS:'',TOTAL_H:'',TOTAL_M:''};
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+fill(template.document,values).replaceAll('<!--DTR_ROWS-->',()=>rows.join(''));
}
// Store-only ZIP writer (standard PKZIP, UTF-8 filenames, CRC32). No external service or dependency.
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function header(n:number){const bytes=new Uint8Array(n);return {bytes,v:new DataView(bytes.buffer)};}
export function zip(entries:Record<string,Uint8Array>):Uint8Array{const parts:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0,cs=0;for(const [name,data] of Object.entries(entries)){const f=enc.encode(name),crc=crc32(data),l=header(30),h=header(46);l.v.setUint32(0,0x04034b50,true);l.v.setUint16(4,20,true);l.v.setUint16(6,0x800,true);l.v.setUint16(12,33,true);l.v.setUint32(14,crc,true);l.v.setUint32(18,data.length,true);l.v.setUint32(22,data.length,true);l.v.setUint16(26,f.length,true);h.v.setUint32(0,0x02014b50,true);h.v.setUint16(4,20,true);h.v.setUint16(6,20,true);h.v.setUint16(8,0x800,true);h.v.setUint16(14,33,true);h.v.setUint32(16,crc,true);h.v.setUint32(20,data.length,true);h.v.setUint32(24,data.length,true);h.v.setUint16(28,f.length,true);h.v.setUint32(42,offset,true);parts.push(l.bytes,f,data);central.push(h.bytes,f);offset+=30+f.length+data.length;cs+=46+f.length;}const e=header(22);e.v.setUint32(0,0x06054b50,true);e.v.setUint16(8,Object.keys(entries).length,true);e.v.setUint16(10,Object.keys(entries).length,true);e.v.setUint32(12,cs,true);e.v.setUint32(16,offset,true);const out=new Uint8Array(offset+cs+22);let pos=0;for(const p of [...parts,...central,e.bytes]){out.set(p,pos);pos+=p.length;}return out;}
export function buildDocx(c:Config,records:Records,warningsConfirmed=false){
 const check=exportDecision(c,records,warningsConfirmed);
 if(check.errors.length)throw Error(`${check.errors.length} blocking errors must be resolved before DOCX export.`);
 if(!check.allowed)throw Error(`${check.warnings.length} review warnings require confirmation before DOCX export.`);
 const entries:Record<string,Uint8Array>={};for(const [name,b64] of Object.entries(template.entries))entries[name]=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));entries['word/document.xml']=enc.encode(documentXml(c,records));return zip(entries);
}
export function downloadDocx(c:Config,records:Records,warningsConfirmed=false){const bytes=buildDocx(c,records,warningsConfirmed);const blob=new Blob([new Uint8Array(bytes).buffer],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`DTR - ${c.employee.name.trim().replace(/[\\/:*?"<>|]/g,'-')} - ${monthName(c.month)} ${c.year}.docx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
