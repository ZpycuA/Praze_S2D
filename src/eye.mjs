import {contourRow} from './contour.mjs';
// Angles in degrees refer to the labels on this sheet, not a camera solve.
function step(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
export function eyePose(yaw){
  if(!Number.isFinite(yaw))throw RangeError('Invalid head angle');
  // Do not squeeze the iris to zero. The last few pixels pass under the
  // bridge and the side view supplies the newly visible skin and fringe.
  const u=step(33,41,yaw);
  return {center:543.75+11*(1-step(32,38,yaw))+2.25*step(34,37,yaw)-2.25*step(37,40,yaw)+2.5*step(40,43,yaw),scale:1.11-.53*u,
    weight:step(31,38,yaw)*(1-step(42,44,yaw)),cover:step(37.7,45,yaw)};
}
export function applyEye(dst,detail,yaw){
  const {center,scale,weight,cover}=eyePose(yaw);
  if(!weight)return;
  if(detail.length!==1254*1254*4 || dst.length!==724*724*4)
    throw RangeError('Unregistered detail image');
  for(let y=310;y<448;y++){
    const sy=672+(y-383)*1.58;
    const v=sy|0,fy=sy-v;
    const row=weight*step(310,355,y)*(1-step(436,448,y));
    // Register the bridge in the extra sample against the outer cheek
    // in the original render. Keep the lower lip and nose tip untouched.
    const ridge=contourRow(yaw,y);
    const edge=ridge.x+ridge.extent;
    const end=contourRow(yaw,435);
    const blend=step(398,435,y);
    const edgeTarget=(center+scale*10)*(1-blend)+(end.x+end.extent)*blend;
    const target=edgeTarget+(edge-edgeTarget)*step(429,435,y);
    const anchor=1037+Math.max(0,711-sy)*.32+Math.max(0,sy-711)*.93+Math.max(0,sy-737)*.35;
    const join=step(398,410,y);
    for(let x=480;x<650;x++){
      const dx=x-center;
      const sx=(1031+dx/scale)*(1-join)+(anchor+(x-target)*1.72)*join;
      const u=sx|0,fx=sx-u;
      const left=-52+step(380,415,y)*16;
      const curve=step(369,414,y)*13;
      const cut=-13-32*(1-step(36,41,yaw))+cover*25+curve*.55+1.2*step(39,41,yaw)*(1-step(41,43,yaw));
      const mask=row*step(left,left+21,dx)*(1-step(43,78,dx))
        *step(cut-6,cut+1,dx);
      const p=(v*1254+u)*4,k=(724*y+x)*4;
      for(let c=0;c<3;c++){
        const a=p+c,b=a+5016;
        const value=(detail[a]*(1-fx)+detail[a+4]*fx)*(1-fy)
          +(detail[b]*(1-fx)+detail[b+4]*fx)*fy;
        dst[k+c]+=mask*(value-dst[k+c]);
      }
    }
  }
}
