// Orthographic right-side inspection of the actual joint coordinates.
// Screen horizontal is depth. All joints use the same scale as height.
export function sideView(ctx,rig){
  const {legs,arms,headCenter,neck,shoulder,pelvis}=rig.skeleton;
  const point=([,y,z])=>[67+z*.19,63+y*.19];
  const line=(pts,color,width)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();for(const p of pts)ctx.lineTo(...point(p));ctx.stroke();
  };
  const dot=(p,r,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(...point(p),r,0,2*Math.PI);ctx.fill();
  };
  const chain=(pts,color,w)=>{
    line(pts,color,w);
    for(const p of pts){dot(p,w*.66,color);dot(p,2,'white')}
  };
  ctx.clearRect(0,0,200,368);
  ctx.lineCap='round';ctx.lineJoin='round';
  line([[0,1500,-320],[0,1500,665]],'#b8c6c5',2);
  ctx.setLineDash([3,4]);
  line([[0,-220,0],[0,1500,0]],'#adbdbd',1);
  ctx.setLineDash([]);
  for(const j of [1,0]){
    const ankle=legs[j][2];
    const sole=[0,ankle[1]+124,ankle[2]];
    chain([...legs[j],sole,[0,sole[1],sole[2]+124]],j?'#9caeb8':'#136e66',9);
  }
  chain([pelvis,shoulder,neck,headCenter],'#264859',13);
  dot(headCenter,22,'#264859');
  dot([0,headCenter[1]-10,headCenter[2]+78],3,'white');
  for(const j of [1,0]){
    const a=arms[j];
    chain([a.shoulder,a.elbow,a.wrist,a.tip],j?'#cea885':'#c26021',6);
  }
}
