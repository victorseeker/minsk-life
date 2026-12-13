(()=>{
 const random=document.querySelector('#surprise');
 let last='';
 random.onclick=()=>{
  const choices=Array.from(cards.children,c=>c.dataset.id);
  if(!choices.length)return;
  const pool=choices.length>1?choices.filter(id=>id!==last):choices;
  last=pool[Math.floor(Math.random()*pool.length)];
  openNote(notesByPlaceId.get(last));
 };
 const box=document.querySelector('#close-by');
 function distance(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((a[0]-b[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
 }
 function nearby(){
  const id=detail.dataset.placeId,points=mapData.entries.find(e=>e.id===id)?.points;
  box.replaceChildren();box.hidden=true;
  if(!points?.length)return;
  const options=[];
  for(const other of mapData.entries){
   if(other.id===id||!other.points.length||other.id==='bntu')continue;
   const n=notesByPlaceId.get(other.id);
   if(!n)continue;
   const meters=Math.min(...points.flatMap(a=>other.points.map(b=>distance(a.coordinates,b.coordinates))));
   if(meters<=5000)options.push({n,meters,id:other.id});
  }
  if(!options.length)return;
  box.hidden=false;
  const heading=document.createElement('h3');heading.textContent='附近地点';box.append(heading);
  for(const {n,meters,id} of options.sort((a,b)=>a.meters-b.meters).slice(0,3)){
   const link=document.createElement('a');link.href=placeLink(id);
   if(n.image){
    const img=new Image();img.loading='lazy';img.alt='';img.src=n.image.replace('/media/','/media/cards/');link.append(img);
   }
   const label=document.createElement('span');label.textContent=n.title;
   const dist=document.createElement('small');dist.textContent='直线 '+(meters<1000?Math.max(1,Math.round(meters))+' 米':(meters/1000).toFixed(1)+' 公里');
   link.append(label,dist);
   link.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openNote(n)}};
   box.append(link);
  }
 }
 document.addEventListener('place-open',nearby);
 if(detail.open)nearby();
 let start=null,dy=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function reset(){start=null;dy=0;detail.style.translate=''}
 detail.addEventListener('touchstart',e=>{
  reset();
  if(e.touches.length!==1||detail.scrollTop>0||e.target.closest('textarea,input,select,a,#comments')||viewer.open)return;
  start=e.touches[0];
 },{passive:true});
 detail.addEventListener('touchmove',e=>{
  if(!start)return;
  const t=e.touches[0],y=t.clientY-start.clientY,x=Math.abs(t.clientX-start.clientX);
  if(e.touches.length!==1||detail.scrollTop>0||x>Math.max(8,y*.85)||y<0){reset();return}
  if(y<8)return;
  if(e.cancelable)e.preventDefault();
  dy=y;if(!reduced.matches)detail.style.translate='0 '+Math.min(y*.65,200)+'px';
 },{passive:false});
 detail.addEventListener('touchend',()=>{
  const close=dy>92&&detail.scrollTop<=0;
  reset();if(close)detail.close();
 });
 detail.addEventListener('touchcancel',reset);
 detail.addEventListener('close',reset);
})();
