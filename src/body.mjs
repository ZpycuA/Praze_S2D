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
// Rest lengths calibrated against the belt, crotch and knee on this sheet.
// Texture coordinates stay in source pixels, not bone units.
export const armLengths=[236,216,124];
const relaxed=[10,-5,.04,.16,-4];
const poses={
  lift:[relaxed,[13,-30,.16,.57,7],[16,-79,.35,.74,11],[18,-124,.68,.47,0],[23,-144,.94,.2,-17]],
  wave:[relaxed,[16,14,.13,.54,-8],[29,64,.25,.81,-8],[39,137,.42,.41,12],[52,169,.48,.15,7]],
  guard:[relaxed,[11,-27,.24,.51,5],[13,-73,.47,.68,15],[14,-116,.69,.46,5],[16,-147,.8,.32,-9]],
  squat:[relaxed,[12,-26,.21,.49,4],[17,-69,.43,.72,9],[19,-112,.64,.68,4],[21,-148,.80,.48,-9]],
  step:[[14,-2,-.34,.14,1],[11,-4,-.17,.19,0],relaxed,[9,-15,.26,.4,5],[9,-33,.48,.58,8]],
  dance:[[12,-26,.18,.46,6],[15,-42,.32,.55,10],[20,-61,.49,.62,12],[33,-94,.61,.58,8],[52,-119,.71,.39,-4]]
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
  const lower=direction(fore+wave*9,z2);
  const hand=direction(fore+flex+wave*24,z2*.8);
  const elbow=addAlong(shoulder,upper,armLengths[0]),wrist=addAlong(elbow,lower,armLengths[1]);
  return {shoulder,elbow,wrist,upper,lower,hand,tip:addAlong(wrist,hand,armLengths[2])};
}
function curveDepth(dx,radius){
  return Math.sqrt(Math.max(0,radius*radius-dx*dx));
}
// Each sleeve ring has a local frame perpendicular to its bone, with
// a curved front half. Interpolate the two influences near the elbow.
function sleeveVertex(pose,side,u,v){
  const along=v-396;
  const center=side<0?154:870;
  const offset=(u-center-side*Math.max(-8,along*.077))*(1-.14*clamp01((along-200)/100));
  function onBone(d,origin=pose.elbow,length=along*(along<0?armLengths[0]/245:armLengths[1]/290)){
    const axis=unit([d[1],-d[0],0]);
    const front=[-axis[1]*d[2],axis[0]*d[2],axis[1]*d[0]-axis[0]*d[1]];
    const thick=curveDepth(offset,v<250?49:40)*.76;
    return addAlong(addAlong(addAlong(origin,d,length),axis,offset),front,-thick);
  }
  if(along>272){
    const hand=onBone(pose.hand,pose.wrist,(along-290)*armLengths[2]/165);
    const wrist=clamp01((along-272)/36);
    return onBone(pose.lower).map((v,i)=>blend(v,hand[i],wrist));
  }
  const a=onBone(pose.upper),b=onBone(pose.lower);
  // Rotate the elbow cross-section instead of linearly shrinking it
  // between opposing sleeve directions.
  const f=clamp01((along+45)/90);
  if(f===0)return a;
  if(f===1)return b;
  const dir=unit(pose.upper.map((x,i)=>blend(x,pose.lower[i],f)));
  const centerline=onBone(dir);
  return a.map((x,i)=>blend(blend(x,b[i],f),centerline[i],4*f*(1-f)));
}
// Solve the triangle in the plane defined by the ankle and the knee pole.
// Hip and ankle use camera coordinates so a change of chest yaw cannot
// move a planted boot. Only unreachable targets are shortened.
export function legChain(hip,target,side){
  const delta=target.map((v,i)=>v-hip[i]);
  const thigh=360,shin=406;
  const d=Math.min(thigh+shin,Math.max(shin-thigh,norm(delta)));
  const axis=norm(delta)?unit(delta):[0,1,0];
  const pole=[side*.33,0,1];
  const dot=pole.reduce((sum,x,i)=>sum+x*axis[i],0);
  const normal=addAlong(pole,axis,-dot);
  const bend=norm(normal)<1e-8?[0,1,0]:unit(normal);
  const along=(thigh**2-shin**2+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,thigh**2-along*along));
  const joint=addAlong(addAlong(hip,axis,along),bend,height);
  return [hip,joint,addAlong(hip,axis,d)];
}
// Minimum distance between the two finite axes of a glove and thigh.
// The endpoint clamps also handle parallel segments.
export function axisGap(a,b,c,d){
  const sub=(p,q)=>p.map((v,i)=>v-q[i]);
  const dot=(p,q)=>p.reduce((s,v,i)=>s+v*q[i],0);
  const u=sub(b,a),v=sub(d,c),r=sub(a,c);
  const A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,r),E=dot(v,r);
  const det=A*C-B*B;
  let s=det>1e-8?clamp01((B*E-C*D)/det):0;
  const t=C?clamp01((E+B*s)/C):0;
  s=A?clamp01((B*t-D)/A):0;
  return norm(addAlong(addAlong(r,u,s),v,-t));
}
export function handClearance(arm,legs){
  let gap=Infinity;
  for(const [hip,knee,ankle] of legs){
    gap=Math.min(gap,axisGap(arm.wrist,arm.tip,hip,knee)-102,
      axisGap(arm.wrist,arm.tip,knee,ankle)-88);
  }
  return gap;
}

