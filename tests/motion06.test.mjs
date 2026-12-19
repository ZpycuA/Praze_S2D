import {framing} from '../src/raster.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {actions,choreography} from '../src/motion.mjs';
import {bodyRig,legChain} from '../src/body.mjs';

const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('all actions loop exactly, with fixed lengths and reachable foot targets',()=>{
  let error=0,extent=0,top=Infinity;
  for(const name of actions){
    assert.deepEqual(choreography(name,0),choreography(name,1));
    for(let i=0;i<64;i++){
      const state=choreography(name,i/64);
      const rig=bodyRig(state);
      for(const [j,chain] of rig.legs.entries()){
        const [hip,knee,ankle]=chain;
        assert.ok(Math.abs(distance(hip,knee)-360)<1e-6);
        assert.ok(Math.abs(distance(knee,ankle)-406)<1e-6);
        const [step,lift]=state.feet[j];
        error=Math.max(error,distance(ankle,[(2*j-1)*105+step,1376-lift,.52*lift]));
      }
      for(const arm of [rig.left,rig.right]){
        const points=[arm.shoulder,arm.elbow,arm.wrist,arm.tip].map(rig.rotate);
        [236,216,124].forEach((len,k)=>assert.ok(Math.abs(distance(points[k],points[k+1])-len)<1e-6));
        for(const [x,y] of points){
          extent=Math.max(extent,Math.abs(x)*framing(name));
          top=Math.min(top,(y-630)*framing(name)+630);
        }
      }
    }
  }
  console.log({error,extent,top});
  assert.ok(error<1e-6);
  assert.ok(extent<625&&top>-315);
});
test('unreachable targets saturate at leg length and invalid actions fail',()=>{
  assert.deepEqual(legChain([0,0,0],[0,1000,0],1)[2],[0,766,0]);
  assert.throws(()=>choreography('missing',0));
  assert.throws(()=>choreography('lift',Infinity));
});
