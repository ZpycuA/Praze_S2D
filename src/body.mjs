// Units are front-sheet pixels, local origin centred above collar.
// +x right, +y down, +z toward the orthographic camera.
const rad=Math.PI/180;
const addAlong=(p,d,l)=>p.map((v,i)=>v+l*d[i]);
const norm=v=>Math.hypot(...v);
const unit=v=>v.map(a=>a/norm(v));
const blend=(a,b,t)=>a+(b-a)*t;
const clamp01=t=>Math.min(1,Math.max(0,t));
function key(keys,t){
  const k=(keys.length-1)*t,i=Math.min(keys.length-2,Math.floor(k));
  return keys[i].map((v,j)=>blend(v,keys[i+1][j],k-i));
}
export function armPose(side,raise){
  if(![-1,1].includes(side)||!Number.isFinite(raise))throw RangeError('Invalid arm pose');
  const t=side===-1?clamp01(raise):0;
  const shoulder=[side*150,151,12];
  const upper=unit(key([[-.1,1,0],[-.6,.74,.34],[-.65,.44,.65],[-.55,.17,.83],[-.31,-.09,.946]],t));
  const lower=unit(key([[-.05,1,.06],[-.72,.22,.6],[-.45,-.63,.63],[.26,-.86,.44],[.81,-.57,.125]],t));
  if(side===1){upper[0]*=-1;lower[0]*=-1}
  const elbow=addAlong(shoulder,upper,245),wrist=addAlong(elbow,lower,290);
  return {shoulder,elbow,wrist,upper,lower,tip:addAlong(wrist,lower,165)};
}
function curveDepth(dx,radius){
  return Math.sqrt(Math.max(0,radius*radius-dx*dx));
}
// Each sleeve ring has a local frame perpendicular to its bone, with
// a curved front half. Interpolate the two influences near the elbow.
function sleeveVertex(pose,side,u,v){
  const along=v-396;
  const center=side<0?154:870;
  const offset=u-center-side*Math.max(-8,along*.077);
  function onBone(d){
    const axis=unit([d[1],-d[0],0]);
    const front=[-axis[1]*d[2],axis[0]*d[2],axis[1]*d[0]-axis[0]*d[1]];
    const thick=curveDepth(offset,v<250?49:40)*.76;
    return addAlong(addAlong(addAlong(pose.elbow,d,along),axis,offset),front,-thick);
  }
  const a=onBone(pose.upper),b=onBone(pose.lower);
  const factor=clamp01((along+30)/60);
  return a.map((x,i)=>blend(x,b[i],factor));
}
export function bodyRig({raise=0,turn=0,knee=0}={}){
  if(![raise,turn,knee].every(Number.isFinite))throw RangeError('Invalid body state');
  const left=armPose(-1,raise),right=armPose(1,0);
  const angle=Math.max(-18,Math.min(18,turn))*rad;
  const c=Math.cos(angle),s=Math.sin(angle);
  const rotate=([x,y,z])=>[x*c+z*s,y,z*c-x*s];
  const bend=clamp01(knee)*.56;
  function torso(u,v){
    const x=u-512;
    if(v<=610){
      const r=v<86?50:v<350?145:v<480?116:170;
      return rotate([x,v,curveDepth(x,r)*.67]);
    }
    const dx=x-(x<0?-105:105);
    let y=v,z=curveDepth(dx,85)*.76;
    if(x<0){
      const thigh=Math.min(v-610,302),shin=Math.min(Math.max(0,v-912),464);
      y-=thigh*(1-Math.cos(bend))+shin*(1-Math.cos(bend*.53));
      z+=thigh*Math.sin(bend)-shin*Math.sin(bend*.53);
    }
    return rotate([x,y,z]);
  }
  return {left,right,rotate,torso,
    sleeve:(side,u,v)=>rotate(sleeveVertex(side<0?left:right,side,u,v)),
    head:(u,v)=>[(u-362)*.455+32*s,-261+v*.455,34+.43*curveDepth(u-362,310)]};
}

// Flood only exterior white. This keeps highlights, sclera and scarf intact.
export function matte(rgba,w,h){
  if(rgba.length!==4*w*h)throw RangeError('Unexpected texture dimensions');
  const out=new Uint8ClampedArray(rgba),queue=new Int32Array(w*h);
  let i=0,n=0;
  function visit(p){
    const k=4*p;
    if(out[k+3] && Math.min(out[k],out[k+1],out[k+2])>237){
      out[k+3]=0;queue[n++]=p;
    }
  }
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
  while(i<n){
    const p=queue[i++];
    if(p%w)visit(p-1);
    if(p%w!==w-1)visit(p+1);
    if(p>=w)visit(p-w);
    if(p+w<w*h)visit(p+w);
  }
  return {data:out,width:w,height:h};
}
