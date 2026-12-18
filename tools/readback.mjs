import assert from 'node:assert/strict';
import {inflateSync,crc32} from 'node:zlib';

// Independent readback of this encoder's RGBA, noninterlaced, source-blended stream.
export function decode(png,check){
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  let seq=0,w,h,pixels,x,y,a,b,n=0,count,time=0;
  for(let pos=8;pos<png.length;){
    const len=png.readUInt32BE(pos),type=png.toString('ascii',pos+4,pos+8);
    const d=png.subarray(pos+8,pos+8+len);
    assert.equal(crc32(png.subarray(pos+4,pos+8+len)),png.readUInt32BE(pos+8+len));
    if(type==='IHDR'){
      w=d.readUInt32BE();h=d.readUInt32BE(4);pixels=Buffer.alloc(4*w*h);
    }
    if(type==='acTL')count=d.readUInt32BE();
    if(type==='fcTL'||type==='fdAT')assert.equal(d.readUInt32BE(),seq++);
    if(type==='fcTL'){
      a=d.readUInt32BE(4);b=d.readUInt32BE(8);x=d.readUInt32BE(12);y=d.readUInt32BE(16);
      assert.ok(x+a<=w && y+b<=h && a>0 && b>0);
      assert.equal(d.readUInt16BE(24),0);
      time+=d.readUInt16BE(20)/d.readUInt16BE(22);
    }
    if(type==='IDAT'||type==='fdAT'){
      const raw=inflateSync(type==='IDAT'?d:d.subarray(4));
      assert.equal(raw.length,(a*4+1)*b);
      for(let j=0;j<b;j++){
        const start=j*(a*4+1);
        assert.equal(raw[start],0);
        raw.copy(pixels,4*((y+j)*w+x),start+1,start+1+4*a);
      }
      check(n++,pixels);
    }
    pos+=len+12;
  }
  assert.equal(n,count);
  return {n,w,h,time};
}
