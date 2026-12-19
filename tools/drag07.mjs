// Verify the standalone file on a desktop, including PNG export without guides.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {bodyRig} from '../src/body.mjs';
import {evaluateMotion} from '../src/motion.mjs';
import {stage} from '../src/raster.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-gpu','--disable-dev-shm-usage'],timeout:180000});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1350,height:1100}});
  page.setDefaultTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(process.argv[2]||'prazeS2D-07.html').href,{waitUntil:'commit'});
  await page.waitForFunction(()=>document.querySelector('#yawVal')?.textContent==='45.5°',null,{polling:300});
  async function save(){
    const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
    const png=readFileSync(await file.path());
    assert.equal(png.readUInt32BE(16),640);
    assert.equal(png.readUInt32BE(20),960);
    return png;
  }
  await page.click('[data-arm="50"]');
  const before=await save();
  await page.click('#edit');
  const rect=await page.locator('#body').boundingBox();
  const r=bodyRig(evaluateMotion({action:'lift'},.25));
  const [x,y]=stage().project(r.skeleton.arms[0].wrist);
  const scale=Math.min(rect.width/640,rect.height/960);
  const px=rect.x+rect.width/2+(x-320)*scale,py=rect.y+rect.height/2+(y-480)*scale;
  await page.mouse.move(px,py);
  await page.mouse.down();
  await page.mouse.move(px-48*scale,py-28*scale);
  await page.mouse.up();
  assert.match(await page.locator('#keyCount').textContent(),/16/);
  const after=await save();
  assert.ok(!after.equals(before));
  await page.click('#edit');
  assert.ok(after.equals(await save()));
  await page.click('[data-action="step"]');
  assert.equal(await page.locator('#keyCount').textContent(),'尚无修改');
  await page.click('[data-arm="50"]');
  assert.match(await page.locator('#keyCount').textContent(),/16/);
  await page.click('#clearEdits');
  assert.ok(before.equals(await save()));
  assert.deepEqual(errors,[]);
  console.log('Wrist key, action isolation, clear and PNG export passed');
}finally{await browser.close()}
