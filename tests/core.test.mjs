import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRig} from '../src/core.mjs';
import {sheet} from '../src/sheet.mjs';
const rig=compileRig(sheet);
test('121 poses stay ordered and reversible including the far eye',()=>{
  const path=Array.from({length:121},(_,i)=>60-Math.abs(60-i));
  for(const [i,yaw] of path.entries()){
    for(const y of [0,235,278,359,382,405,456,532,723]){
      const xs=rig.line(yaw,y);
      assert.ok(xs.every((x,j)=>!j||x>xs[j-1]));
      assert.deepEqual(xs,rig.line(path[120-i],y));
    }
  }
});
test('clamp outside supported poses, reject invalid inputs and crossing',()=>{
  assert.deepEqual(rig.pose(-5),rig.pose(0));
  assert.deepEqual(rig.pose(99),rig.pose(60));
  assert.throws(()=>rig.pose(NaN));
  const bad=structuredClone({...sheet,textureWeight:null,sourceX:null});
  bad.views[1].grid[0][1]=500;
  assert.throws(()=>compileRig(bad),/Crossing/);
});
test('key poses copy all four channels exactly',()=>{
  const out=new Uint8ClampedArray(724*724*4);
  const frames=sheet.views.map((_,i)=>out.slice().fill(i*80));
  for(const [i,v] of sheet.views.entries()){
    rig.render(frames,out,v.yaw);
    assert.deepEqual(out,frames[i]);
  }
});
test('synthetic face marker translates by 8 px without double exposure',()=>{
  const marker=x=>Uint8ClampedArray.from({length:16*4},(_,i)=>
    i%4===3 || Math.abs(Math.floor(i/4)+.5-x)>1 ? 255 : 0);
  const small=compileRig({width:16,height:1,rows:[0,1],
    views:[4,12].map((x,i)=>({yaw:i*30,grid:Array(2).fill([0,x-2,x+2,16])}))});
  const frames=[marker(4),marker(12)],out=marker(0),expected=marker(8);
  small.render(frames,out,15,'fade');
  assert.notDeepEqual(out,expected);
  small.render(frames,out,15);
  assert.deepEqual(out,expected);
});

test('profile correction is local and continuous across key boundaries',()=>{
  assert.equal(sheet.textureWeight(0,.5,456,9),.5);
  assert.equal(sheet.textureWeight(1,.5,456,9),1);
  assert.equal(sheet.textureWeight(1,.5,456,4),.5);
  for(const t of [0,1]) assert.equal(sheet.textureWeight(1,t,456,7),t);
});
test('exposed outline keeps native scale and rejoins the last panel',()=>{
  const sample=(t,x)=>sheet.sourceX(1,t,456,9,x,x+25);
  assert.equal(sample(.5,551)-sample(.5,550),1);
  assert.equal(sample(1,550),550);
});
