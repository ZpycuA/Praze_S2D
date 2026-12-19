import test from 'node:test';
import assert from 'node:assert/strict';
import {armPose,bodyRig,steerWrist} from '../src/body.mjs';
import {evaluateMotion,wristTrack,actions} from '../src/motion.mjs';
import {renderFace07} from '../src/parts.mjs';
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('circular corrections interpolate across the seam and decay locally',()=>{
  const keys=[{frame:62,delta:[10,-15,0]},{frame:2,delta:[20,5,0]}];
  assert.deepEqual(wristTrack(keys,0),[15,-5,0]);
  assert.deepEqual(wristTrack(keys,1),wristTrack(keys,0));
  assert.deepEqual(wristTrack(keys,2/64),keys[1].delta);
  assert.deepEqual(wristTrack(keys,14/64),[0,0,0]);
});
test('wrist solver reaches a reachable point, preserves length and clamps impossible edits',()=>{
  const a=armPose(-1,.5);
  const target=a.wrist.map((v,i)=>v+[20,-14,0][i]);
  steerWrist(a,[20,-14,0]);
  assert.ok(distance(target,a.wrist)<1e-6);
  for(const delta of [[900,0,0],[-500,-300,0],[0,0,1000]]){
    steerWrist(a,delta);
    assert.ok(Math.abs(distance(a.shoulder,a.elbow)-236)<1e-6);
    assert.ok(Math.abs(distance(a.elbow,a.wrist)-216)<1e-6);
    assert.ok(Math.abs(distance(a.wrist,a.tip)-124)<1e-6);
  }
  assert.throws(()=>steerWrist(a,[NaN,1,2]));
});
test('phase edits influence the rig only locally, with no input mutation',()=>{
  const keys=[[{frame:32,delta:[-65,50,0]}],[]];
  const clean={action:'lift'},edited={...clean,keys};
  const hand=(s,t)=>bodyRig(evaluateMotion(s,t)).skeleton.arms[0].wrist;
  assert.deepEqual(hand(clean,0),hand(edited,0));
  assert.ok(distance(hand(clean,.5),hand(edited,.5))>20);
  assert.deepEqual(keys[0][0].delta,[-65,50,0]);
});
test('nose correction leaves the eye and unrelated views byte-exact',()=>{
  const dark=new Uint8ClampedArray(724*724*4),out=dark.slice();
  const frames=[dark.slice(),dark.slice(),dark.slice().fill(230)];
  renderFace07(frames,out,{yaw:45.5,t:15.5/30},dark);
  assert.equal(out[4*(724*380+470)],0);
  assert.equal(out[4*(724*523+520)],230);
  renderFace07(frames,out,{yaw:43,t:13/30},dark);
  assert.deepEqual(out,dark);
});
test('all presets remain finite at half-frame offsets including combined controls',()=>{
  let max=0,worst;
  for(const action of actions){
    let prev;
    for(let i=0;i<=128;i++){
      const state=evaluateMotion({action},i/128);
      const rig=bodyRig(state);
      const tips=rig.skeleton.arms.map(a=>a.tip);
      if(prev)for(let k=0;k<2;k++){
        const d=distance(prev[k],tips[k]);
        if(d>max){max=d;worst=[action,i,k]}
      }
      prev=tips;
      const mixed=bodyRig({...state,squat:.65,knee:.75,turn:28});
      assert.ok([...mixed.legs.flat(2),...mixed.skeleton.arms.flatMap(a=>a.tip)].every(Number.isFinite));
    }
  }
  console.log({maxTipDelta128:max,worst});
  assert.ok(max<80);
});
