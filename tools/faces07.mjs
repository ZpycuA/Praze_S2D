// Run from project root with Node 22. pngjs is needed only to decode source images.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {deflateSync,crc32} from 'node:zlib';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
import {renderFace06,renderFace07} from '../src/parts.mjs';


const dir=process.argv[2]||'experiments/07';
mkdirSync(dir,{recursive:true});
const save=(file,bytes)=>writeFileSync(dir+'/'+file,bytes);
const raw=process.env.S2D_RAW;
function read(name){
  if(raw)return readFileSync(raw+'/'+name+'.rgba');
  return createRequire(import.meta.url)('pngjs').PNG.sync.read(readFileSync('assets/'+name+'.png')).data;
}
function word(x){const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(type,data=Buffer.alloc(0)){
  const buf=Buffer.concat([Buffer.from(type),data]);return Buffer.concat([word(data.length),buf,word(crc32(buf))]);
}
function png(file,p,w,h){
  const scan=Buffer.alloc((w*4+1)*h);
  for(let y=0;y<h;y++)scan.set(p.subarray(y*w*4,(y+1)*w*4),1+y*(w*4+1));
  save(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(w),word(h),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(scan,{level:1})),chunk('IEND')]));
}
const src=read('turn');
const frames=sheet.views.map((_,i)=>{
  const d=new Uint8ClampedArray(724*724*4);
  for(let y=0;y<724;y++)d.set(src.subarray((3*y+i)*2896,(3*y+i+1)*2896),y*2896);
  return d;
});
const rig=compileRig(sheet),face=new Uint8ClampedArray(724*724*4);
function crop(name){
  const buf=Buffer.alloc(380*380*4);
  for(let y=0;y<380;y++)buf.set(face.subarray((724*(y+275)+310)*4,(724*(y+275)+690)*4),y*1520);
  png(name+'.png',buf,380,380);
}
for(const yaw of [45.5,44.5,46.5]){
  const pose=rig.pose(yaw);
  if(process.argv.includes('--reuse') && [45.5,44.5,46.5].includes(yaw)){
    const data=raw?readFileSync(raw+'/'+yaw+'.rgba'):createRequire(import.meta.url)('pngjs').PNG.sync.read(readFileSync(dir+'/06-'+yaw+'.png')).data;
    for(let y=0;y<380;y++)face.set(data.subarray(y*1520,(y+1)*1520),4*(724*(y+275)+310));
  }else{
    renderFace06(frames,face,pose);
    crop('06-'+yaw);
  }
  renderFace07(frames,face,pose,face.slice());
  crop('07-'+yaw);
}
