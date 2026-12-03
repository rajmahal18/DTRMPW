// Dependency-free browser checks through Chrome DevTools Protocol.
// Start the app and a dedicated headless Chrome with --remote-debugging-port=9223 first.
import fs from 'node:fs';
import path from 'node:path';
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
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: output});
  await cdp('Emulation.setDeviceMetricsOverride', {width: 1365, height: 900, deviceScaleFactor: 1, mobile: false});
  await cdp('Page.navigate', {url: 'http://127.0.0.1:3000'});
  await cdp('Page.bringToFront');
  await until(`!!document.querySelector('textarea[aria-label="Attendance CSV"]')`);
  await evaluate(`window.confirm=()=>true;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedPrompt=text;}}});`);
  await input('label:has(select) select', '2');
  await input('label:has(select):nth-child(2) select', '2028');
  await click('Copy ChatGPT prompt');
  assert.match(await evaluate('window.copiedPrompt'), /End date: 2028-02-29/);
  await click('Preview prompt');
  assert.equal(await evaluate(`document.querySelector('dialog').open`), true);
  assert.match(await evaluate(`document.querySelector('[aria-label="Generated transcription prompt"]').value`), /Reporting month: February 2028/);
  // Native modal prevents focus escaping to the editor.
  await evaluate(`document.querySelector('[aria-label="Attendance CSV"]').focus()`);
  assert.equal(await evaluate(`!!document.activeElement.closest('dialog')`), true);
  await cdp('Input.dispatchKeyEvent', {type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27});
  await cdp('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27});
  await until(`!document.querySelector('dialog')`);
  console.log('PASS: live leap-year prompt, copy action, modal focus and Escape');
  await evaluate(`navigator.clipboard.writeText=async()=>{throw Error('Clipboard denied')}`);
  await click('Copy ChatGPT prompt');
  await until(`!!document.querySelector('dialog')`);
  assert.match(await evaluate(`document.querySelector('[role="status"]').textContent`), /Clipboard unavailable/);
  await click('Close');
  // Fill required document metadata and office hours with synthetic QA data.
  const configInputs = ['QA Employee', 'Engineer II', 'QA Office', 'QA Signatory', 'Director'];
  await evaluate(`window.qaSet=(e,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};`);
  for (let i = 0; i < configInputs.length; i++) {
    await evaluate(`window.qaSet(document.querySelectorAll('#configuration label.field input')[${i}],${JSON.stringify(configInputs[i])})`); await wait(80);
  }
  for (const [i, value] of ['08:00', '12:00', '13:00', '17:00'].entries()) {
    await evaluate(`window.qaSet(document.querySelectorAll('input[type=time]')[${i}],${JSON.stringify(value)})`); await wait(80);
  }
  await evaluate(`navigator.clipboard.writeText=async text=>{window.copiedPrompt=text;}`);
  await click('Copy ChatGPT prompt');
  assert.match(await evaluate('window.copiedPrompt'), /08:00–12:00/);
  assert.match(await evaluate('window.copiedPrompt'), /13:00–17:00/);
  const header = 'date,am_in,am_out,pm_in,pm_out\n';
  await input('[aria-label="Attendance CSV"]', 'CSV follows:\n```csv\n' + header + '2028-02-01,07:25,12:19,12:14,18:30\n```\nReview your source.');
  await click('Import CSV');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2028-02-01 pm_in"]').value`), '12:14');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2028-02-01 pm_in"]').getAttribute('aria-invalid')`), 'true');
  await click('Download DOCX');
  assert.equal(await evaluate(`!!document.querySelector('dialog')`), false);
  await until(`document.activeElement.getAttribute('aria-invalid')==='true'`);
  assert.equal(newDownloads().length, 0, 'error must not download DOCX');
  console.log('PASS: prose-wrapped import keeps source values, marks error, blocks export, focuses first error');
  await screenshot('desktop-error.png');
  await input('[aria-label="2028-02-01 pm_in"]', '12:20');
  await click('All dates 29');
  // A failed import keeps prior attendance intact.
  await input('[aria-label="Attendance CSV"]', header + '2028-02-30,,,,');
  await click('Import CSV');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2028-02-01 pm_in"]').value`), '12:20');
  console.log('PASS: manual correction revalidates; failed structural import preserves draft');
  await cdp('Emulation.setDeviceMetricsOverride', {width: 375, height: 812, deviceScaleFactor: 1, mobile: true});
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true, '375px page overflow');
  await evaluate(`document.querySelector('.review-filters').scrollIntoView({block:'start'})`);
  await screenshot('mobile-review.png');
  for (const width of [320, 390, 768]) {
    await cdp('Emulation.setDeviceMetricsOverride', {width, height: 812, deviceScaleFactor: 1, mobile: true});
    assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true, width + 'px page overflow');
  }
  await click('Preview DTR');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.preview-panel')).display`), 'block');
  await click('Download DOCX');
  await until(`!!document.querySelector('dialog')`);
  assert.match(await evaluate(`document.querySelector('dialog').textContent`), /review warnings remain/);
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true, 'modal page overflow');
  await screenshot('mobile-export-review.png');
  await click('I reviewed the warnings and date statuses — Download DOCX');
  for (let i = 0; i < 100 && !newDownloads().length; i++) await wait(100);
  assert.ok(newDownloads().length, 'confirmed warning-only DOCX download');
  console.log('PASS: mobile 320/375/390/768px without overflow; preview and confirmed DOCX download');
  await click('Close');
  // Import replacement can be cancelled.
  await evaluate('window.confirm=()=>false');
  await input('[aria-label="Attendance CSV"]', header + '2028-02-01,09:00,12:00,13:00,17:00');
  await click('Import CSV');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2028-02-01 am_in"]').value`), '07:25');
  assert.equal(await evaluate(`localStorage.getItem('dtr.preferences.v1')`), null, 'attendance must not persist');
  await evaluate('window.confirm=()=>true');
  await evaluate(`document.querySelector('.calendar button').click()`);
  await input('section:nth-of-type(3) select', 'AM SUSPENDED');
  await click('Apply status');
  assert.equal(await evaluate(`document.querySelector('[aria-label="2028-02-01 am_in"]').disabled`), false);
  await input('[aria-label="2028-02-01 am_in"]', '18:30');
  await click('Preview DTR');
  await click('Download DOCX');
  assert.equal(await evaluate(`!!document.querySelector('dialog')`), false, 'excluded punches must still block export');
  await click('All dates 29');
  await input('[aria-label="2028-02-01 am_in"]', '07:25');
  await click('Preview DTR');
  await click('Download DOCX');
  assert.match(await evaluate(`document.querySelector('dialog .issue-warning').textContent`), /hidden in the DTR by SUSPENDED/);
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
  await screenshot('mobile-export-review.png');
  await click('Close'); await click('Close');
  console.log('PASS: excluded punches stay editable and validated; hidden source punches require explicit status review');
  await click('Save / update signatory');
  await input('[aria-label="Schedule preset name"]', 'QA schedule');
  await click('Save preset');
  await evaluate(`document.querySelector('input[type=checkbox]').click()`);
  await until(`!!localStorage.getItem('dtr.preferences.v1')`);
  const saved = await evaluate(`JSON.parse(localStorage.getItem('dtr.preferences.v1'))`);
  assert.equal(saved.employee.name, 'QA Employee'); assert.equal(saved.profiles.length, 1); assert.equal(saved.presets.length, 1);
  assert.equal(saved.records, undefined); assert.equal(saved.csv, undefined); assert.equal(saved.exceptions, undefined);
  await evaluate(`document.querySelector('[aria-label="Toggle theme"]').click()`);
  await cdp('Page.reload');
  await until(`!!document.querySelector('[aria-label="Attendance CSV"]')`);
  assert.equal(await evaluate(`document.querySelector('#configuration input').value`), 'QA Employee');
  assert.equal(await evaluate(`document.querySelector('[aria-label="Attendance CSV"]').value`), '');
  assert.equal(await evaluate(`!!document.querySelector('.shell.dark')`), true);
  assert.equal(await evaluate(`document.querySelector('.attendance-times input').value`), '');
  await evaluate('window.confirm=()=>true');
  await click('Clear saved personal information');
  assert.equal(await evaluate(`localStorage.getItem('dtr.preferences.v1')`), null);
  console.log('PASS: saved signatory, schedule preset, opt-in preferences and theme restore; raw attendance never persists');
  assert.deepEqual(runtimeErrors, []);
  console.log('PASS: replacement cancellation, local-only draft and no browser runtime errors');
} finally {ws.close();}
