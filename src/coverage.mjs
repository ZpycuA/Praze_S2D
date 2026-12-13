// A drawing is evidence only inside its author-approved interval.
// A hidden part and a missing drawing must never have the same status.
export function auditPart(part,yaw,available) {
  const [lo,hi]=part.visible;
  if(yaw<lo||yaw>hi)return {state:'hidden',sources:[]};
  const sources=part.samples.filter(([key,a,b])=>available.includes(key)&&yaw>=a&&yaw<=b)
    .map(([key])=>key);
  return {state:sources.length?'covered':'missing',sources};
}
export function missingRanges(part,angles,available){
  const ranges=[];
  let current;
  for(const yaw of angles){
    if(auditPart(part,yaw,available).state!=='missing'){
      current=null;
    }else if(current){
      current[1]=yaw;
    }else{
      current=[yaw,yaw]; ranges.push(current);
    }
  }
  return ranges;
}
// Editorial judgements on this sheet, not learned confidence scores.
// [source panel, first angle judged usable, last angle judged usable].
export const portraitParts=[
  {name:'金色发夹',visible:[0,60],samples:[[0,0,17],[30,12,47],[60,44,60]]},
  {name:'远眼与眼角',visible:[0,44],samples:[[0,0,15],[30,12,37]]},
  {name:'鼻唇外轮廓',visible:[0,60],samples:[[0,0,17],[30,13,37],[60,45,60]]},
];
