// One horizontal correspondence grid per view. Shared y coordinates are
// deliberate: this solver is restricted to level, registered yaw sheets.
const mix = (a,b,t) => a + (b-a)*t;
export function compileRig({width,height,rows,views,textureWeight,sourceX}) {
  const increasing = a => a.every((v,i) => Number.isFinite(v) && (!i || v>a[i-1]));
  const spans = (a,end) => a[0]===0 && a.at(-1)===end && increasing(a);
  if (![width,height].every(n=>Number.isInteger(n)&&n>0) ||
      !spans(rows,height) || views.length<2 || !increasing(views.map(v=>v.yaw)))
    throw RangeError('Invalid dimensions, rows or angles');
  const count = views[0].grid[0].length;
  const keys = views.map(({yaw,grid})=>{
    if (grid.length!==rows.length || grid.some(r=>r.length!==count || !spans(r,width)))
      throw RangeError('Crossing or missing landmarks at '+yaw);
    const lines = [];
    for (let i=1;i<rows.length;i++) {
      for (let y=lines.length;y+.5<rows[i];y++) {
        const t=(y+.5-rows[i-1])/(rows[i]-rows[i-1]);
        lines.push(grid[i].map((x,j)=>mix(grid[i-1][j],x,t)));
      }
    }
    return {yaw,lines};
  });
  function pose(angle) {
    if (!Number.isFinite(angle)) throw RangeError('Invalid yaw');
    const yaw=Math.max(keys[0].yaw,Math.min(angle,keys.at(-1).yaw));
    const right=keys.findIndex(k=>k.yaw>=yaw);
    const left=keys[right].yaw===yaw ? right : right-1;
    const t=left===right ? 0 : (yaw-keys[left].yaw)/(keys[right].yaw-keys[left].yaw);
    return {yaw,left,right,t};
  }
  function line(angle,y) {
    const {left,right,t}=pose(angle);
    return keys[left].lines[y].map((x,j)=>mix(x,keys[right].lines[y][j],t));
  }
  // Inverse sampling covers each pixel once, even where a feature narrows
  // to a subpixel interval. RGB input is opaque, packed RGBA8.
  function render(frames,out,angle,mode='corrected') {
    const {left,right,t}=pose(angle);
    const a=frames[left], b=frames[right];
    if (![a,b,out].every(p=>p?.length===width*height*4) || frames.includes(out))
      throw RangeError('Provide distinct RGBA output and matching inputs');
    if (!['corrected','align','fade'].includes(mode)) throw RangeError('Unknown mode');
    if (left===right) { out.set(a); return; }
    const weight=mode==='corrected' && textureWeight;
    const edges=[0,width];
    for (let y=0;y<height;y++) {
      const A=mode==='fade'?edges:keys[left].lines[y];
      const B=mode==='fade'?edges:keys[right].lines[y];
      const base=y*width*4;
      let x=0;
      for (let j=1;j<A.length;j++) {
        const start=mix(A[j-1],B[j-1],t), end=mix(A[j],B[j],t);
        const sa=(A[j]-A[j-1])/(end-start), sb=(B[j]-B[j-1])/(end-start);
        for (;x+.5<end;x++) {
          const d=x+.5-start;
          const u=Math.min(width-1,Math.max(0,A[j-1]+d*sa-.5));
          const raw=B[j-1]+d*sb-.5;
          const column=j-1+d/(end-start);
          const source=mode==='corrected' && sourceX ? sourceX(left,t,y,column,x,raw) : raw;
          const v=Math.min(width-1,Math.max(0,source));
          const i=base+4*Math.floor(u), k=base+4*Math.floor(v);
          const du=u%1, dv=v%1, p=base+4*x;
          const alpha=weight ? weight(left,t,y,column) : t;
          for (let c=0;c<3;c++) {
            const ca=du?mix(a[i+c],a[i+c+4],du):a[i+c];
            const cb=dv?mix(b[k+c],b[k+c+4],dv):b[k+c];
            out[p+c]=mix(ca,cb,alpha);
          }
          out[p+3]=255;
        }
      }
    }
  }
  return {pose,line,render};
}
