// Optional end-to-end check. Run from the repository root after pack04.py.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {decode} from './readback.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fileURL=p=>pathToFileURL(resolve(p)).href;
const lab=fileURL(process.argv[2] || 'prazeS2D-04.html');
const report=fileURL(process.argv[3] || 'docs/core-04.html');
const timeout=Number(process.env.S2D_TIMEOUT || 180000);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const ref=readFileSync('experiments/04/gesture.png');
const expected=[];
const timing=decode(ref,(i,rgba)=>{expected[i]=digest(rgba)});
assert.deepEqual(timing,{n:64,w:384,h:576,time:4});
const browser=await chromium.launch({timeout,executablePath:process.env.CHROMIUM_PATH,
  args:['--disable-gpu','--disable-dev-shm-usage','--no-zygote']});
try {
  const page=await browser.newPage({viewport:{width:1180,height:960},hasTouch:true,offline:true});
  page.setDefaultTimeout(timeout);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(lab,{waitUntil:'commit'});
  await page.waitForFunction(()=>document.querySelector('#yawVal')?.textContent==='40°');
  await page.tap('[data-arm="100"]');
  await page.waitForFunction(()=>document.querySelector('#armVal').textContent==='100%');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
  console.log('Offline lab ready. Checking export.');
  const [download]=await Promise.all([page.waitForEvent('download'),page.tap('#clip')]);
  assert.equal(download.suggestedFilename(),'praze-motion-40.png');
  const actual=readFileSync(await download.path());
  assert.deepEqual(decode(actual,(i,rgba)=>assert.equal(digest(rgba),expected[i],'Frame '+i)),timing);
  console.log('64 RGBA frames match. File SHA-256:',digest(actual));
  await page.goto(report,{waitUntil:'domcontentloaded'});
  await page.tap('[data-show="last"]');
  await page.waitForFunction(()=>document.querySelector('#sample').naturalWidth===640 &&
    document.querySelector('.film img').naturalWidth===1400);
  assert.deepEqual(errors,[]);
  console.log('Report and touch controls OK.');
} finally {
  await browser.close();
}
