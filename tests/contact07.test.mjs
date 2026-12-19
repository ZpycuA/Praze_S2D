import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyRig,axisGap,handClearance} from '../src/body.mjs';
import {actions,choreography} from '../src/motion.mjs';
test('squat lowers hips and head with both soles planted',()=>{
  const a=bodyRig(),b=bodyRig({squat:1});
  for(const j of [0,1]){
    assert.ok(b.legs[j][0][1]-a.legs[j][0][1]>150);
    assert.ok(b.legs[j][1][2]>130);
    for(const dx of [-22,0,22])assert.deepEqual(b.torso(407+210*j+dx,1500),a.torso(407+210*j+dx,1500));
  }
  assert.ok(b.head(362,350)[1]-a.head(362,350)[1]>150);
});
test('segment contact includes crossings, parallel axes and endpoints',()=>{
  const a=[0,0,0],b=[2,0,0];
  assert.equal(axisGap(a,b,[1,-1,0],[1,1,0]),0);
  assert.equal(axisGap(a,b,[1,3,0],[4,3,0]),3);
  assert.equal(axisGap(a,b,[4,0,0],[4,0,1]),2);
});
test('glove and leg proxy clearance over action cycles',()=>{
  let hands=Infinity,worst=Infinity,count=0,overlaps=0,at;
  for(const name of actions)for(const turn of [-35,0,35])for(let i=0;i<64;i++){
    const r=bodyRig({...choreography(name,i/64),turn});
    const [a,b]=r.skeleton.arms;
    hands=Math.min(hands,axisGap(a.wrist,a.tip,b.wrist,b.tip));
    for(const arm of [r.left,r.right]){
      const gap=handClearance({wrist:r.rotate(arm.wrist),tip:r.rotate(arm.tip)},r.legs);
      if(gap<worst){worst=gap;at=[name,turn,i]}
      if(gap<0)overlaps++;
      count++;
    }
  }
  console.log({worst,at,count,overlaps,hands});
  assert.ok(hands>76);
  assert.equal(overlaps,0);
});
test('base yaw rotates both knees into view and keeps support soles fixed',()=>{
  const r=bodyRig({squat:1,turn:35});
  const front=bodyRig({squat:1});
  const up=bodyRig({turn:35});
  const near=r.legs[0][1];
  assert.ok(Math.abs(near[0]-front.legs[0][1][0])>55);
  for(const u of [407,617]){
    const sole=r.torso(u,1500);
    assert.ok(sole.every((x,i)=>Math.abs(x-up.torso(u,1500)[i])<1e-6));
  }
});