// Minimal rotation from one unit direction to another. The bent arm's
// pole follows the original pose even when a wrist target crosses vertical.
function transport(vector,a,b){
  const dot=(p,q)=>p.reduce((sum,x,i)=>sum+x*q[i],0);
  const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
  const k=cross(a,b),v=cross(k,vector),cos=dot(a,b);
  if(cos<-.999999){
    const axis=unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));
    return axis.map((x,i)=>2*x*dot(axis,vector)-vector[i]);
  }
  return addAlong(addAlong(vector,v,1),cross(k,v),1/(1+cos));
}

export function steerWrist(arm,delta){
  if(!Array.isArray(delta)||delta.length!==3||!delta.every(Number.isFinite))
    throw RangeError('Invalid wrist offset');
  if(!norm(delta))return;
  const [upper,lower,hand]=armLengths;
  const rest=arm.wrist.map((v,i)=>v-arm.shoulder[i]);
  const target=addAlong(rest,delta,1);
  const a=unit(rest),b=norm(target)<1e-6?a:unit(target);
  const d=Math.min(upper+lower,Math.max(132,norm(target)));
  const along=(upper**2-lower**2+d*d)/(2*d);
  const dot=a.reduce((sum,x,i)=>sum+x*arm.upper[i],0);
  let pole=addAlong(arm.upper,a,-dot);
  if(norm(pole)<1e-6){
    const k=Math.abs(a[1])<.9?1:2;
    pole=addAlong([0,1,2].map(i=>Number(i===k)),a,-a[k]);
  }
  const offset=transport(unit(pole),a,b);
  arm.elbow=addAlong(addAlong(arm.shoulder,b,along),offset,Math.sqrt(Math.max(0,upper**2-along**2)));
  arm.wrist=addAlong(arm.shoulder,b,d);
  arm.upper=unit(arm.elbow.map((v,i)=>v-arm.shoulder[i]));
  const fore=unit(arm.wrist.map((v,i)=>v-arm.elbow[i]));
  arm.hand=unit(transport(arm.hand,arm.lower,fore));
  arm.lower=fore;
  arm.tip=addAlong(arm.wrist,arm.hand,hand);
}

// Keep the two gloves on opposite sides of a plane attached to the
// chest. Rotate around the shoulder, never translate a wrist in isolation.
function separateGloves(arm,side){
  const [sx,,sz]=arm.shoulder;
  let swing=0;
  for(const point of [arm.wrist,arm.tip]){
    const x=side*(point[0]-sx),z=point[2]-sz;
    if(side*point[0]>=39||z<=0)continue;
    const target=Math.asin((39-side*sx)/Math.hypot(x,z));
    swing=Math.max(swing,target-Math.atan2(x,z));
  }
  if(!swing)return;
  const c=Math.cos(swing),s=side*Math.sin(swing);
  for(const d of [arm.upper,arm.lower,arm.hand]){
    const [x,,z]=d;
    d[0]=x*c+z*s;
    d[2]=z*c-x*s;
  }
  arm.elbow=addAlong(arm.shoulder,arm.upper,armLengths[0]);
  arm.wrist=addAlong(arm.elbow,arm.lower,armLengths[1]);
  arm.tip=addAlong(arm.wrist,arm.hand,armLengths[2]);
}


