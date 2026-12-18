import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32} from 'node:zlib';
import {readFileSync,existsSync} from 'node:fs';
import {animationWriter,gesture} from '../src/animation.mjs';

import {decode} from '../tools/readback.mjs';
test('APNG replaces cleared pixels and holds repeated frames',async()=>{
  const writer=animationWriter(2,2,3,12);
  assert.throws(()=>writer.finish());
  const one=new Uint8ClampedArray(16);one[3]=255;
  const two=new Uint8ClampedArray(16);two[15]=255;
  const frames=[one,two,two];
  for(const f of frames)await writer.append(f);
  const buf=Buffer.from(await writer.finish().arrayBuffer());
  decode(buf,(i,p)=>assert.deepEqual(p,Buffer.from(frames[i])));
});
test('preview and export use a loop with a hold and no endpoint jump',()=>{
  assert.equal(gesture(0),0);assert.equal(gesture(1),0);
  assert.equal(gesture(.5),1);
  for(let i=1;i<64;i++)assert.equal(gesture(i/64),gesture(1-i/64));
});
const file='experiments/04/gesture.png';
test('actual exported animation is four seconds with all frames intact',{skip:!existsSync(file)},()=>{
  const hashes=new Set();
  const result=decode(readFileSync(file),(i,p)=>{
    hashes.add(crc32(p));
    if(process.env.VERIFY_RAW)assert.ok(p.equals(readFileSync(process.env.VERIFY_RAW+'/pose'+Math.min(i,64-i)+'.rgba')));
  });
  assert.deepEqual(result,{n:64,w:384,h:576,time:4});
  assert.ok(hashes.size>=25);
});
