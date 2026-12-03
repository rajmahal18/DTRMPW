// Supplementary HTML previews, not a Microsoft Word pagination renderer.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {qaSamples} from './qa-fixtures.ts';
const directory=path.resolve('artifacts/qa/v1.2.0');fs.mkdirSync(directory,{recursive:true});
let source=fs.readFileSync('app/form-preview.tsx','utf8');
for(const name of ['model','attendance','calendar'])source=source.replaceAll(`'../lib/${name}'`,JSON.stringify(pathToFileURL(path.resolve(`lib/${name}.ts`)).href));
const modulePath=path.join(directory,'form-preview.qa.mjs');
fs.writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);
const {FormPreview}=await import(pathToFileURL(modulePath).href);
const css=fs.readFileSync('app/globals.css','utf8').replace("@import 'tailwindcss';",'');
for(const sample of qaSamples){
 const html='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Synthetic DTR preview</title><style>'+css+'</style></head><body><div class="shell" style="padding:20px">'+renderToStaticMarkup(createElement(FormPreview,{config:sample.config,records:sample.records}))+'</div></body></html>';
 const file=path.join(directory,`Preview-${sample.name}.html`);fs.writeFileSync(file,html);console.log('Generated supplementary HTML preview: '+file);
}
