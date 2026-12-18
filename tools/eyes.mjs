// Diagnostic, not an anatomical segmentation. RGB criterion is sheet-specific.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
import {renderParts} from '../src/parts.mjs';
import {applyEye} from '../src/eye.mjs';
const raw=process.env.S2D_RAW;
function pixels(file){
  if(raw)return readFileSync(raw+'/'+file+'.rgba');
  const {PNG}=createRequire(import.meta.url)('pngjs');
  return PNG.sync.read(readFileSync('assets/'+file+'.png')).data;
}
const src=pixels('turn'),eye=pixels('eye');
const rig=compileRig(sheet),w=724;
const frames=sheet.views.map((_,i)=>{
 const data=new Uint8ClampedArray(w*w*4);
 for(let j=0;j<w;j++)data.set(src.subarray((j*3+i)*w*4,(j*3+i+1)*w*4),j*w*4);
 return data;
});
function green(p){
 let n=0,xsum=0;
 for(let y=358;y<415;y++)for(let x=510;x<=594;x++){
   const k=(y*w+x)*4;
   if(p[k+1]>p[k]+18 && p[k+1]>p[k+2]+5){
     n++;xsum+=x;
   }
 }
 return [n,n?(xsum/n).toFixed(1):''];
}
const p=new Uint8ClampedArray(w*w*4);
console.log('yaw,oldGreenPixels,oldCenterX,newGreenPixels,newCenterX');
for(let yaw=32;yaw<=46;yaw++){
 const cache=process.env.STRIP_CACHE+'/view-'+yaw;
 const region=p.subarray(4*w*310,4*w*448);
 if(process.env.STRIP_CACHE&&existsSync(cache))region.set(readFileSync(cache));
 else{
   renderParts(frames,p,rig.pose(yaw),'contour',null,[310,448]);
   if(process.env.STRIP_CACHE)writeFileSync(cache,region);
 }
 const old=green(p);
 applyEye(p,eye,yaw);
 console.log([yaw,...old,...green(p)].join(','));
}