// Swing the complete chain about the shoulder. Preserve bone lengths
// and the elbow bend. Solve in camera space then return to local space.
function avoidLeg(arm,side,legs,rotate,unvector){
  const s=rotate(arm.shoulder);
  const elbow=rotate(arm.elbow),wrist=rotate(arm.wrist),tip=rotate(arm.tip);
  function swing(p,angle){
    const c=Math.cos(angle),k=side*Math.sin(angle);
    const x=p[0]-s[0],y=p[1]-s[1];
    return [s[0]+x*c+y*k,s[1]+y*c-x*k,p[2]];
  }
  const clearance=a=>handClearance({wrist:swing(wrist,a),tip:swing(tip,a)},legs);
  if(clearance(0)>=4)return;
  let lo=0,hi=0;
  while(hi<1.2&&clearance(hi)<4)hi+=.08;
  for(let i=0;i<10;i++){
    const m=(lo+hi)/2;
    if(clearance(m)<4)lo=m;else hi=m;
  }
  const local=p=>addAlong(arm.shoulder,unvector(p.map((v,i)=>v-s[i])),1);
  [arm.elbow,arm.wrist,arm.tip]=[elbow,wrist,tip].map(p=>local(swing(p,hi)));
  const dir=(p,q)=>unit(q.map((v,i)=>v-p[i]));
  arm.upper=dir(arm.shoulder,arm.elbow);
  arm.lower=dir(arm.elbow,arm.wrist);
  arm.hand=dir(arm.wrist,arm.tip);
}

