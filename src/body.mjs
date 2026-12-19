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
// Shoulder angle, forearm angle, upper/forearm depth, wrist angle.
// Wrist and forearm use unwrapped angles to avoid flips near vertical.
const relaxed=[8,-4,.04,.11,-5];
const poses={
  lift:[relaxed,[13,-29,.17,.52,9],[19,-74,.38,.66,17],[21,-116,.64,.44,2],[28,-141,.86,.16,-19]],
  wave:[relaxed,[26,34,.18,.45,-12],[47,89,.29,.54,-14],[64,137,.32,.31,10],[76,169,.36,.14,5]],
  guard:[relaxed,[12,-31,.19,.5,4],[17,-77,.36,.68,11],[15,-119,.52,.52,4],[18,-151,.62,.28,-19]],
  step:[relaxed,[9,-23,.21,.48,9],[12,-52,.39,.62,12],[14,-79,.56,.65,8],[18,-103,.66,.57,10]],
  dance:[relaxed,[28,20,.11,.23,-9],[55,51,.2,.24,-14],[82,78,.26,.33,-11],[110,114,.28,.26,-15]]
};
export function armPose(side,raise,turn=0,style='lift',wave=0){
  if(![-1,1].includes(side)||![raise,turn,wave].every(Number.isFinite)||!Object.hasOwn(poses,style))
    throw RangeError('Invalid arm pose');
  const t=side===1&&style==='lift'?0:clamp01(raise);
  const [arm,fore,z1,z2,flex]=key(poses[style],t);
  const shoulder=[side*150,151-15*t*t,12+18*t];
  // Preserve the designed screen arc during turns. Convert camera-space
  // directions back into local coordinates before chaining the bones.
  function direction(degrees,z){
    const r=Math.sqrt(1-z*z),theta=degrees*rad;
    const x=side*r*Math.sin(theta),y=r*Math.cos(theta);
    const yaw=-turn*rad*t*(2-t);
    return [x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)];
  }
  const upper=direction(arm,z1);
  const lower=direction(fore+wave*14,z2);
  const hand=direction(fore+flex+wave*31,z2*.8);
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
// Solve the triangle in the plane defined by the ankle and the knee pole.
// Hip and ankle use camera coordinates so a change of chest yaw cannot
// move a planted boot. Only unreachable targets are shortened.
export function legChain(hip,target,side){
  const delta=target.map((v,i)=>v-hip[i]);
  const d=Math.min(766,Math.max(162,norm(delta)));
  const axis=norm(delta)?unit(delta):[0,1,0];
  const pole=[side*.42,0,1];
  const dot=pole.reduce((sum,x,i)=>sum+x*axis[i],0);
  const normal=addAlong(pole,axis,-dot);
  const bend=norm(normal)<1e-8?[0,1,0]:unit(normal);
  const along=(302**2-464**2+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,302**2-along*along));
  const joint=addAlong(addAlong(hip,axis,along),bend,height);
  return [hip,joint,addAlong(hip,axis,d)];
}
export function bodyRig({raise=0,turn=0,knee=0,other=0,style='lift',lean=0,twist=0,
    shift=0,drop=0,feet=[[0,0],[0,0]],wave=0}={}){
  if(![raise,turn,knee,other,lean,twist,shift,drop,wave].every(Number.isFinite))
    throw RangeError('Invalid body state');
  const yaw=Math.max(-35,Math.min(35,turn+twist));
  const left=armPose(-1,raise,yaw,style,wave),right=armPose(1,other,yaw,style);
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad);
  const co=Math.cos(lean*rad),si=Math.sin(lean*rad);
  const vector=([x,y,z])=>[(x*c+z*s)*co-y*si,(x*c+z*s)*si+y*co,z*c-x*s];
  const rotate=([x,y,z])=>addAlong(vector([x,y-610,z]),[shift,610+drop,0],1);
  const cameraArm=arm=>Object.fromEntries(Object.entries(arm).map(([k,v])=>
    [k,['upper','lower','hand'].includes(k)?vector(v):rotate(v)]));
  const near=cameraArm(left),far=cameraArm(right);
  const legs=[-1,1].map((side,i)=>{
    const [step,lift]=feet[i];
    const k=side<0?clamp01(knee):0;
    return legChain([side*105+shift,610+drop,0],
      [side*105+step,1376-lift-k*94,105*k],side);
  });
  function torso(u,v){
    const x=u-512;
    if(v<610){
      const r=55+84*clamp01((v-48)/100)-26*clamp01((v-300)/110)
        +40*clamp01((v-430)/105);
      const z=Math.max(0,.67*r-.43*x*x/r);
      const point=rotate([x,v,z]);
      point[0]+=x*(1-c)*.44;
      const pelvis=clamp01((v-425)/185);
      return point.map((a,i)=>blend(a,[shift+x,drop+v,z][i],pelvis));
    }
    const side=x<0?-1:1;
    const [hip,joint,ankle]=legs[x<0?0:1];
    const dx=x-side*105;
    const t=clamp01((v-610)/302),f=clamp01((v-912)/464);
    const p=hip.map((a,i)=>blend(blend(a,joint[i],t),ankle[i],f));
    return [p[0]+dx,p[1]+Math.max(0,v-1376),p[2]+Math.max(0,60-.004*dx*dx)];
  }
  const neck=rotate([0,0,32]);
  return {left,right,rotate,torso,legs,
    sleeve:(side,u,v)=>sleeveVertex(side<0?near:far,side,u,v),
    head:(u,v)=>{
      const x=(u-362)*.455,y=-261+v*.455;
      return [neck[0]+x*co-y*si,neck[1]+x*si+y*co,34+.43*curveDepth(u-362,310)];
    }};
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
