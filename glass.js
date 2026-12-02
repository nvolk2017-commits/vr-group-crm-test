// The curved calendar rim samples the same scene at a slightly higher magnification.
// Its centre stays transparent so native backdrop-filter handles the moving background.
let observer;
export function fitCalendarGlass(){
  observer?.disconnect();
  const scene=document.querySelector('.feature-grid'), lens=scene?.querySelector('.week');
  if(!lens)return;
  function fit(){
    const a=scene.getBoundingClientRect(), b=lens.getBoundingClientRect();
    const scale=Math.max(a.width/1500,a.height/500);
    const w=1500*scale, h=500*scale, zoom=1.075;
    const positionX=parseFloat(getComputedStyle(scene).backgroundPositionX)/100;
    const left=(a.width-w)*positionX-(b.left-a.left);
    const top=(a.height-h)*.52-(b.top-a.top);
    lens.style.setProperty('--image-size',`${w*zoom}px ${h*zoom}px`);
    lens.style.setProperty('--image-offset',`${left*zoom-(zoom-1)*b.width/2}px ${top*zoom-(zoom-1)*b.height/2}px`);
  }
  observer=new ResizeObserver(fit);observer.observe(scene);observer.observe(lens);fit();
}
