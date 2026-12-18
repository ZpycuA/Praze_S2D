import test from 'node:test';
import assert from 'node:assert/strict';
import {contourRow} from '../src/contour.mjs';
import {renderParts} from '../src/parts.mjs';
import {compileRig} from '../src/core.mjs';
import {sheet} from '../src/sheet.mjs';
const rig=compileRig(sheet);

test('tip closes before the eye, then both are closed',()=>{
  assert.equal(contourRow(40,454).extent,0);
  assert.ok(contourRow(40,382).extent>0);
  assert.equal(contourRow(45,382).extent,0);
  assert.equal(contourRow(30,382),null);
  assert.equal(contourRow(60,382),null);
});
test('visible far side shrinks monotonically with bounded scale',()=>{
  for(let y=299;y<645;y+=3){
    let last=Infinity;
    for(let yaw=31;yaw<=50;yaw+=.5){
      const {extent,scale}=contourRow(yaw,y);
      assert.ok(extent>=0 && extent<=last && scale>=.78);
      last=extent;
    }
  }
});
test('paired output preserves Core 02, contour hides far source and seeking is reversible',()=>{
  const out=new Uint8ClampedArray(4*724*724),old=out.slice(),ref=out.slice();
  const frames=[10,80,240].map(c=>out.slice().fill(c));
  const draw=yaw=>renderParts(frames,out,rig.pose(yaw),'contour',old,[452,456]);
  draw(40);
  renderParts(frames,ref,rig.pose(40),'parts',null,[452,456]);
  assert.deepEqual(old,ref);
  const i=4*(724*454+570);
  assert.equal(out[i],240);
  assert.notEqual(old[i],240);
  const saved=out.slice();
  draw(43);draw(40);
  assert.deepEqual(saved,out);
  for(const [k,key] of sheet.views.entries()){
    renderParts(frames,out,rig.pose(key.yaw),'contour',old);
    assert.deepEqual(out,frames[k]);assert.deepEqual(old,frames[k]);
  }
});
