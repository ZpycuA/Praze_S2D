import {renderParts,visibility} from './parts.mjs';
import {compileRig} from './core.mjs';
import {sheet} from './sheet.mjs';
const rig=compileRig(sheet);
const $=id=>document.getElementById(id);
const {width:w,height:h}=sheet;
const img=new Image();
img.src='./assets/turn.png';
try {
  await img.decode();
  if(img.width!==w*3 || img.height!==h) throw Error('素材尺寸不符');
} catch(e) {
  $('status').textContent='无法载入 assets/turn.png，请检查路径及图片尺寸。';
  throw e;
}
const ctx=$('aligned').getContext('2d',{willReadFrequently:true});
const ref=$('baseline').getContext('2d');
const frames=sheet.views.map((_,i)=>{
  ctx.drawImage(img,-w*i,0);
  return ctx.getImageData(0,0,w,h).data;
});
const data=ctx.createImageData(w,h), fade=ctx.createImageData(w,h);
const slider=$('angle');
function draw(){
  const yaw=+slider.value;
  $('value').textContent=yaw+'°';
  renderParts(frames,data.data,rig.pose(yaw));
  const eye=visibility(yaw).farEye;
  $('eye').value=eye;
  $('detail').textContent=eye===1?'远眼可见':eye===0?'使用侧脸轮廓':'远眼正在被遮挡';
  rig.render(frames,fade.data,yaw);
  ctx.putImageData(data,0,0);
  ref.putImageData(fade,0,0);
  if(!$('grid').checked) return;
  const rows=sheet.rows.map(y=>Math.min(y,h-1));
  const lines=rows.map(y=>rig.line(yaw,y));
  ref.strokeStyle='#00ceb7aa'; ref.lineWidth=1.7; ref.beginPath();
  rows.forEach(y=>{ref.moveTo(0,y);ref.lineTo(w,y)});
  lines[0].forEach((_,j)=>lines.forEach((xs,i)=>{
    if(i) ref.lineTo(xs[j],rows[i]); else ref.moveTo(xs[j],rows[i]);
  }));
  ref.stroke();
}
let job=0;
function stop(){cancelAnimationFrame(job); job=0; $('play').textContent='往返播放'}
$('play').onclick=()=>{
  if(job) return stop();
  const start=performance.now()-Number(slider.value)*1000/30;
  function tick(now){
    slider.value=60-Math.abs(60-((now-start)*.03%120));
    draw(); job=requestAnimationFrame(tick);
  }
  $('play').textContent='暂停'; job=requestAnimationFrame(tick);
};
slider.oninput=()=>{stop();draw()};
$('grid').onchange=draw;

document.querySelectorAll('[data-yaw]').forEach(b=>b.onclick=()=>{
  stop();slider.value=b.dataset.yaw;draw();
});
$('save').onclick=()=>{
  stop();
  const link=document.createElement('a');
  ctx.putImageData(data,0,0);
  link.href=ctx.canvas.toDataURL();link.download='yaw-'+slider.value+'.png';link.click();
  draw();
};
$('status').textContent='0°、30°、60° 是 AI 原图的名义角度。拖到 15° 看发夹，40° 看遮挡切换，45° 看鼻唇。远眼条显示手动设定的可见权重。保存左侧图像。';
draw();
