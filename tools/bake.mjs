// Run from the project root. Node 22, pngjs and a C compiler are build-time only.
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sheet} from '../src/sheet.mjs';
import {compileRig} from '../src/core.mjs';
const {PNG}=createRequire(import.meta.url)(process.env.PNG_MODULE||'pngjs');
const {data,width,height}=PNG.sync.read(readFileSync('assets/turn.png'));
const w=sheet.width,n=w/4;
if(width!==3*w||height!==w) throw Error('Unexpected sheet size');
const frames=sheet.views.map((_,i)=>{
  const rgb=Buffer.alloc(w*w*3);
  for(let p=0;p<w*w;p++){
    const q=4*(Math.floor(p/w)*width+i*w+p%w);
    for(let c=0;c<3;c++) rgb[3*p+c]=data[q+c];
  }
  return rgb;
});
const rig=compileRig(sheet);
const dir=mkdtempSync(join(tmpdir(),'s2d-'));
try {
  const bin=join(dir,'match');
  execFileSync('cc',['-O3','tools/match.c','-lm','-o',bin]);
  const maps=[];
  for(let i=0;i<2;i++){
    const seed=new Float32Array(n*n*2);
    for(let y=2;y<w;y+=4){
      const a=rig.line(i*30,y),b=rig.line(i*30+30,y);
      const mid=a.map((v,k)=>(v+b[k])/2);
      for(let x=2;x<w;x+=4){
        const j=mid.findIndex(v=>v>=x);
        const t=(x-mid[j-1])/(mid[j]-mid[j-1]);
        seed[2*((y-2)/4*n+(x-2)/4)]=(1-t)*(b[j-1]-a[j-1])+t*(b[j]-a[j]);
      }
    }
    const result=execFileSync(bin,{input:Buffer.concat([frames[i],frames[i+1],Buffer.from(seed.buffer)])});
    const flow=new Float32Array(result.buffer,result.byteOffset,seed.length);
    const packed=Int16Array.from(flow,v=>Math.round(v*32));
    maps.push(Buffer.from(packed.buffer).toString('base64'));
  }
  writeFileSync('assets/flow.mjs','export const encodedFlow='+JSON.stringify(maps)+';\n');
}finally{rmSync(dir,{recursive:true,force:true})}
