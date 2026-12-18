import {contourRow} from './contour.mjs';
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
export function renderParts(frames,out,pose,mode='parts',baseline=null,rows=[0,size]){
  const {left,right,t,yaw}=pose;
  if(!['parts','contour','dense'].includes(mode))throw RangeError('Unknown rendering mode');
  if([out,baseline].some(p=>p && (frames.includes(p)||p.length!==size*size*4)) || baseline===out)
    throw RangeError('Expected separate output buffers');
  if(left===right){out.set(frames[left]);baseline?.set(frames[left]);return}
  const field=fields[left];
  const d=[0,0],a=[0,0,0],b=[0,0,0],far=[0,0,0];
  const profile=visibility(yaw).profile;
  for(let y=rows[0];y<rows[1];y++){
    const row=mode==='contour'?contourRow(yaw,y):null;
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
      if(baseline){
        baseline[p]=out[p];baseline[p+1]=out[p+1];baseline[p+2]=out[p+2];baseline[p+3]=255;
      }
      if(row && x>row.x-45){
        const delta=x-row.x;
        const influence=row.strength*ramp((delta+45)/33);
        // Three surfaces, back to front. The visible band's right edge
        // moves with the cheek, while its left edge is clipped by the nose.
        const gap=delta-row.extent;
        const behind=ramp((delta+1)/2);
        const layer=behind*(1-ramp((gap+1)/2))*ramp(row.extent/3);
        const front=1-ramp(row.extent/12);
        samplePixel(frames[left],row.a+delta,y,a);
        samplePixel(frames[left],row.edge+gap/row.scale,y,far);
        const exteriorShift=row.extent*ramp((delta+1)/2);
        samplePixel(frames[right],row.b+delta-exteriorShift,y,b);
        const weight=front+(1-front)*behind;
        for(let c=0;c<3;c++){
          const surface=a[c]+(b[c]-a[c])*weight;
          const target=surface+layer*(far[c]-surface);
          out[p+c]+=influence*(target-out[p+c]);
        }
      }
      out[p+3]=255;
    }
  }
}
