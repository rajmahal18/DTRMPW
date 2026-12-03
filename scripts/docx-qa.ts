import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildDocx} from '../lib/word.ts';
import {validateMonth} from '../lib/attendance.ts';
import {qaSamples} from './qa-fixtures.ts';
const directory=join(process.cwd(),'artifacts','qa','v1.2.0');mkdirSync(directory,{recursive:true});
for(const sample of qaSamples){
 const check=validateMonth(sample.config,sample.records);
 if(check.errors.length||check.warnings.length)throw Error(sample.name+': '+JSON.stringify(check.issues));
 const file=join(directory,`DTR-QA-${sample.name}.docx`);writeFileSync(file,buildDocx(sample.config,sample.records));
 console.log('Generated synthetic sample: '+file);
}
