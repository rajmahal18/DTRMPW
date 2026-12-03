// Dependency-free browser checks through Chrome DevTools Protocol.
// Start the app and a dedicated headless Chrome with --remote-debugging-port=9223 first.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const output = path.resolve('artifacts/qa');
fs.mkdirSync(output, {recursive: true});
const startedAt = Date.now();
const newDownloads = () => fs.readdirSync(output).filter(f => f.endsWith('.docx') && fs.statSync(path.join(output, f)).mtimeMs >= startedAt);
const pages = await (await fetch('http://127.0.0.1:9223/json')).json();
const page = pages.find(p => p.type === 'page' && !p.url.startsWith('chrome'));
if (!page) throw Error('No browser test page available');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {ws.addEventListener('open', resolve, {once: true}); ws.addEventListener('error', reject, {once: true});});
let id = 0;
const pending = new Map(), runtimeErrors = [];
ws.addEventListener('message', e => {
  const message = JSON.parse(e.data);
  if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails.text);
  if (!message.id) return;
  const task = pending.get(message.id); pending.delete(message.id);
  if (message.error) task?.reject(Error(message.error.message)); else task?.resolve(message.result);
});
function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const callId = ++id, timer = setTimeout(() => {pending.delete(callId); reject(Error('CDP timeout: ' + method));}, 30000);
    pending.set(callId, {resolve: value => {clearTimeout(timer); resolve(value);}, reject: error => {clearTimeout(timer); reject(error);}});
    ws.send(JSON.stringify({id: callId, method, params}));
  });
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(expression) {
  for (let i = 0; i < 150; i++) {if (await evaluate(expression)) return; await wait(100);}
  throw Error('Browser condition timed out: ' + expression);
}
async function click(text) {
  assert.equal(await evaluate(`(()=>{const scope=document.querySelector('dialog[open]')??document;const b=[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}&&b.getClientRects().length);if(!b||b.disabled)return false;b.click();return true})()`), true, text);
  await wait(100);
}
async function input(selector, value) {
  await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Input missing');const p=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
  await wait(100);
}
async function screenshot(name) {
  const result = await cdp('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(path.join(output, name), Buffer.from(result.data, 'base64'));
}
try {
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:output});
  await cdp('Emulation.setDeviceMetricsOverride',{width:1365,height:900,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:'http://127.0.0.1:3000'});await cdp('Page.bringToFront');
  await until(`!!document.querySelector('.step-content input')`);
  // A dedicated QA profile is reset to avoid dependence on earlier runs.
  await evaluate(`localStorage.clear()`);await cdp('Page.reload');await until(`!!document.querySelector('.step-content input')`);
  await evaluate(`window.confirm=()=>true;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedPrompt=text}}});`);
  const title=()=>evaluate(`document.querySelector('h1').textContent`);
  async function go(step){await evaluate(`(()=>{const b=document.querySelectorAll('.stepper button')[${step}];if(b.disabled)throw Error('Step disabled');b.click()})()`);await wait(100);}
  async function labeled(label,value){
    const selector=await evaluate(`(()=>{const labels=[...document.querySelectorAll('label')];const l=labels.find(l=>l.querySelector('span')?.textContent===${JSON.stringify(label)});if(!l)throw Error('Missing label '+${JSON.stringify(label)});const e=l.querySelector('input,select,textarea');e.setAttribute('data-qa-input','current');return '[data-qa-input="current"]'})()`);
    await input(selector,value);await evaluate(`document.querySelector('[data-qa-input="current"]').removeAttribute('data-qa-input')`);
  }
  async function openDetails(summary){await evaluate(`(()=>{const s=[...document.querySelectorAll('summary')].find(e=>e.textContent===${JSON.stringify(summary)});s.parentElement.open=true})()`);}
  assert.equal(await title(),'Details');assert.equal(await evaluate(`document.querySelectorAll('.stepper li').length`),6);
  await click('Continue');assert.equal(await title(),'Details');assert.match(await evaluate(`document.querySelector('[role=alert]').textContent`),/employee full name/);
  await labeled('Employee full name','QA Employee');await labeled('Signatory full name','QA Signatory');await labeled('Signatory position / designation','Director');
  await labeled('Month','11');await labeled('Year','2026');
  assert.equal(await evaluate(`document.querySelectorAll('.step-content input:not([type=checkbox])').length`),3);
  await openDetails('Saved signatories');await click('Save / update signatory');await evaluate(`document.querySelector('input[type=checkbox]').click()`);
  await screenshot('wizard-desktop-details.png');await click('Continue');assert.equal(await title(),'Schedule');
  assert.equal(await evaluate(`document.querySelector('.schedule-options [aria-pressed=true] strong').textContent`),'5-day workweek');
  await click('Back');assert.equal(await evaluate(`document.querySelector('.step-content input').value`),'QA Employee');
  assert.ok(await evaluate(`document.querySelector('.stepper li').classList.contains('current')`));await click('Continue');
  await click('Custom scheduleSelect your working weekdays');assert.equal(await title(),'Schedule');
  assert.equal(await evaluate(`document.querySelectorAll('.weekdays button').length`),7);
  await evaluate(`document.querySelector('.weekdays button').click()`);await click('My schedule changed during the monthPrevious schedule, effective date and new schedule');
  await input('[aria-label="Previous work schedule type"]','four');await input('[aria-label="New work schedule type"]','five');await labeled('New schedule effective date','2026-11-16');
  assert.match(await evaluate(`document.querySelector('[aria-label^="2026-11-06:"]').getAttribute('aria-label')`),/FRIDAY/);
  assert.match(await evaluate(`document.querySelector('[aria-label^="2026-11-20:"]').getAttribute('aria-label')`),/Working day/);
  await screenshot('wizard-desktop-schedule.png');await click('Continue');assert.equal(await title(),'Calendar');
  await openDetails('Select a date range');await labeled('From date','2026-11-04');await labeled('Through date','2026-11-07');await click('Select range');
  await labeled('Status for selected dates','Travel Order');await labeled('Travel order reference','TRAVEL ORDER NO. QA 001');await click('Apply status');
  await evaluate(`document.querySelector('button[aria-label^="2026-11-30:"]').click()`);await labeled('Status for selected dates','Holiday');await click('Apply status');
  await click('Continue');assert.equal(await title(),'Import biometric attendance');
  await click('Copy AI Prompt');assert.match(await evaluate('window.copiedPrompt'),/reports for November 2026/);assert.ok((await evaluate('window.copiedPrompt')).length<2000);
  assert.equal(await evaluate(`document.querySelector('a').href`),'https://chatgpt.com/');assert.equal(await evaluate(`document.querySelectorAll('dialog').length`),0);
  await evaluate(`navigator.clipboard.writeText=async()=>{throw Error('Denied')}`);await click('Copy AI Prompt');assert.equal(await evaluate(`document.querySelector('#ai-prompt').closest('details').open`),true);await until(`document.activeElement.id==='ai-prompt'`);
  const header='date,am_in,am_out,pm_in,pm_out\n';
  await input('[aria-label="Attendance CSV"]',header+'2026-11-02,,,,');await click('Import Attendance');assert.match(await evaluate(`document.querySelector('.import-feedback').textContent`),/No attendance timestamps were found/);
  await click('Continue');assert.equal(await title(),'Review');assert.match(await evaluate(`document.querySelector('.import-feedback').textContent`),/No attendance timestamps/);await click('Back');
  await input('[aria-label="Attendance CSV"]','CSV:\n```csv\n'+header+'2026-11-02,07:25,12:19,12:14,18:30\n2026-11-20,08:00,,,17:00\n```\nReview against source.');await click('Import Attendance');await click('Continue');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2026-11-02 pm_in"]').value`),'12:14');
  await click('Continue');assert.equal(await title(),'Review');assert.equal(await evaluate(`!!document.querySelector('.paper')`),false);await click('Review first error');await until(`document.activeElement.getAttribute('aria-invalid')==='true'`);
  assert.equal(newDownloads().length,0);await click('All dates 30');await input('[aria-label="2026-11-02 pm_in"]','12:20');
  await click('Back');await input('[aria-label="Attendance CSV"]',header+'2026-11-31,,,,');await click('Import Attendance');assert.match(await evaluate(`document.querySelector('[role=alert]').textContent`),/Import rejected/);await click('Continue');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2026-11-02 pm_in"]').value`),'12:20');
  console.log('PASS: six-step navigation, required fields, draft retention, schedule transition, range/travel event, concise prompt and clipboard fallback');
  console.log('PASS: empty extraction notice, structural rejection preserves draft, chronological errors block Download and manual correction revalidates');
  await click('Edit schedule');await input('[aria-label="New work schedule type"]','four');await go(4);
  assert.equal(await evaluate(`document.querySelector('[aria-label="2026-11-20 am_in"]').value`),'08:00');assert.match(await evaluate(`document.querySelector('#attendance-2026-11-20').textContent`),/FRIDAY/);
  await click('Edit schedule');await input('[aria-label="New work schedule type"]','five');await go(4);await click('Edit calendar');
  await evaluate(`document.querySelector('button[aria-label^="2026-11-02:"]').click()`);await labeled('Status for selected dates','AM Suspended');await click('Apply status');await go(4);
  await input('[aria-label="2026-11-02 am_in"]','18:30');await click('Continue');assert.equal(await title(),'Review');
  await click('All dates 30');await input('[aria-label="2026-11-02 am_in"]','07:25');await click('Continue');assert.equal(await title(),'Download');
  assert.equal(await evaluate(`document.querySelectorAll('.form-copy').length`),2);assert.equal(await evaluate(`document.querySelectorAll('.form-copy .designation')[0].textContent`),'(Name)');
  assert.equal(await evaluate(`document.querySelectorAll('.dtr-table td[rowspan="4"][colspan="4"]').length`),2);
  assert.equal(await evaluate(`document.querySelectorAll('.paper input').length`),0);
  await screenshot('wizard-desktop-download.png');
  for(const width of [320,375,390,768,1365]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<1000});
    for(let step=0;step<6;step++){
      await go(step);assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true,`${width}px step ${step+1}`);
      if(width===375&&step===4)await screenshot('wizard-mobile-review.png');if(width===375&&step===0)await screenshot('wizard-mobile-details.png');if(width===375&&step===2)await screenshot('wizard-mobile-calendar.png');
    }
  }
  await click('Download Word Document');assert.equal(await evaluate(`document.querySelector('dialog').open`),true);assert.match(await evaluate(`document.querySelector('dialog').textContent`),/hidden in the DTR by SUSPENDED/);
  // Native modal keeps editor controls out of focus and supports Escape.
  await cdp('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});await until(`!document.querySelector('dialog')`);
  await click('Download Word Document');await click('Confirm and download');for(let i=0;i<100&&!newDownloads().length;i++)await wait(100);assert.ok(newDownloads().length);
  await click('Return to review');assert.equal(await evaluate(`document.querySelector('[aria-label="2026-11-02 pm_in"]').value`),'12:20');await click('Continue');
  await evaluate('window.confirm=()=>false');await click('Start another DTR');assert.equal(await title(),'Download');await evaluate('window.confirm=()=>true');await click('Start another DTR');assert.equal(await title(),'Details');assert.equal(await evaluate(`document.querySelector('.step-content input').value`),'QA Employee');
  await click('Continue');assert.equal(await evaluate(`document.querySelectorAll('.schedule-transition').length`),0);await click('Continue');assert.equal(await evaluate(`document.querySelectorAll('.special').length`),1); // Legend swatch only.
  await click('Continue');assert.equal(await evaluate(`document.querySelector('[aria-label="Attendance CSV"]').value`),'');await click('Continue');await input('[aria-label="2026-11-02 am_in"]','08:00');
  await go(0);await evaluate('window.confirm=()=>false');await labeled('Month','12');assert.equal(await evaluate(`document.querySelectorAll('select')[1].value`),'11');
  await evaluate('window.confirm=()=>true');await labeled('Month','12');assert.equal(await evaluate(`document.querySelector('.step-content input').value`),'QA Employee');await click('Continue');await click('Continue');await click('Continue');await click('Continue');assert.equal(await evaluate(`document.querySelector('.attendance-times input').value`),'');
  await go(0);await evaluate(`document.querySelector('[aria-label="Toggle theme"]').click()`);await wait(100);
  const saved=await evaluate(`JSON.parse(localStorage.getItem('dtr.preferences.v1'))`);assert.equal(saved.employee.name,'QA Employee');assert.equal(saved.profiles.length,1);assert.equal(saved.records,undefined);assert.equal(saved.schedule.periods,undefined);assert.equal(saved.exceptions,undefined);
  await cdp('Page.reload');await until(`!!document.querySelector('.step-content input')`);assert.equal(await evaluate(`document.querySelector('.step-content input').value`),'QA Employee');assert.equal(await evaluate(`!!document.querySelector('.shell.dark')`),true);
  // Existing v1 preferences retain names and profiles, but removed details and dated transitions are ignored.
  await evaluate(`localStorage.setItem('dtr.preferences.v1',JSON.stringify({employee:{name:'Legacy QA',position:'Old Position'},office:'Old Office',signatory:{name:'Legacy Signatory',position:'Director'},schedule:{off:[0,5,6],hours:['08:00','12:00','13:00','17:00'],periods:[{start:'2026-11-16',working:[1,2,3,4,5]}]},profiles:[{name:'Legacy Signatory',position:'Director'}]}))`);
  await cdp('Page.reload');await until(`!!document.querySelector('.step-content input')`);assert.equal(await evaluate(`document.querySelector('.step-content input').value`),'Legacy QA');assert.ok(!await evaluate(`document.querySelector('.step-content').textContent.includes('Old Position')`));await click('Continue');assert.equal(await evaluate(`document.querySelector('.schedule-options [aria-pressed=true] strong').textContent`),'4-day workweek');assert.equal(await evaluate(`document.querySelectorAll('.schedule-transition').length`),0);
  await go(0);await evaluate('window.confirm=()=>true');await click('Clear saved personal information');assert.equal(await evaluate(`localStorage.getItem('dtr.preferences.v1')`),null);
  assert.deepEqual(runtimeErrors,[]);
  console.log('PASS: schedule/calendar changes retain punches, excluded chronology blocks export, preview merges and confirmed editable DOCX download');
  console.log('PASS: all six steps at 320/375/390/768/1365px without page overflow; saved preferences, theme, migration, period-change cancellation and new DTR');
  const fixtureDirectory=path.join(output,'v1.2.0');
  if(fs.existsSync(fixtureDirectory))for(const file of fs.readdirSync(fixtureDirectory).filter(f=>f.startsWith('Preview-')&&f.endsWith('.html'))){
    await cdp('Emulation.setDeviceMetricsOverride',{width:900,height:1300,deviceScaleFactor:1,mobile:false});
    const url=pathToFileURL(path.join(fixtureDirectory,file)).href;
    await cdp('Page.navigate',{url});await until(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&document.querySelectorAll('.form-copy').length===2`);
    await cdp('Page.bringToFront');await evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))`);await wait(200);
    const clip=await evaluate(`(()=>{const r=document.querySelector('.paper-stage').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
    const capture=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});const pixels=Buffer.from(capture.data,'base64');assert.ok(pixels.length>15000,'Supplementary preview must contain rendered content');fs.writeFileSync(path.join(fixtureDirectory,file.replace('.html','.png')),pixels);
    assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
    console.log('Rendered supplementary HTML preview: '+file);
  }
  assert.deepEqual(runtimeErrors,[]);
}finally{ws.close();}
