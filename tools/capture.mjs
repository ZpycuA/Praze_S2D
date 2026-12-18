// Run from project root with Node 22. pngjs is needed only to decode source images.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {deflateSync,crc32} from 'node:zlib';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
import {renderParts} from '../src/parts.mjs';
import {applyEye} from '../src/eye.mjs';
import {matte} from '../src/body.mjs';
import {stage,resolve2x} from '../src/raster.mjs';
import {exportGesture} from '../src/animation.mjs';
const dir=process.argv[2]||'experiments/04';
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
const detail=read('eye'),suit=matte(read('suit'),1024,1536),src=read('turn');
const frames=sheet.views.map((_,i)=>{
  const d=new Uint8ClampedArray(724*724*4);
  for(let y=0;y<724;y++)d.set(src.subarray((3*y+i)*2896,(3*y+i+1)*2896),y*2896);
  return d;
});
const rig=compileRig(sheet),face=new Uint8ClampedArray(724*724*4);
const selected=[34,35,36,37,38,39,40,41,42,43];
const strip=new Uint8ClampedArray(selected.length*140*112*2*4);
for(const [index,yaw] of selected.entries()){
  const region=face.subarray(310*2896,448*2896);
  if(process.env.STRIP_CACHE)region.set(readFileSync(process.env.STRIP_CACHE+'/view-'+yaw));
  else renderParts(frames,face,rig.pose(yaw),'contour',null,[310,448]);
  for(let row=0;row<2;row++){
    if(row)applyEye(face,detail,yaw);
    for(let y=0;y<112;y++){
      const k=((y+332)*724+470)*4;
      strip.set(face.subarray(k,k+560),((row*112+y)*selected.length+index)*560);
    }
  }
}
png('sweep.png',strip,selected.length*140,224);
if(raw)face.set(read('face'));else renderParts(frames,face,rig.pose(40),'contour');
applyEye(face,detail,40);
png('eye40.png',face,724,724);
const head=matte(face,724,724);
const still=stage(1280,1920);
for(const raise of [0,.5,1]){
  still.render(suit,head,{raise});
  const pixels=new Uint8ClampedArray(640*960*4);
  resolve2x(still,pixels);png('body'+raise+'.png',pixels,640,960);
  const count=still.ids.reduce((n,id)=>n+(id===2),0);
  console.log('pose',raise,'visible head pixels',count);
}
const animation=await exportGesture(suit,head,{},i=>{if(i%8===0)console.log('frame',i)});
save('gesture.png',new Uint8Array(await animation.arrayBuffer()));
