import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-gpu','--disable-dev-shm-usage'],timeout:180000});
try{
  const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:390,height:844}});
  page.setDefaultTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await page.goto(pathToFileURL('prazeS2D-06.html').href);
  await page.waitForFunction(()=>document.querySelector('#yawVal').textContent==='40°');
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
  for(const name of ['step','guard','dance','wave','lift']){
    await page.tap('[data-action="'+name+'"]');
    assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-action'),name);
  }
  await page.tap('#bones');
  await page.tap('[data-yaw="47"]');
  assert.equal(await page.locator('#yawVal').textContent(),'47°');
  await page.tap('#reset');
  assert.equal(await page.locator('#yawVal').textContent(),'40°');
  assert.deepEqual(errors,[]);
  console.log('Offline touch smoke test passed');
}finally{await browser.close()}
