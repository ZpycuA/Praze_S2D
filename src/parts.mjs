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
  if(!['parts','contour','dense','layered'].includes(mode))throw RangeError('Unknown rendering mode');
  if([out,baseline].some(p=>p && (frames.includes(p)||p.length!==size*size*4)) || baseline===out)
    throw RangeError('Expected separate output buffers');
  if(left===right){out.set(frames[left]);baseline?.set(frames[left]);return}
  const field=fields[left];
  const d=[0,0],a=[0,0,0],b=[0,0,0],far=[0,0,0];
  const layered=mode==='layered';
  const profile=layered?ramp((yaw-46)/4):visibility(yaw).profile;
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
      const w=layered?profile:mode==='dense'?t:ramp((t-split+.18)/.36);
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

// The three-quarter cheek is visible longer than the projected nose.
// Keep the native eye line, sample iris independently against a sclera
// underlay, then clip all three at the same moving bridge.
function eyeLayers(frame,u,y,offset,rgb){
  if(y<354||y>410||u<525||u>582)return;
  const iris=552-(y-381)*.12;
  const dx=u-iris,dy=(y-380)/29;
  const rim=Math.sqrt(Math.max(0,1-dy*dy))*17;
  const lid=371-.39*(u-543)+.015*(u-550)**2;
  const window=ramp((y-lid)/4)*ramp((409-y)/4);
  const ink=ramp((rim+2-Math.abs(dx-offset))/2);
  const clear=ramp((rim+2-Math.abs(dx))/2);
  if(!window||(!ink&&!clear))return;
  const pupil=[0,0,0],white=[0,0,0];
  samplePixel(frame,u-offset,y,pupil);
  samplePixel(frame,iris+(dx<0?-19:19),y,white);
  for(let c=0;c<3;c++){
    const base=rgb[c]+clear*(white[c]-rgb[c]);
    rgb[c]+=window*(base+ink*(pupil[c]-base)-rgb[c]);
  }
}
export function renderFace06(frames,out,pose){
  return renderFace(frames,out,pose,true);
}
export function renderFace(frames,out,pose,separateHair=false){
  if(pose.left!==1 || pose.right!==2)return renderParts(frames,out,pose,'contour');
  const {yaw,t}=pose;
  renderParts(frames,out,pose,'layered');
  if(yaw>=50)return;
  const a=[0,0,0],b=[0,0,0];
  const profile=ramp((yaw-46)/4);
  const closing=ramp((yaw-40)/10);
  for(let y=225;y<670;y++){
    const row=contourRow(yaw,Math.min(644,Math.max(299,y)));
    const chin=ramp((y-470)/153);
    const root=505-45*chin;
    const shift=(88-20*chin)*t;
    const squeeze=1-.42*ramp((yaw-30)/16);
    const bridge=root+shift;
    const edge=580-95*chin;
    const width=(edge-root)*squeeze;
    const mask=ramp((y-225)/99)*ramp((670-y)/48);
    const ridge=blendRow(root,row.a,closing);
    const noseX=blendRow(bridge,row.x,closing);
    const eyeBand=ramp((y-303)/45)*ramp((438-y)/26);
    const eyeClose=separateHair?Math.max(closing,ramp((yaw-40)/7.5)):closing;
    const span=width*(1-blendRow(closing,eyeClose,eyeBand));
    const outer=noseX+span;
    const farEdge=blendRow(edge,row.edge,closing);
    // Move the back lock under the cheek instead of fading its dark
    // pigment over white. Bangs above the eye have their own handoff.
    const behind=separateHair?ramp((y-335)/78):0;
    const tuck=ramp((yaw-40)/5.5)*behind;
    const hairWidth=Math.max(.025,1-tuck);
    const exterior=blendRow(ramp((yaw-41)/3.5),ramp((yaw-43.5)/1.4),behind);
    // Register the two profile samplers before handing off the outline.
    // At the far end of the interval the dense pass uses this same shift.
    const sideShift=(1-t)*(64+28*ramp((500-y)/110));
    const align=separateHair?ramp((yaw-46)/3):0;
    const side=[0,0,0];
    for(let x=400;x<724;x++){
      const w=mask*ramp((x-410-120*t)/75);
      if(!w)continue;
      const dx=x-noseX, gap=x-outer;
      const u=farEdge+gap/(gap<0?squeeze:(1+.3*t)*hairWidth);
      samplePixel(frames[1],u,y,a);
      eyeLayers(frames[1],u,y,2*(1-squeeze),a);
      samplePixel(frames[1],ridge+dx,y,b);
      const clip=ramp((dx+1)/2);
      const outside=exterior*ramp((gap+2)/3);
      const fringe=separateHair?eyeBand*ramp((yaw-43.5)/2.2)*ramp((dx+8)/8):0;
      const p=4*(y*size+x);

      samplePixel(frames[2],blendRow(row.b+gap,x+sideShift,align),y,side);
      for(let c=0;c<3;c++){
        const skin=blendRow(b[c],a[c],clip);
        const value=blendRow(skin,side[c],Math.max(outside,fringe));
        // Keep the profile edge registered throughout the texture swap.
        const target=blendRow(value,side[c],profile);
        const keep=ramp((x-bridge+28)/30)*(1-ramp((yaw-(separateHair?49:48))/(separateHair?1:2)));
        const amount=keep+(1-keep)*(1-profile);
        out[p+c]+=w*(blendRow(value,target,keep)-out[p+c])*amount;
      }
    }
  }
}
function blendRow(a,b,t){return a+(b-a)*t}

// Move the profile lip and nose together. Keep the near eye, hairline
// and ear in the dense pass. A full-frame dissolve doubles those features.
export function renderFace07(frames,out,pose,base){
  if(frames.includes(out)||out.length!==size*size*4)throw RangeError('Expected independent face buffer');
  if(base)out.set(base);else renderFace06(frames,out,pose);
  const {yaw,t}=pose;
  if(yaw<=43||yaw>=50)return;
  const rgb=[0,0,0];
  const enter=ramp((yaw-43)/1.65);
  const exit=ramp((yaw-47)/3);
  for(let y=398;y<645;y++){
    const jaw=ramp((y-520)/100);
    // Register the tip and chin separately. Preserve the profile's
    // small lip and philtrum curves by keeping the mouth offset smooth.
    const nose=ramp((y-416)/40)*(1-ramp((y-456)/44));
    const cheek=36+12*ramp((y-404)/42)+8*ramp((y-465)/60)+12*jaw+4*nose;
    const shift=blendRow(cheek*(60-yaw)/14.5,(1-t)*(64+28*ramp((500-y)/110)),exit);
    const rowWeight=enter*(1-exit)*ramp((y-398)/34)*ramp((645-y)/29);
    // Start in clear cheek skin, far enough in to replace both lip lines.
    const begin=429+2*(yaw-43)+62*(1-ramp((y-417)/36))+7*jaw;
    for(let x=begin|0;x<size;x++){
      const w=rowWeight*ramp((x-begin)/48);
      samplePixel(frames[2],x+shift,y,rgb);
      const p=4*(y*size+x);
      for(let c=0;c<3;c++)out[p+c]=blendRow(out[p+c],rgb[c],w);
    }
  }
}
