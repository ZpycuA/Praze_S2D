import {choreography} from './motion.mjs';
import {stage,resolve2x} from './raster.mjs';

// APNG, 8-bit straight RGBA. Every patch replaces all pixels in its
// rectangle (including transparent ones), so moving limbs leave no trails.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let j=0;j<8;j++) i=i&1 ? 0xedb88320^(i>>>1) : i>>>1;
  return i;
});
function uint32(n){
  return Uint8Array.of(n>>>24,n>>>16,n>>>8,n);
}
function chunk(type,bytes=new Uint8Array()){
  const buf=new Uint8Array(12+bytes.length);
  buf.set(uint32(bytes.length));buf.set(new TextEncoder().encode(type),4);
  buf.set(bytes,8);
  let crc=0xffffffff;
  for(let i=4;i<buf.length-4;i++)crc=crcTable[(crc^buf[i])&255]^(crc>>>8);
  buf.set(uint32(~crc),buf.length-4);
  return buf;
}
async function deflate(raw){
  const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export function animationWriter(w,h,count,fps){
  if(![w,h,count,fps].every(n=>Number.isInteger(n)&&n>0)||fps>65535)throw RangeError('Invalid dimensions or timing');
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),
    chunk('IHDR',Uint8Array.of(...uint32(w),...uint32(h),8,6,0,0,0)),
    chunk('acTL',Uint8Array.of(...uint32(count),...uint32(0)))];
  const previous=new Uint32Array(w*h);
  let sequence=0,frames=0;
  async function append(data){
    if(data.length!==w*h*4||frames>=count)throw RangeError('Unexpected frame');
    const pixels=new Uint32Array(data.buffer,data.byteOffset,w*h);
    let x0=0,y0=0,x1=w-1,y1=h-1;
    if(frames){
      x0=w;y0=h;x1=-1;y1=-1;
      for(let i=0;i<pixels.length;i++)if(pixels[i]!==previous[i]){
        const x=i%w,y=(i/w)|0;
        if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      }
      if(x1<0)x0=y0=x1=y1=0;
    }
    const width=x1-x0+1,height=y1-y0+1,stride=4*width+1;
    const raw=new Uint8Array(stride*height);
    for(let y=0;y<height;y++){
      const start=((y0+y)*w+x0)*4;
      raw.set(data.subarray(start,start+4*width),y*stride+1);
    }
    previous.set(pixels);
    const bytes=await deflate(raw);
    parts.push(chunk('fcTL',Uint8Array.of(...uint32(sequence++),...uint32(width),...uint32(height),
      ...uint32(x0),...uint32(y0),0,1,fps>>>8,fps,0,0)));
    if(!frames)parts.push(chunk('IDAT',bytes));
    else{
      const fd=new Uint8Array(bytes.length+4);
      fd.set(uint32(sequence++));fd.set(bytes,4);
      parts.push(chunk('fdAT',fd));
    }
    frames++;
  }
  function finish(){
    if(frames!==count)throw Error('Incomplete animation');
    return new Blob([...parts,chunk('IEND')],{type:'image/apng'});
  }
  return {append,finish};
}

export function gesture(t){
  // Media time, independent of preview speed. Pause briefly at both ends.
  const phase=1-Math.abs(2*t-1);
  const u=Math.max(0,Math.min(1,(phase-.04)/.88));
  return .5-.5*Math.cos(Math.PI*u);
}
export async function exportGesture(suit,head,state,progress=()=>{},frames=64,fps=16){
  const width=384,height=576;
  const scene=stage(width*2,height*2);
  const pixels=new Uint8ClampedArray(width*height*4);
  const writer=animationWriter(width,height,frames,fps);
  for(let i=0;i<frames;i++){
    const pose=state.action?{...state,...choreography(state.action,i/frames)}:{...state,raise:gesture(i/frames)};
    scene.render(suit,head,pose);
    resolve2x(scene,pixels);
    await writer.append(pixels);
    await progress(i+1,frames,scene,pixels);
  }
  return writer.finish();
}
