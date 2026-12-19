import {bodyRig} from './body.mjs';
// Reserve a fixed margin for the entire clip, including fingertips.
export function framing(style){
  return style==='wave'?.94:1;
}
// CPU reference rasterizer. Texture UVs are in pixels, depth grows toward camera.
export function stage(width=640,height=960){
  const data=new Uint8ClampedArray(width*height*4);
  const depth=new Float32Array(width*height);
  const ids=new Uint8Array(width*height);
  let scale=height/1900;
  function project(p){return [width*.5+scale*p[0],height*.5+scale*(p[1]-630),p[2]]}
  function triangle(a,b,c,tex,id){
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
    const det=bx*cy-by*cx;
    if(Math.abs(det)<1e-6)return;
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],j=(dx*cy-dy*cx)/det,k=(dy*bx-dx*by)/det,i=1-j-k;
      if(i<-.00001||j<-.00001||k<-.00001)continue;
      const p=y*width+x,z=i*a[2]+j*b[2]+k*c[2];
      if(z<=depth[p])continue;
      const u=(i*a[3]+j*b[3]+k*c[3])|0,v=(i*a[4]+j*b[4]+k*c[4])|0;
      const q=4*(tex.width*v+u);
      if(!tex.data[q+3])continue;
      depth[p]=z;ids[p]=id;
      const dst=p*4;
      const light=i*a[5]+j*b[5]+k*c[5];
      for(let n=0;n<3;n++)data[dst+n]=tex.data[q+n]*light;
      data[dst+3]=255;
    }
  }
  function mesh(tex,id,point,u0,v0,u1,v1,du,dv,legs){
    let prev=null;
    for(let y=v0;y<v1+dv;y+=dv){
      const row=[],v=Math.min(y,v1);
      for(let x=u0;x<u1+du;x+=du){
        const u=Math.min(x,u1);
        let light=1;
        if(id===1 && v>=610 && v<1100){
          // Boost knee folds only in flexion. The sheet already contains
          // painted lighting, so do not relight the entire costume.
          const [h,k,a]=legs[u0<512?0:1];
          const bend=Math.min(1,Math.abs(k[2]-(h[2]+a[2])/2)/230);
          const dx=(u-(u0<512?407:617))/65;
          const bell=(y,w)=>Math.exp(-((v-y)**2)/(w*w));
          light+=bend*(.14*bell(900,45)-.21*bell(980,38)-.14*bell(694,58)
            -.12*Math.min(1,dx*dx)*bell(860,154));
        }
        const p=[...project(point(u,v)),u,v,light];
        const j=row.length;
        if(prev&&j){
          triangle(prev[j-1],prev[j],p,tex,id);
          triangle(prev[j-1],p,row[j-1],tex,id);
        }
        row.push(p);
      }
      prev=row;
    }
  }
  // Stationary shoulder socket fills the seam where the upper arm turns
  // toward the viewer. It sits below the mobile epaulette.
  function socket(rig,side){
    const shoulder=side===-1?rig.left.shoulder:rig.right.shoulder;
    const [cx,cy,cz]=project(rig.rotate(shoulder));
    const r=43*scale;
    for(let y=Math.floor(cy-r);y<cy+r;y++)for(let x=Math.floor(cx-r);x<cx+r;x++){
      const q=((x+.5-cx)**2+(y+.5-cy)**2)/(r*r);
      if(q>1||x<0||x>=width||y<0||y>=height)continue;
      const p=y*width+x,z=cz-16+25*Math.sqrt(1-q);
      if(z<=depth[p])continue;
      depth[p]=z;ids[p]=side<0?3:4;
      data[4*p]=20;data[4*p+1]=47;data[4*p+2]=55;data[4*p+3]=255;
    }
  }
  function render(suit,head,state,reverse=false){
    data.fill(0);depth.fill(-Infinity);ids.fill(0);
    const rig=bodyRig(state);
    scale=height/1900*framing(state?.style);
    const parts=[
      ()=>socket(rig,-1),()=>socket(rig,1),
      ()=>mesh(suit,1,(u,v)=>rig.torso(u,v,-1),300,0,512,1535,12,12,rig.legs),
      ()=>mesh(suit,1,(u,v)=>rig.torso(u,v,1),512,0,720,1535,12,12,rig.legs),
      ()=>mesh(head,2,rig.head,0,0,723,639,24,32),
      ()=>mesh(suit,3,(u,v)=>rig.sleeve(-1,u,v),66,90,230,870,10,13),
      ()=>mesh(suit,4,(u,v)=>rig.sleeve(1,u,v),794,90,958,870,10,13)
    ];
    if(reverse)parts.reverse();
    for(const draw of parts)draw();
    return rig;
  }
  return {data,ids,depth,project,render,width,height};
}

// Alpha-correct 2x resolve avoids white fringes in exported PNGs.
export function resolve2x(scene,out){
  const w=scene.width,h=scene.height;
  if(w%2||h%2||out.length!==w*h)throw RangeError('Invalid 2x target');
  const src=scene.data;
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    const i=(y*w+x)*4,k=y*w+2*x,b=i+w*4;
    const a=src[i+3]+src[i+7]+src[b+3]+src[b+7];
    out[k+3]=a/4;
    for(let c=0;c<3;c++)out[k+c]=a?(src[i+c]+src[i+4+c]+src[b+c]+src[b+4+c])*255/a:0;
  }
}
