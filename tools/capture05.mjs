// Run from project root with Node 22. pngjs is needed only to decode source images.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {deflateSync,crc32} from 'node:zlib';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
import {renderFace} from '../src/parts.mjs';
import {matte} from '../src/body.mjs';
import {stage} from '../src/raster.mjs';
const dir=process.argv[2]||'experiments/05';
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
const suit=matte(read('suit'),1024,1536),src=read('turn');
const frames=sheet.views.map((_,i)=>{
  const d=new Uint8ClampedArray(724*724*4);
  for(let y=0;y<724;y++)d.set(src.subarray((3*y+i)*2896,(3*y+i+1)*2896),y*2896);
  return d;
});
const rig=compileRig(sheet),face=new Uint8ClampedArray(724*724*4);
for(const yaw of [47,42.5,45,49,40]){
  renderFace(frames,face,rig.pose(yaw));
  if(yaw===40)png("head.png",face,724,724);
  const buf=Buffer.alloc(380*380*4);
  for(let y=0;y<380;y++)buf.set(face.subarray((724*(y+275)+310)*4,(724*(y+275)+690)*4),y*1520);
  png(yaw+'.png',buf,380,380);
}
const head=matte(face,724,724);
const view=stage(480,720);
for(const turn of [0,35,-35])for(const raise of [0,.25,.5,.65,.8,1]){
  view.render(suit,head,{turn,raise});
  png('p'+turn+'_'+raise+'.png',view.data,480,365);
}
