import {PNG} from 'pngjs';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {stage} from '../src/raster.mjs';
import {matte} from '../src/body.mjs';
import {choreography,actions} from '../src/motion.mjs';
const dir='experiments/06/';
function read(path){
 const {width,height,data}=PNG.sync.read(readFileSync(path));
 return matte(data,width,height);
}
const raw=process.env.S2D_RAW;
const suit=raw?matte(readFileSync(raw+'/suit.rgba'),1024,1536):read('assets/suit.png');
const head=raw?matte(readFileSync(raw+'/head.rgba'),724,724):read(dir+'head.png');
const view=stage(320,480);
if(!process.argv.includes("--clip-only"))for(const action of actions){
  for(const phase of [.5,.25,.75,.125]){
    const state=choreography(action,phase);
    view.render(suit,head,state);
    writeFileSync(dir+action+'-'+phase+'.png',PNG.sync.write(view,{filterType:0,deflateLevel:1}));
  }
}
if(process.argv.includes('--clip')||process.argv.includes('--clip-only')){
  const {animationWriter}=await import('../src/animation.mjs');
  const {decode}=await import('./readback.mjs');
  const {crc32}=await import('node:zlib');
  const writer=animationWriter(320,480,32,8);
  const checks=[];
  for(let i=0;i<32;i++){
    const cache=process.env.FRAME_CACHE;
    const file=cache+'/'+i+'.rgba';
    if(cache&&existsSync(file)&&readFileSync(file).length===view.data.length)view.data.set(readFileSync(file));
    else{
      view.render(suit,head,choreography('dance',i/32));
      if(cache)writeFileSync(file,view.data);
    }
    checks.push(crc32(view.data));
    await writer.append(view.data);
  }
  const png=Buffer.from(await writer.finish().arrayBuffer());
  console.log(decode(png,(i,rgba)=>{
    if(crc32(rgba)!==checks[i])throw Error('Frame '+i);
  }));
  writeFileSync(dir+'dance.png',png);
}
