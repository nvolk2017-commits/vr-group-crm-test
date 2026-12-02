// The dock uses native links. A small raster strip supplies the curved optical sample
// only while a pointer is down; it is never cached, persisted or sent anywhere.
const mobile=matchMedia('(max-width:760px)');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const opaque=matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
let dock,lens,canvas,active,gesture,sample,frame=0,lastX=0,ignoreClick=0;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let studio;
function links(){return [...dock.querySelectorAll(':scope > a')];}
function center(a){const r=a.getBoundingClientRect();return r.left+r.width/2;}
function nearest(x){return links().reduce((best,a)=>Math.abs(center(a)-x)<Math.abs(center(best)-x)?a:best);}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,Math.max(0,Math.min(w/2,h/2,r)));}
function fillBackground(ctx,node,rect){
  const style=getComputedStyle(node),bg=style.backgroundColor;
  const colors=style.backgroundImage.match(/rgba?\([^)]+\)/g);
  if(bg==='rgba(0, 0, 0, 0)'&&!colors)return;
  rounded(ctx,rect.left,rect.top,rect.width,rect.height,parseFloat(style.borderTopLeftRadius)||0);
  ctx.fillStyle=bg;ctx.fill();
  if(colors?.length){const g=ctx.createLinearGradient(rect.left,rect.top,rect.right,rect.bottom);colors.forEach((c,i)=>g.addColorStop(i/Math.max(1,colors.length-1),c));ctx.fillStyle=g;ctx.fill();}
}
function paintText(ctx,node,top,bottom){
  if(!node.textContent.trim())return;
  const style=getComputedStyle(node.parentElement),range=document.createRange(),size=parseFloat(style.fontSize);
  ctx.fillStyle=style.color;ctx.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  ctx.textBaseline='middle';
  for(const word of node.textContent.matchAll(/\S+/gu)){
    range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
    const r=range.getBoundingClientRect();
    if(r.width&&r.bottom>top&&r.top<bottom)ctx.fillText(word[0],r.left,(r.top+r.bottom)/2+size*.035);
  }
}
function capture(){
  const d=dock.getBoundingClientRect(),top=Math.floor(d.top-30),width=document.documentElement.clientWidth,height=Math.ceil(d.height+60);
  const buffer=document.createElement('canvas'),ratio=Math.min(2,window.devicePixelRatio||1);
  buffer.width=Math.ceil(width*ratio);buffer.height=Math.ceil(height*ratio);
  const ctx=buffer.getContext('2d',{willReadFrequently:true});ctx.scale(ratio,ratio);ctx.translate(0,-top);
  ctx.fillStyle='#aa846d';ctx.fillRect(0,top,width,height);
  if(studio?.naturalWidth){
    const scale=Math.max(width/studio.naturalWidth,innerHeight/studio.naturalHeight);
    const w=studio.naturalWidth*scale,h=studio.naturalHeight*scale;ctx.drawImage(studio,(width-w)/2,(innerHeight-h)/2,w,h);
  }
  function visit(node){
    if(node.nodeType===3){paintText(ctx,node,top,top+height);return;}
    if(node.nodeType!==1||node.tagName==='SVG'||node.hidden)return;
    const r=node.getBoundingClientRect();
    if(r.width<=0||r.height<=0||r.right<0||r.left>width||r.bottom<top||r.top>top+height)return;
    ctx.save();fillBackground(ctx,node,r);
    if(getComputedStyle(node).overflowX!=='visible'){rounded(ctx,r.left,r.top,r.width,r.height,parseFloat(getComputedStyle(node).borderRadius)||0);ctx.clip();}
    if(node.tagName==='IMG'&&node.naturalWidth)ctx.drawImage(node,r.left,r.top,r.width,r.height);
    else for(const child of node.childNodes)visit(child);
    ctx.restore();
  }
  const shell=document.querySelector('.shell');if(shell)visit(shell);
  rounded(ctx,d.left,d.top,d.width,d.height,d.height/2);ctx.fillStyle='rgba(43,32,31,.70)';ctx.fill();
  ctx.strokeStyle='rgba(255,244,232,.55)';ctx.lineWidth=1;ctx.stroke();
  return {buffer,ctx,top,ratio,base:ctx.getImageData(0,0,buffer.width,buffer.height),selected:null,pixels:null};
}
function paintTabs(s,selected){
  s.ctx.putImageData(s.base,0,0);
  for(const a of links()){
    const ctx=s.ctx,svg=a.querySelector('svg'),r=svg.getBoundingClientRect(),ink=a===selected?'#ffbfaa':'#fff9f3';
    ctx.save();ctx.translate(r.left,r.top);ctx.scale(r.width/24,r.height/24);
    ctx.strokeStyle=ink;ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';
    for(const shape of svg.children){
      if(shape.tagName.toLowerCase()==='path')ctx.stroke(new Path2D(shape.getAttribute('d')));
      else if(shape.tagName.toLowerCase()==='rect'){
        const v=k=>Number(shape.getAttribute(k));rounded(ctx,v('x'),v('y'),v('width'),v('height'),v('rx'));ctx.stroke();
      }
    }
    ctx.restore();const label=a.querySelector('span'),lr=label.getBoundingClientRect(),style=getComputedStyle(label);
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=ink;
    ctx.fillText(label.textContent,lr.left+lr.width/2,lr.top+lr.height/2);
    ctx.textAlign='left';
    const dot=a.querySelector('.nav-unread');
    if(dot){const dr=dot.getBoundingClientRect();ctx.beginPath();ctx.arc(dr.left+dr.width/2,dr.top+dr.height/2,3.5,0,2*Math.PI);ctx.fillStyle='#f89584';ctx.fill();}
  }
  s.selected=selected;s.pixels=s.ctx.getImageData(0,0,s.buffer.width,s.buffer.height).data;
}
function draw(){
  frame=0;if(!gesture||!sample||!dock?.isConnected)return;
  const d=dock.getBoundingClientRect(),cell=links()[0].getBoundingClientRect().width;
  const w=Math.min(d.width,cell*1.22),h=d.height*1.23,x=clamp(lastX,d.left+w*.36,d.right-w*.36),y=d.top+d.height/2;
  const over=nearest(x);if(sample.selected!==over)paintTabs(sample,over);
  lens.style.setProperty('--diameter',w+'px');lens.style.setProperty('--height',h+'px');lens.style.setProperty('--left',x-d.left-w/2+'px');
  const ratio=sample.ratio,W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const ctx=canvas.getContext('2d'),out=ctx.createImageData(W,H),pix=sample.pixels,sw=sample.buffer.width,sh=sample.buffer.height;
  const rad=Math.min(W,H)/2,flatX=W/2-rad,flatY=H/2-rad;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const dx=i+.5-W/2,dy=j+.5-H/2,ex=Math.max(0,Math.abs(dx)-flatX),ey=Math.max(0,Math.abs(dy)-flatY);
    const dist=Math.sqrt(ex*ex+ey*ey),rim=Math.max(0,(dist-rad+9*ratio)/(9*ratio));
    const bend=rim*rim*9*ratio,normalX=dist?Math.sign(dx)*ex/dist:0,normalY=dist?Math.sign(dy)*ey/dist:0;
    const px=x*ratio+dx/1.26+normalX*bend,py=(y-sample.top)*ratio+dy/1.26+normalY*bend;
    const fringe=rim*1.6*ratio,idx=(j*W+i)*4;
    for(let k=0;k<3;k++){
      const offset=(k-1)*fringe;
      const sx=clamp(Math.round(px+normalX*offset),0,sw-1),sy=clamp(Math.round(py+normalY*offset),0,sh-1);
      out.data[idx+k]=pix[(sy*sw+sx)*4+k];
    }
    out.data[idx+3]=255;
  }
  ctx.putImageData(out,0,0);
}
function idle(){
  if(!dock||!mobile.matches||gesture)return;
  const a=active||links()[0],d=dock.getBoundingClientRect(),r=a.getBoundingClientRect();
  lens.style.setProperty('--diameter',r.width+'px');lens.style.setProperty('--height',Math.max(0,d.height-8)+'px');
  lens.style.setProperty('--left',r.left-d.left+'px');
}
function release(){
  if(!dock)return;
  cancelAnimationFrame(frame);frame=0;gesture=null;sample=null;dock.classList.remove('tracking');idle();
}
function mount(){
  dock=document.createElement('nav');dock.className='bottom-nav liquid-dock';dock.setAttribute('aria-label','Навигация на телефоне');
  document.body.append(dock);
  dock.addEventListener('pointerdown',e=>{
    if(!mobile.matches||!e.isPrimary||e.button!==0||!e.target.closest('a')||e.ctrlKey||e.metaKey)return;
    ignoreClick=0;
    const link=e.target.closest('a');link.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};lastX=e.clientX;
    if(!reduce.matches&&!opaque.matches&&typeof CanvasRenderingContext2D.prototype.roundRect==='function'){
      try{sample=capture();dock.classList.add('tracking');draw();}catch{sample=null;dock.classList.remove('tracking');}
    }
  });
  dock.addEventListener('pointermove',e=>{
    if(!gesture||e.pointerId!==gesture.id)return;
    if(!gesture.dragged&&Math.abs(e.clientY-gesture.y)>12&&Math.abs(e.clientY-gesture.y)>Math.abs(e.clientX-gesture.x)){release();return;}
    if(Math.abs(e.clientX-gesture.x)>5){
      gesture.dragged=true;
    }
    lastX=e.clientX;if(!frame&&sample)frame=requestAnimationFrame(draw);
  });
  dock.addEventListener('pointerup',e=>{
    if(!gesture||e.pointerId!==gesture.id)return;
    const dragged=gesture.dragged,rect=dock.getBoundingClientRect(),a=nearest(e.clientX);
    release();
    if(dragged){ignoreClick=performance.now()+450;if(e.clientY>=rect.top-18&&e.clientY<=rect.bottom+18)location.hash=a.hash;}
  });
  dock.addEventListener('click',e=>{if(e.detail&&performance.now()<ignoreClick){e.preventDefault();e.stopPropagation();}},true);
  dock.addEventListener('dragstart',e=>e.preventDefault());
  dock.addEventListener('pointercancel',release);
  dock.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)release();});
  dock.addEventListener('contextmenu',e=>{if(gesture)e.preventDefault();});
}
export function updateDock(html,route,unread){
  if(!dock){mount();dock.innerHTML=html;lens=document.createElement('div');lens.className='dock-lens';lens.setAttribute('aria-hidden','true');
    canvas=document.createElement('canvas');lens.append(canvas);dock.append(lens);}
  for(const a of links()){
    a.draggable=false;
    const current=a.hash==='#'+route;if(current){a.setAttribute('aria-current','page');active=a;}else a.removeAttribute('aria-current');
    if(a.hash==='#tasks'){
      let dot=a.querySelector('.nav-unread');
      if(unread&&!dot){dot=document.createElement('i');dot.className='nav-unread';dot.setAttribute('aria-hidden','true');a.append(dot);}
      if(!unread)dot?.remove();
      if(unread)a.setAttribute('aria-label','Задачи, есть новые уведомления');else a.removeAttribute('aria-label');
    }
  }
  if(mobile.matches&&!studio){studio=new Image();studio.src='./assets/studio.webp';}
  if(!gesture)idle();
}
export function clearDock(){if(dock){release();dock.remove();dock=null;lens=null;canvas=null;active=null;}}
window.addEventListener('resize',()=>{release();idle();},{passive:true});
window.addEventListener('blur',release);
