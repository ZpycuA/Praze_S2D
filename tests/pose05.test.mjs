import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyRig} from '../src/body.mjs';

test('turn reaches both limits and saturates there',()=>{
  for(const s of [-1,1]){
    const at=t=>bodyRig({turn:s*t}).rotate([100,0,0]);
    assert.deepEqual(at(35),at(90));
    assert.ok(Math.abs(at(35)[2])>Math.abs(at(15)[2])+30);
  }
});
test('wrist articulates and the forearm stays readable during the crossing',()=>{
  for(const turn of [-35,0,35]){
    for(let i=0;i<=100;i++){
      const {rotate,left}=bodyRig({raise:i/100,turn});
      const {lower,hand}=left;
      for(const d of [hand,lower]){
        assert.ok(Math.abs(Math.hypot(...d)-1)<1e-9);
        const [x,y]=rotate(d);
        if(i>=35&&i<=55)assert.ok(Math.hypot(x,y)>.35);
      }
      if(i===100)assert.ok(Math.hypot(hand[0]-lower[0],hand[1]-lower[1])>.2);
    }
  }
});
