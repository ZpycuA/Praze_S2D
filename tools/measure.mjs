// Count separated dark runs in a fixed band around the nose tip.
// This is a local diagnostic, not an image-quality or landmark score.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {compileRig} from '../src/core.mjs';
import {sheet} from '../src/sheet.mjs';
import {renderParts} from '../src/parts.mjs';
const {PNG}=createRequire(import.meta.url)(process.env.PNG_MODULE||'pngjs');
const w=sheet.width;
const source=PNG.sync.read(readFileSync('assets/turn.png'));
const frames=sheet.views.map((_,i)=>{
  const p=new PNG({width:w,height:w});
  PNG.bitblt(source,p,i*w,0,w,w,0,0);
  return new Uint8ClampedArray(p.data);
});
const rig=compileRig(sheet),now=new Uint8ClampedArray(4*w*w),old=now.slice();
function count(p){
  let multiple=0,none=0;
  for(let y=448;y<=463;y++){
    let last=-1,groups=0;
    for(let x=505;x<=660;x++){
      const i=4*(w*y+x);
      if(p[i]<188){
        if(x-last>=5)groups++;
        last=x;
      }
    }
    if(groups>1)multiple++;
    if(!groups)none++;
  }
  return [multiple,none];
}
console.log('yaw,02_multiple,02_empty,03_multiple,03_empty');
for(let yaw=35;yaw<=50;yaw++){
  renderParts(frames,now,rig.pose(yaw),'contour',old,[448,464]);
  console.log([yaw,...count(old),...count(now)].join(','));
}
