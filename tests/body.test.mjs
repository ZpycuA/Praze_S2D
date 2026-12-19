import test from 'node:test';
import assert from 'node:assert/strict';
import {armPose,bodyRig,matte} from '../src/body.mjs';
import {stage,resolve2x} from '../src/raster.mjs';
import {eyePose,applyEye} from '../src/eye.mjs';

const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('limb lengths remain constant throughout the gesture',()=>{
  for(let k=0;k<=100;k++){
    const {shoulder,elbow,wrist,tip}=armPose(-1,k/100);
    for(const [a,b,len] of [[shoulder,elbow,236],[elbow,wrist,216],[wrist,tip,124]]){
      assert.ok(Math.abs(dist(a,b)-len)<1e-8);
    }
  }
  assert.deepEqual(armPose(1,1),armPose(1,0));
  assert.throws(()=>bodyRig({raise:NaN}));
});
test('knee flexion lifts only one boot',()=>{
  const a=bodyRig(),b=bodyRig({knee:1});
  assert.ok(b.torso(405,1430)[1]<a.torso(405,1430)[1]);
  assert.deepEqual(a.torso(619,1430),b.torso(619,1430));
});
test('enclosed white survives exterior matte',()=>{
  const data=new Uint8ClampedArray(25*4).fill(255);
  for(const i of [7,11,13,17])data[4*i]=0;
  const result=matte(data,5,5);
  assert.equal(result.data[3],0);
  assert.equal(result.data[12*4+3],255);
  assert.equal(data[3],255);
});
test('resolve advances rows and preserves the red on a transparent edge',()=>{
  const data=new Uint8ClampedArray(4*4*4);
  data.set([255,0,0,255]);data.set([0,255,0,255],60);
  const out=new Uint8ClampedArray(16);
  resolve2x({data,width:4,height:4},out);
  assert.deepEqual([...out],[255,0,0,64,0,0,0,0,0,0,0,0,0,255,0,64]);
});
test('depth chooses arm over face in either draw order',()=>{
  const solid=(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4).fill(255)});
  const suit=solid(1024,1536),head=solid(724,724),view=stage(200,300);
  view.render(suit,head,{raise:0});
  const neutral=view.ids.slice();
  view.render(suit,head,{raise:1});
  const raised=view.ids.slice();
  assert.ok(raised.some((v,i)=>v===3 && neutral[i]===2));
  view.render(suit,head,{raise:1},true);
  assert.deepEqual(view.ids,raised);
});
test('extra view preserves original keys, near eye and nose tip',()=>{
  const dst=new Uint8ClampedArray(724*724*4);
  for(const yaw of [0,30,60])applyEye(dst,null,yaw);
  assert.equal(eyePose(40).weight,1);
  applyEye(dst,new Uint8ClampedArray(1254*1254*4).fill(222),40);
  assert.equal(dst[4*(383*724+545)],222);
  assert.equal(dst[4*(383*724+400)],0);
  assert.equal(dst[4*(455*724+566)],0);
});
