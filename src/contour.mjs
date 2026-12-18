// Rows on the two source drawings. Columns: y, inside ridge in the
// 30° drawing, outer contour in the profile drawing. Pixel coordinates.
const ridge=[
  [298,507,580],[360,507,584],[397,508,594],[420,512,601],
  [435,519,612],[445,526,623],[454,534,637],[458,533,638],
  [470,526,633],[485,516,621],[503,510,608],[516,510,610],
  [529,510,600],[535,510,592],[552,510,590],[565,511,580],
  [590,509,573],[610,501,570],[625,485,559],[645,476,543]
];
function ease(v){
  v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);
}
export function contourRow(yaw,y){
  if(yaw<=30||yaw>=60||y<=298||y>=645)return null;
  const i=ridge.findIndex(row=>row[0]>=y);
  const [y0,a0,b0]=ridge[i-1], [y1,a1,b1]=ridge[i];
  const r=(y-y0)/(y1-y0);
  const a=a0+r*(a1-a0),b=b0+r*(b1-b0);
  const t=(yaw-30)/30;
  // The tip reaches the silhouette before the eye is fully hidden.
  const nose=ease((y-393)/53);
  const mouth=ease((y-472)/58);
  const end=45-6*nose+mouth;
  const fraction=1-ease((yaw-32)/(end-32));
  const entry=ease((yaw-30)/5)*ease((60-yaw)/6);
  const strength=entry*ease((y-298)/60)*ease((645-y)/32);
  // The cheek ends where the 30° drawing meets the background hair.
  // The far-side strip translates behind the ridge with a bounded scale.
  const edge=579-Math.max(0,y-410)*.067-Math.max(0,y-485)*.32
    -Math.max(0,y-540)*.45-Math.max(0,y-605)*.74;
  const span=Math.max(0,edge-a);
  const scale=1-.22*(1-fraction);
  const extent=span*scale*fraction;
  return {a,b,x:a+(b-a)*t,fraction,strength,edge,scale,extent};
}
