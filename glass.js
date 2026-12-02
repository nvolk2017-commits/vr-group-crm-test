// The narrow rounded rim refracts a magnified sample of the fixed studio photograph.
let surfaces=[];
let observer;
let frame=0;
function sampleGlass(){
  frame=0;
  if(!surfaces.length)return;
  const width=document.documentElement.clientWidth, height=window.innerHeight;
  const scale=Math.max(width/1800,height/1014), w=1800*scale, h=1014*scale;
  const zoom=1.055;
  const layout=surfaces.map(node=>({node,rect:node.getBoundingClientRect()}));
  for(const {node,rect} of layout){
    if(!rect.width||rect.bottom<0||rect.top>height)continue;
    const left=(width-w)*.5-rect.left, top=(height-h)*.5-rect.top;
    node.style.setProperty('--sample-size',`${w*zoom}px ${h*zoom}px`);
    node.style.setProperty('--sample-position',`${left*zoom-(zoom-1)*rect.width/2}px ${top*zoom-(zoom-1)*rect.height/2}px`);
  }
}
function schedule(){if(!frame&&surfaces.length)frame=requestAnimationFrame(sampleGlass);}
export function fitGlassSurfaces(){
  observer?.disconnect();
  surfaces=[...document.querySelectorAll('.glass-pane')];
  if(!surfaces.length)return;
  observer=new ResizeObserver(schedule);
  for(const node of surfaces)observer.observe(node);
  sampleGlass();
}
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule,{passive:true});
// An already cached entry module can still request the previous export during an update.
export const fitCalendarGlass=fitGlassSurfaces;
