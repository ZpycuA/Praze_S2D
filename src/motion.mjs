// Phase is measured in cycles. Left/right foot lift peaks only after
// weight has started travelling toward the opposite support foot.
export const actions=['lift','wave','step','guard','dance','squat'];
export function choreography(action,phase){
  if(!actions.includes(action)||!Number.isFinite(phase))throw RangeError('Unknown motion or time');
  const t=2*Math.PI*(phase-Math.floor(phase));
  const beat=(1-Math.cos(t))/2;
  const sway=Math.sin(t),lead=Math.sin(t+.24);
  const a=Math.max(0,sway)**2,b=Math.max(0,-sway)**2;
  const start={raise:0,other:0,lean:0,shift:0,drop:0,twist:0,feet:[[0,0],[0,0]],style:action,wave:0};
  if(action==='lift')return {...start,raise:beat,lean:1.7*beat,drop:3*beat,twist:4*beat};
  if(action==='wave'){
    const up=beat;
    return {...start,raise:up*(1.48-.48*up),other:.08*beat,lean:3*beat,
      shift:20*beat,drop:7*beat,twist:8*beat,wave:Math.sin(3*t)*beat};
  }
  if(action==='guard')return {...start,raise:beat,other:beat**1.35,
    lean:-3*beat,drop:108*beat,shift:-26*beat,twist:17*beat};
  if(action==='squat')return {...start,raise:beat,other:beat,drop:183*beat};
  if(action==='step')return {...start,raise:.5-.5*Math.sin(t-.25),other:.5+.5*Math.sin(t-.25),
    shift:67*lead,drop:8+25*(1-sway*sway),lean:1.8*lead,twist:9*sway,
    feet:[[-14*a,165*a],[14*b,165*b]]};
  return {...start,raise:.5+.46*Math.sin(t-.36),other:.5-.46*Math.sin(t-.36),
    shift:64*lead,lean:-4*sway,twist:12*sway,drop:14+38*(1-sway*sway),
    feet:[[-58*a,47*a],[58*b,47*b]]};
}

// User edits are camera-space offsets from the procedural wrist pose.
// A single correction eases to zero after 12 frames in either direction.
// Adjacent corrections interpolate without overshoot across the loop seam.
export function wristTrack(keys,phase){
  if(!keys?.length)return [0,0,0];
  const t=64*(phase-Math.floor(phase));
  let l=12,r=12,left=[0,0,0],right=[0,0,0];
  for(const {frame,delta} of keys){
    const distance=(t-frame+64)%64;
    if(distance===0)return delta.slice();
    if(distance<l){l=distance;left=delta}
    if(64-distance<r){r=64-distance;right=delta}
  }
  const u=l+r<=12?l/(l+r):l/12;
  const smooth=x=>x*x*(3-2*x);
  if(l+r<=12)return left.map((x,i)=>x+(right[i]-x)*smooth(u));
  return left.map((x,i)=>x*(1-smooth(u))+right[i]*(1-smooth(r/12)));
}
export function evaluateMotion(state,phase){
  const track=state.keys||[[],[]];
  return {...state,...choreography(state.action,phase),
    wrists:track.map(keys=>wristTrack(keys,phase))};
}
