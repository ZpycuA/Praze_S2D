import {exportGesture} from './animation.mjs';
import {sheet} from './sheet.mjs';
import {compileRig} from './core.mjs';
import {renderFace06,renderFace} from './parts.mjs';
import {choreography} from './motion.mjs';
import {matte} from './body.mjs';
import {stage,resolve2x} from './raster.mjs';
{
const el=id=>document.getElementById(id);
const val=id=>Number(el(id).value);
const status=el('state');
const scratch=document.createElement('canvas');
const work=scratch.getContext('2d',{willReadFrequently:true});
async function readAtlas(path,w,h,panels=1){
  const img=new Image();img.src=path;
  await img.decode();
  if(img.naturalWidth!==panels*w||img.naturalHeight!==h)throw Error('素材尺寸与标注不符');
  scratch.width=w;scratch.height=h;
  return Array.from({length:panels},(_,i)=>{
    work.drawImage(img,-w*i,0);
    return work.getImageData(0,0,w,h).data;
  });
}
const ctx=el('body').getContext('2d'),view=stage(),pixels=ctx.createImageData(640,960);
const rig=compileRig(sheet);
let action="lift";
let suit,frames,head,prevAngle=-1,prevUse,job=0;
const before=new ImageData(724,724),after=new ImageData(724,724);
function updateHead(){
  const angle=val('yaw'),use=el('use').checked;
  if(angle!==prevAngle){
    renderFace(frames,before.data,rig.pose(angle));
    if(angle>40&&angle<50)renderFace06(frames,after.data,rig.pose(angle));
    else after.data.set(before.data);
    scratch.width=724;scratch.height=724;
    for(const [id,frame] of [['before',before],['after',after]]){
      work.putImageData(frame,0,0);
      el(id).getContext('2d').drawImage(scratch,218,259,480,396,0,0,360,297);
    }
  }
  if(angle!==prevAngle||use!==prevUse)head=matte((use?after:before).data,724,724);
  prevAngle=angle;prevUse=use;
  status.textContent=angle>40&&angle<50?'留意发尾、脸颊边缘和鼻梁，尤其是 42.5° 和 47°。':'这个角度两版共用相同画面。';
}
function controls(){
  return {action,turn:val('turn'),knee:val('leg')/100};
}
function draw(){
  updateHead();
  for(const name of ['arm','turn','leg','yaw'])el(name+'Val').textContent=val(name)+(['yaw','turn'].includes(name)?'°':'%');
  const phase=val('phase')/1000;
  el('phaseVal').textContent=(phase*4).toFixed(2)+' / 4.00 s';
  const pose=view.render(suit,head,currentPose());
  pixels.data.set(view.data);
  if(el('depth').checked){
    for(let p=0;p<view.ids.length;p++)if(view.ids[p]){
      const luminance=48+view.depth[p]*.41;
      pixels.data[p*4]=pixels.data[p*4+1]=pixels.data[p*4+2]=luminance;
    }
  }
  ctx.putImageData(pixels,0,0);
  if(!el('bones').checked)return;
  ctx.strokeStyle='#ffb047';ctx.lineWidth=3;ctx.fillStyle='white';
  function chain(list){
    const points=list.map(view.project);
    ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.stroke();
    for(const [x,y] of points){ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.stroke()}
  }
  for(const a of [pose.left,pose.right])chain([a.shoulder,a.elbow,a.wrist,a.tip].map(pose.rotate));
  for(const leg of pose.legs)chain(leg);
  chain([pose.legs[0][0],pose.legs[1][0]]);
  chain([pose.left.shoulder,pose.right.shoulder].map(pose.rotate));
  chain([[0,610,0],[0,151,12],[0,0,32]].map(pose.rotate));
}
function currentPose(){
  return {...controls(),...choreography(action,val('phase')/1000)};
}
function select(name){
  action=name;
  el('manual').hidden=name!=='lift';
  for(const b of document.querySelectorAll('[data-action]'))
    b.setAttribute('aria-pressed',String(b.dataset.action===action));
}
function setPhase(n){
  el('phase').value=n;
  el('arm').value=Math.round(100*choreography(action,val('phase')/1000).raise);
}
function setArm(n){
  select('lift');
  setPhase(500*Math.acos(1-n/50)/Math.PI);
}
function stop(){
  cancelAnimationFrame(job);job=0;el('play').textContent='播放动作';
}
function bind(){
  el('play').onclick=()=>{
    if(job)return stop();
    const base=performance.now()-val('phase')*4;
    function tick(now){
      setPhase(((now-base)%4000)/4);
      draw();job=requestAnimationFrame(tick);
    }
    el('play').textContent='暂停';job=requestAnimationFrame(tick);
  };
  for(const input of document.querySelectorAll('input')){
    input.oninput=()=>{
      if(input.id==='arm'){stop();setArm(val('arm'))}
      if(input.id==='phase'){stop();setPhase(val('phase'))}
      draw();
    };
  }
  for(const b of document.querySelectorAll('[data-action]')){
    b.onclick=()=>{stop();select(b.dataset.action);setPhase(['step','dance'].includes(action)?250:500);draw()};
  }
  for(const b of document.querySelectorAll('[data-arm],[data-yaw]')){
    b.onclick=()=>{stop();if(b.dataset.arm!==undefined)setArm(+b.dataset.arm);else el('yaw').value=b.dataset.yaw;draw()};
  }
  el('reset').onclick=()=>{
    select("lift");
    stop();
    for(const input of document.querySelectorAll('input')){
      input.value=input.defaultValue;input.checked=input.defaultChecked;
    }
    draw();
  };
  el('clip').onclick=async()=>{
    stop();
    const button=el('clip'),label=button.textContent;
    const yaw=val('yaw'),clipName=action;
    button.disabled=true;
    try{
      const clip=await exportGesture(suit,head,controls(),async(i,n)=>{
        button.textContent='渲染 '+i+' / '+n;
        await new Promise(done=>setTimeout(done,0));
      });
      const a=document.createElement('a');
      a.href=URL.createObjectURL(clip);
      a.download='praze-'+clipName+'-'+yaw+'.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch(error){
      status.textContent='动画导出失败，请检查浏览器对 CompressionStream 的支持。';
      console.error(error);
    }finally{
      button.textContent=label;button.disabled=false;
    }
  };
  el('save').onclick=()=>{
    stop();
    const high=stage(1280,1920);
    high.render(suit,head,currentPose());resolve2x(high,pixels.data);
    scratch.width=640;scratch.height=960;work.putImageData(pixels,0,0);
    const a=document.createElement('a');a.download='praze-'+val('yaw')+'-'+val('arm')+'.png';
    a.href=scratch.toDataURL();a.click();
  };
}
try{
  frames=await readAtlas('./assets/turn.png',724,724,3);

  suit=matte((await readAtlas('./assets/suit.png',1024,1536))[0],1024,1536);
  draw();bind();
}catch(e){status.textContent='实验加载失败 · '+e.message;throw e}
}
