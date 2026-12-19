import {PNG} from 'pngjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {stage} from '../src/raster.mjs';
import {matte} from '../src/body.mjs';
import {choreography} from '../src/motion.mjs';

const dir='experiments/07/';
function texture(name,path,w,h){
 const raw=process.env.S2D_RAW;
 return matte(raw?readFileSync(raw+'/'+name+'.rgba'):PNG.sync.read(readFileSync(path)).data,w,h);
}
const suit=texture('suit','assets/suit.png',1024,1536);
const head=texture('head','experiments/06/head.png',724,724);
const view=stage(384,576);
const samples=[['squat',.5,{turn:35}],['squat',.5,{turn:-35}],['squat',0,{turn:35}],['step',.25,{turn:35}],['squat',.5],['step',.25],['lift',.5],['wave',.5],['guard',.5],['dance',.25],['lift',0],['lift',.25],['step',.75],['squat',.25],['lift',0,{knee:1}],['step',.25,{turn:-35}]];
for(const [name,t,extra] of samples){
 const state={...choreography(name,t),...extra};
 view.render(suit,head,state);
 const suffix=extra?.knee?'knee':extra?.turn?'_turn'+extra.turn:'';
 writeFileSync(dir+name+t+suffix+'.png',PNG.sync.write(view,{filterType:0,deflateLevel:1}));
}
if(process.argv.includes('--clip')){
  const {animationWriter}=await import('../src/animation.mjs');
  const {decode}=await import('./readback.mjs');
  const {crc32}=await import('node:zlib');
  const writer=animationWriter(view.width,view.height,64,16);
  const checks=[],frames=[];
  // This preset is symmetric in time. Reuse the identical return poses.
  for(let i=0;i<64;i++){
    const k=Math.min(i,64-i);
    if(!frames[k]){
      view.render(suit,head,{...choreography('squat',k/64),turn:35});
      frames[k]=view.data.slice();
    }
    checks.push(crc32(frames[k]));
    await writer.append(frames[k]);
  }
  const png=Buffer.from(await writer.finish().arrayBuffer());
  const result=decode(png,(i,pixels)=>{
    if(crc32(pixels)!==checks[i])throw Error('Frame mismatch '+i);
  });
  writeFileSync(dir+'squat.png',png);
  console.log(result);
}
