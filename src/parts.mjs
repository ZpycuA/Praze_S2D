import {encodedFlow} from '../assets/flow.mjs';

const size=724, pitch=size/4;
const fields=encodedFlow.map(s=>{
  const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  if(bytes.length!==pitch*pitch*4) throw Error('Unexpected correspondence map dimensions');
  return Float32Array.from(new Int16Array(bytes.buffer),v=>v/32);
});

function ramp(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}
// Artist annotations: the right eye is missing in the last view.
// Change its source separately from the nearby visible eye.
export function visibility(yaw){
  return {farEye:1-ramp((yaw-37)/8), profile:ramp((yaw-37)/8)};
}
function sampleMap(field,x,y,d){
  const u=Math.max(0,Math.min(pitch-1.00001,(x-2)/4));
  const v=Math.max(0,Math.min(pitch-1.00001,(y-2)/4));
  const i=u|0,j=v|0, a=u-i,b=v-j, k=2*(j*pitch+i);
  for(let c=0;c<2;c++){
    const p=k+c,q=p+2*pitch;
    d[c]=(field[p]*(1-a)+field[p+2]*a)*(1-b)+(field[q]*(1-a)+field[q+2]*a)*b;
  }
}
function samplePixel(frame,x,y,out){
  x=Math.max(0,Math.min(size-1.00001,x));
  y=Math.max(0,Math.min(size-1.00001,y));
  const i=x|0,j=y|0,a=x-i,b=y-j,p=4*(j*size+i);
  for(let c=0;c<3;c++){
    const k=p+c,q=k+4*size;
    out[c]=(frame[k]*(1-a)+frame[k+4]*a)*(1-b)+(frame[q]*(1-a)+frame[q+4]*a)*b;
  }
}
export function renderParts(frames,out,pose,mode='parts'){
  const {left,right,t,yaw}=pose;
  if(left===right){out.set(frames[left]);return}
  const field=fields[left];
  const d=[0,0],a=[0,0,0],b=[0,0,0];
  const profile=visibility(yaw).profile;
  for(let y=0;y<size;y++){
    const vertical=ramp((y-265)/75)*ramp((675-y)/65);
    for(let x=0;x<size;x++){
      sampleMap(field,x,y,d);
      const h=t-.5;
      if(h!==0){
        sampleMap(field,x-h*d[0],y-h*d[1],d);
        sampleMap(field,x-h*d[0],y-h*d[1],d);
      }
      const mx=x-h*d[0];
      const mask=left===1 ? vertical*ramp((mx-477)/47) : 0;
      // On a newly exposed contour there is no matching line to transport.
      const shift=64+28*ramp((500-y)/110);
      const bx=x+(1-t)*(d[0]+mask*(shift-d[0]));
      const by=y+(1-t)*d[1]*(1-mask);
      samplePixel(frames[left],x-t*d[0],y-t*d[1],a);
      samplePixel(frames[right],bx,by,b);
      const split=left===0?.37:.63;
      const w=mode==='dense'?t:ramp((t-split+.18)/.36);
      const alpha=w+mask*(profile-w);
      const p=4*(y*size+x);
      for(let c=0;c<3;c++)out[p+c]=a[c]+alpha*(b[c]-a[c]);
      out[p+3]=255;
    }
  }
}
