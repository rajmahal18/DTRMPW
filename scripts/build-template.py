"""Build sanitized template module from a locally converted Word reference."""
import sys,json,base64,zipfile,copy
from lxml import etree as E
from pathlib import Path
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; ns={'w':W}; q=lambda x:'{'+W+'}'+x
src=Path(sys.argv[1]); out=Path(__file__).resolve().parents[1]/'lib'/'word-template.ts'
with zipfile.ZipFile(src) as z:
 root=E.fromstring(z.read('word/document.xml')); body=root.find(q('body')); tables=body.findall(q('tbl')); pars=body.findall(q('p'))
 assert len(tables)==10 and len(pars)==50
 def replace_text(el,marker):
  ts=el.xpath('.//w:t',namespaces=ns)
  if ts:
   for t in ts[:-1]: t.text=''
   ts[-1].text=marker
  else:
   run=el.xpath('.//w:r',namespaces=ns)[-1]; E.SubElement(run,q('t')).text=marker
 def center(el):
  p=el.find('.//'+q('pPr')); jc=p.find(q('jc'))
  if jc is None: jc=E.SubElement(p,q('jc'))
  jc.set(q('val'),'center')
 def xml(el): return E.tostring(el,encoding='unicode',with_tail=False)
 # Store an ordinary row and a merged-cell prototype using source formatting.
 source=tables[2].findall(q('tr')); regular=copy.deepcopy(source[2]); cells=regular.findall(q('tc'))
 for i,c in enumerate(cells): replace_text(c,'{{CELL'+str(i)+'}}')
 row_xml=xml(regular)
 merged=copy.deepcopy(source[4].findall(q('tc'))[1]); replace_text(merged,'{{LABEL}}'); merged_xml=xml(merged)
 for off in [0,5]:
  replace_text(tables[off],'{{EMPLOYEE}}')
  replace_text(tables[off+1].findall(q('tr'))[0].findall(q('tc'))[1],'{{PERIOD}}')
  for k,marker in [(1,'{{HOURS_AM}}'),(2,'{{HOURS_PM}}')]:
   # Use two compact lines in regular-hours cell instead of putting weekday hours in Saturday field.
   row=tables[off+1].findall(q('tr'))[k]
   if k==1: replace_text(row.findall(q('tc'))[-1],'{{HOURS}}')
  t=tables[off+2]; rows=t.findall(q('tr')); idx=t.index(rows[2]);
  for r in rows[2:33]: t.remove(r)
  t.insert(idx,E.Comment('DTR_ROWS'))
  last=rows[33].findall(q('tc')); replace_text(last[-2],'{{TOTAL_H}}');replace_text(last[-1],'{{TOTAL_M}}')
  replace_text(tables[off+4],'{{SIGNATORY}}');center(tables[off+4])
 for i in [4,29]: replace_text(pars[i],'{{POSITION}}')
 for i in [18,43]: replace_text(pars[i],'{{SIGN_POSITION}}');center(pars[i])
 # Explicit column break replaces the original spacing-based column transition.
 for i in range(19,25): body.remove(pars[i])
 for i in range(44,50): body.remove(pars[i])
 run=E.Element(q("r")); br=E.SubElement(run,q("br")); br.set(q("type"),"column"); pars[25].insert(1,run)
 doc=xml(root)
 # Remove metadata and any ancillary document properties, while preserving required package entries.
 entries={}
 for name in z.namelist():
  if name=='word/document.xml' or name.endswith('/'): continue
  data=z.read(name)
  if name.startswith('docProps/'):
   tree=E.fromstring(data)
   for el in list(tree): tree.remove(el)
   data=E.tostring(tree,encoding='UTF-8',xml_declaration=True)
  entries[name]=base64.b64encode(data).decode()
 # Ensure no actual employee/signatory information remains anywhere.
 for value in [doc,row_xml,merged_xml,*[base64.b64decode(v).decode('utf-8','ignore') for v in entries.values()]]:
  assert not any(x in value.upper() for x in ['ALRAHJE','SUMAMPAO','12:51','18:31']), 'Unsanitized reference content'
 out.write_text('// Generated from the supplied Word reference; no personal records.\nexport const template = '+json.dumps({'document':doc,'row':row_xml,'merged':merged_xml,'entries':entries},ensure_ascii=True,separators=(',',':'))+' as const;\n')
