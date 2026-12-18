import {contourRow} from './contour.mjs';
import {portraitParts,auditPart} from './coverage.mjs';
import {renderParts} from './parts.mjs';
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
  const pose=rig.pose(yaw);
  renderParts(frames,data.data,pose,'contour',fade.data);
  const missing=portraitParts.filter(part=>auditPart(part,yaw,[0,30,60]).state==='missing');
  $('coverage').textContent=missing.length ? '建议补画 · '+missing.map(p=>p.name).join('、') : '按当前人工标注，无缺图提示';
  const eye=contourRow(yaw,382)?.fraction ?? (yaw<=30?1:0);
  $('eye').value=eye;
  $('detail').textContent=eye===1?'远眼可见':eye===0?'使用侧脸轮廓':'远眼正在被遮挡';

  ctx.putImageData(data,0,0);
  ref.putImageData(fade,0,0);
  if(!$('grid').checked) return;
  ctx.strokeStyle='#008d80';ctx.lineWidth=2;
  for(const edge of [0,1]){
    ctx.beginPath();
    for(let y=350;y<=600;y++){
      const row=contourRow(yaw,y);
      if(row) ctx.lineTo(row.x+edge*row.extent,y);
    }
    ctx.stroke();
  }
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
$('status').textContent='三张 AI 原图的角度为名义值。绿色线之间是允许远侧脸颊露出的区域，合拢处由侧脸接管。进度条表示眼部的估计可见比例。PNG 保存左图，不含辅助线。';
draw();
