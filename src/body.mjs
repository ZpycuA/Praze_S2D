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
  const f=k-i;
  return keys[i].map((a,j)=>{
    const b=keys[i+1][j];
    const da=(b-keys[Math.max(0,i-1)][j])/2;
    const db=(keys[Math.min(keys.length-1,i+2)][j]-a)/2;
    return blend(a,b,f*f*(3-2*f))+f*(1-f)*((1-f)*da-f*db);
  });
}
export function armPose(side,raise,turn=0){
  if(![-1,1].includes(side)||![raise,turn].every(Number.isFinite))throw RangeError('Invalid arm pose');
  const t=side===-1?clamp01(raise):0;
  const shoulder=[side*150,151-17*t*t,12+20*t];
  const upper=unit(key([[-.14,1,.03],[-.23,.96,.2],[-.32,.8,.52],[-.33,.54,.78],[-.26,.25,.94]],t));
  const lower=unit(key([[.04,.99,.14],[-.36,.65,.61],[-.56,-.34,.72],[.13,-.91,.39],[.71,-.71,.03]],t));
  if(side===1){upper[0]*=-1;lower[0]*=-1}
  const flex=key([[5],[10],[13],[6],[15]],t)[0]*rad*side;
  const hand=[lower[0]*Math.cos(flex)-lower[1]*Math.sin(flex),
    lower[0]*Math.sin(flex)+lower[1]*Math.cos(flex),lower[2]];
  // Stage the gesture toward the camera. Limit yaw on the forearm
  // during the crossing, where a full body turn makes it point end-on.
  const aim=-Math.max(0,turn)*rad*.86*Math.sin(Math.PI*t)**2;
  for(const d of [lower,hand]){
    const [x,,z]=d;
    d[0]=x*Math.cos(aim)+z*Math.sin(aim);
    d[2]=z*Math.cos(aim)-x*Math.sin(aim);
  }
  const elbow=addAlong(shoulder,upper,245),wrist=addAlong(elbow,lower,290);
  return {shoulder,elbow,wrist,upper,lower,hand,tip:addAlong(wrist,hand,165)};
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
  function onBone(d,origin=pose.elbow,length=along){
    const axis=unit([d[1],-d[0],0]);
    const front=[-axis[1]*d[2],axis[0]*d[2],axis[1]*d[0]-axis[0]*d[1]];
    const thick=curveDepth(offset,v<250?49:40)*.76;
    return addAlong(addAlong(addAlong(origin,d,length),axis,offset),front,-thick);
  }
  if(along>272){
    const hand=onBone(pose.hand,pose.wrist,along-290);
    const wrist=clamp01((along-272)/36);
    return onBone(pose.lower).map((v,i)=>blend(v,hand[i],wrist));
  }
  const a=onBone(pose.upper),b=onBone(pose.lower);
  const factor=clamp01((along+30)/60);
  return a.map((x,i)=>blend(x,b[i],factor));
}
export function bodyRig({raise=0,turn=0,knee=0}={}){
  if(![raise,turn,knee].every(Number.isFinite))throw RangeError('Invalid body state');
  const yaw=Math.max(-35,Math.min(35,turn));
  const left=armPose(-1,raise,yaw),right=armPose(1,0);
  const angle=yaw*rad;
  const c=Math.cos(angle),s=Math.sin(angle);
  const rotate=([x,y,z])=>[x*c+z*s,y,z*c-x*s];
  const bend=clamp01(knee)*.56;
  function torso(u,v){
    const x=u-512;
    if(v<=610){
      // Continuous depth and bounded lateral slope keep the lapels
      // from folding back over the neck at large angles.
      const r=55+84*clamp01((v-48)/100)-26*clamp01((v-300)/110)
        +40*clamp01((v-430)/105);
      const z=Math.max(0,.67*r-.43*x*x/r);
      const point=rotate([x,v,z]);
      point[0]+=x*(1-c)*.44;
      return point;
    }
    const dx=x-(x<0?-105:105);
    let y=v,z=Math.max(0,60-.004*dx*dx);
    if(x<0){
      const thigh=Math.min(v-610,302),shin=Math.min(Math.max(0,v-912),464);
      y-=thigh*(1-Math.cos(bend))+shin*(1-Math.cos(bend*.53));
      z+=thigh*Math.sin(bend)-shin*Math.sin(bend*.53);
    }
    return rotate([x,y,z]);
  }
  const cameraArm=arm=>Object.fromEntries(Object.entries(arm).map(([k,v])=>[k,rotate(v)]));
  const near=cameraArm(left),far=cameraArm(right);
  return {left,right,rotate,torso,
    sleeve:(side,u,v)=>sleeveVertex(side<0?near:far,side,u,v),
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
