// Angles are in the projected plane. Positive points outwards from
// the body, zero points down. Depth is a fraction of bone length.
export const actions=['lift','wave','step','guard','dance'];
export function choreography(action,phase){
  if(!actions.includes(action)||!Number.isFinite(phase))throw RangeError('Unknown motion or time');
  const tau=2*Math.PI*(phase-Math.floor(phase));
  const beat=(1-Math.cos(tau))/2;
  const sway=Math.sin(tau);
  const a=Math.max(0,sway),b=Math.max(0,-sway);
  const start={raise:0,other:0,lean:0,shift:0,drop:0,twist:0,feet:[[0,0],[0,0]],style:action,wave:0};
  if(action==='lift')return {...start,raise:beat};
  if(action==='wave')return {...start,raise:Math.min(1,beat*1.8),lean:4*beat,
    shift:24*beat,drop:6*beat,twist:8*beat,wave:Math.sin(4*tau)*beat};
  if(action==='guard')return {...start,raise:beat,other:Math.sin(tau/2)**4,
    lean:-6*beat,drop:114*beat,shift:-49*beat,twist:16*beat};
  if(action==='step')return {...start,raise:b*b,other:a*a,shift:70*sway,
    drop:12+18*(1-sway*sway),lean:3*sway,twist:11*sway,
    feet:[[-70*a*a,140*a*a],[70*b*b,140*b*b]]};
  return {...start,raise:.5+.5*sway,other:.5-.5*sway,
    shift:74*sway,lean:-9*sway,twist:15*sway,drop:18+47*(1-sway*sway),
    feet:[[-115*a*a,78*a*a],[115*b*b,78*b*b]]};
}