// Build a curved front surface in each bone's transverse plane. The
// knee uses an interpolated tangent and a bend-dependent roundness term.
function legSurface(chain,dx,v){
  const [hip,joint,ankle]=chain;
  const dirs=[unit(joint.map((a,i)=>a-hip[i])),unit(ankle.map((a,i)=>a-joint[i]))];
  const t=clamp01((v-610)/302),f=clamp01((v-912)/464);
  const p=hip.map((a,i)=>blend(blend(a,joint[i],t),ankle[i],f));
  const w=clamp01((v-848)/128);
  const attach=clamp01((v-610)/90)*clamp01((1376-v)/90);
  const d=unit(dirs[0].map((a,i)=>blend(i===1?1:0,blend(a,dirs[1][i],w),attach)));
  const axis=unit([d[1],-d[0],0]);
  const front=[-d[2]*axis[1],d[2]*axis[0],d[0]*axis[1]-d[1]*axis[0]];
  const bend=clamp01(1-dirs[0].reduce((s,x,i)=>s+x*dirs[1][i],0));
  const cap=4*w*(1-w)*bend;
  const radius=55+18*(1-t)+7*cap;
  const depth=curveDepth(dx,radius)*(.86+.15*cap);
  const ring=addAlong(addAlong(p,axis,dx*(1+.08*cap)),front,-depth);
  ring[1]+=Math.max(0,v-1376);
  return ring;
}
export function bodyRig({wrists=null,squat=0,raise=0,turn=0,knee=0,other=0,style='lift',lean=0,twist=0,
    shift=0,drop=0,feet=[[0,0],[0,0]],wave=0}={}){
  if(![squat,raise,turn,knee,other,lean,twist,shift,drop,wave].every(Number.isFinite))
    throw RangeError('Invalid body state');
  // Lower the pelvis before solving the legs, and counterbalance
  // the backward movement of the hips with forward chest pitch.
  const lift=clamp01(knee);
  drop=Math.min(198,drop+168*clamp01(squat)+23*lift);
  shift+=lift*(53-shift);
  const pitch=drop*.0025,back=drop*.78;
  // The base turn rotates the pelvis AND planted feet. Gesture twist
  // stays above the hips, so it cannot drag a planted boot.
  const base=Math.max(-35,Math.min(35,turn))*rad;
  const cs=Math.cos(base),sn=Math.sin(base);
  const orbit=([x,y,z])=>[x*cs+z*sn,y,z*cs-x*sn];
  const root=orbit([shift,610+drop,-back]);
  const yaw=Math.max(-35,Math.min(35,turn+twist));
  const left=armPose(-1,raise,yaw,style,wave),right=armPose(1,other,yaw,style);
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad);
  const co=Math.cos(lean*rad),si=Math.sin(lean*rad);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  const vector=([x,y,z])=>{
    const u=x*c+z*s,v=z*c-x*s,h=y*cp+v*sp;
    return [u*co-h*si,u*si+h*co,v*cp-y*sp];
  };
  const unvector=([x,y,z])=>{
    const u=x*co+y*si,h=y*co-x*si,v=h*sp+z*cp;
    return [u*c-v*s,h*cp-z*sp,u*s+v*c];
  };
  const rotate=([x,y,z])=>addAlong(vector([x,y-610,z]),root,1);
  const cameraArm=arm=>Object.fromEntries(Object.entries(arm).map(([k,v])=>
    [k,['upper','lower','hand'].includes(k)?vector(v):rotate(v)]));

  const legs=[-1,1].map((side,i)=>{
    const [step,footLift]=feet[i];
    const k=side<0?lift:0;
    return legChain([side*105+shift,610+drop,-back],
      [side*105+step,1376-Math.max(footLift,k*182),118*k+.52*footLift],side).map(orbit);
  });
  if(wrists){
    steerWrist(left,unvector(wrists[0]));
    steerWrist(right,unvector(wrists[1]));
  }
  if(style!=='lift'){
    separateGloves(left,-1);
    separateGloves(right,1);
  }
  avoidLeg(left,-1,legs,rotate,unvector);
  avoidLeg(right,1,legs,rotate,unvector);
  const near=cameraArm(left),far=cameraArm(right);
  function torso(u,v,legSide){
    const x=u-512;
    if(v<610){
      const r=55+84*clamp01((v-48)/100)-26*clamp01((v-300)/110)
        +40*clamp01((v-430)/105);
      const z=Math.max(0,.67*r-.43*x*x/r);
      const point=rotate([x,v,z]);
      point[0]+=x*(1-c)*.44;
      const pelvis=clamp01((v-425)/185);
      const belt=orbit([shift+x,drop+v,z-back]);
      belt[0]+=x*(1-cs)*.44;
      return point.map((a,i)=>blend(a,belt[i],pelvis));
    }
    const side=legSide??(x<0?-1:1);
    const chain=legs[side<0?0:1];
    const dx=x-side*105;
    const p=legSurface(chain,dx,v);
    // Rotate the toe relative to the planted heel and align the proximal
    // thigh to the belt before the transverse sections become independent.
    if(v<705){
      const sew=clamp01((705-v)/95);
      p[0]+=sew*(sn*60-dx*(1-cs)*.56);
      p[2]-=sew*dx*sn;
    }
    if(v>1376){
      const toe=clamp01((v-1376)/126);
      p[0]+=toe*(sn*105-dx*(1-cs));
      p[2]+=toe*(cs*105-sn*dx);
    }
    return p;
  }
  const neck=rotate([0,0,32]);
  const headPitch=pitch*.42;
  const headCenter=[neck[0]+104*si,neck[1]-104*co,neck[2]+104*Math.sin(headPitch)];
  const skeleton={neck,headCenter,arms:[near,far],legs,
    shoulder:rotate([0,151,12]),pelvis:root};

  return {left,right,rotate,torso,legs,skeleton,
    sleeve:(side,u,v)=>sleeveVertex(side<0?near:far,side,u,v),
    head:(u,v)=>{
      const x=(u-362)*.455,y=-261+v*.455;
      return [neck[0]+x*co-y*si,neck[1]+x*si+y*co*Math.cos(headPitch),neck[2]-y*Math.sin(headPitch)+2+.43*curveDepth(u-362,310)];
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
