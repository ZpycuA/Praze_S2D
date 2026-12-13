import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitParts,auditPart,missingRanges} from '../src/coverage.mjs';
import {visibility,renderParts} from '../src/parts.mjs';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
const rig=compileRig(sheet);
const angles=Array.from({length:61},(_,i)=>i);
const views=[0,30,60];
test('unseen, missing and hidden have different handling',()=>{
  const eye=portraitParts[1];
  assert.deepEqual(auditPart(eye,30,views),{state:'covered',sources:[30]});
  assert.equal(auditPart(eye,30,[0,60]).state,'missing');
  assert.equal(auditPart(eye,45,views).state,'hidden');
  assert.deepEqual(missingRanges(eye,angles,views),[[38,44]]);
  const extra={...eye,samples:[...eye.samples,[41,38,44]]};
  assert.deepEqual(missingRanges(extra,angles,[...views,41]),[]);
});
test('missing garment data is never treated as an invisible sleeve',()=>{
  const sleeve={visible:[20,60],samples:[[30,20,37],[60,50,60]]};
  assert.deepEqual(missingRanges(sleeve,angles,views),[[38,49]]);
  assert.deepEqual(missingRanges(sleeve,angles,[]),[[20,60]]);
});
test('far eye changes monotonically, bounded and independent of playback order',()=>{
  let last=1;
  for(const yaw of angles){
    const v=visibility(yaw);
    assert.ok(v.farEye<=last && v.farEye>=0);
    assert.equal(v.farEye+v.profile,1);
    last=v.farEye;
  }
  assert.equal(visibility(37).farEye,1);
  assert.equal(visibility(45).farEye,0);
});
test('Core 02 preserves exact keys and isolates profile from near eye',()=>{
  const out=new Uint8ClampedArray(724*724*4);
  const frames=[20,80,240].map(c=>out.slice().fill(c));
  for(const [i,yaw] of views.entries()){
    renderParts(frames,out,rig.pose(yaw));
    assert.deepEqual(out,frames[i]);
  }
  renderParts(frames,out,rig.pose(45));
  assert.equal(out[4*(724*410+560)],240);
  assert.ok(out[4*(724*410+360)]<100);
  assert.equal(out[3],255);
});
