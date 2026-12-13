(()=>{
 const $=s=>document.querySelector(s);
 const add=(p,t,v)=>{const el=document.createElement(t);el.textContent=v;p.append(el);return el};
 const rank=$('#rankings');
 const list=rank.querySelector('ol'),scope=rank.querySelector('select');
 for(const name of placeCategories)scope.add(new Option(name,name));
 function draw(){
  list.replaceChildren();
  const sorted=[...scores.values()].filter(v=>{
   const n=notesByPlaceId.get(v.place);
   return n&&v.place!=='bntu'&&(!scope.value||scope.value===n.category)&&v.n>0;
  }).sort((a,b)=>b.avg-a.avg||b.n-a.n||a.place.localeCompare(b.place));
  rank.querySelector('p').textContent=sorted.length?'按均分排序，同分时评分人数多的优先。每人只计最近一次评分。':'还没有评分，去地点详情分享你的体验吧。';
  for(const [i,row] of sorted.entries()){
   const li=add(list,'li',''),a=add(li,'a','');
   a.href=placeLink(row.place);add(a,'b',String(i+1));add(a,'span',notesByPlaceId.get(row.place).title);
   add(a,'small','★ '+Number(row.avg).toFixed(1)+' · '+row.n+' 人');
   a.onclick=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();rank.close();openNote(notesByPlaceId.get(row.place))};
  }
 }
 scope.onchange=draw;
 $('#ranking-button').onclick=()=>{scope.value=selectedCategory==='全部'?'':selectedCategory;draw();rank.showModal()};
 document.addEventListener('scores-ready',()=>{if(rank.open)draw()});
 const metro=$('#metro'),money=$('#reference-cny');
 let exchange;
 function convert(){
  if(!detail.open||!exchange)return;
  const prices=$('#note-price').textContent;
  const units=Array.from(prices.matchAll(/(\d+(?:[.,]\d+)?)(?:\s*[–—~至-]\s*(\d+(?:[.,]\d+)?))?\s*BYN/gi));
  if(!units.length)return;
  const yuan=v=>(Number(v.replace(',','.'))*exchange.rate).toFixed(1);
  money.replaceChildren();
  const val=units.slice(0,4).map(m=>m[0]+' ≈ ¥'+yuan(m[1])+(m[2]?'–'+yuan(m[2]):''));
  add(money,'b',val.join('　'));
  const source=add(money,'a','白俄罗斯国家银行 · '+exchange.date+' 参考汇率');
  source.href='https://www.nbrb.by/statistics/rates/ratesdaily';source.target='_blank';source.rel='noopener';
  money.hidden=false;
 }
 function show(){
  metro.replaceChildren();metro.hidden=true;money.hidden=true;
  const id=detail.dataset.placeId,entry=window.mlRail?.places[id],dest=placesByTitle.get($('#note-title').textContent)?.points[0]?.coordinates;
  if(entry&&dest){
   const [i,meters,duration]=entry,[line,name,coords]=window.mlRail.stations[i];
   const tag=add(metro,'strong',line+' 号线');tag.dataset.line=line;
   add(metro,'b',name);
   const dist=meters>=1000?(meters/1000).toFixed(1)+' 公里':Math.max(10,Math.round(meters/10)*10)+' 米';
   add(metro,'p','从地铁站步行约 '+dist+' · '+formatTravelTime(duration)+(meters>2500?'，建议换乘公交或打车':''));
   const nav=add(metro,'a','地铁站到这里 ↗');
   nav.href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:coords.join(','),destination:dest.join(','),travelmode:'walking'});
   const transit=add(metro,'a','公共交通导航 ↗');
   transit.href='https://www.google.com/maps/dir/?api=1&destination='+dest.join(',')+'&travelmode=transit';
   for(const link of [nav,transit]){link.target='_blank';link.rel='noopener'}
   const credit=add(metro,'small','站点至地点的步行估算 · ');
   credit.append(externalLink('OSRM','https://routing.openstreetmap.de/'), ' · ', externalLink('© OpenStreetMap','https://www.openstreetmap.org/copyright'));
   metro.hidden=false;
  }
  if(!exchange&&/BYN/i.test($('#note-price').textContent)){
   ML.request('/exchange').then(r=>{exchange=r;convert()}).catch(()=>{});
  }else convert();
 }
 document.addEventListener('place-open',show);
 if(detail.open)show();
 window.bindZoom=(button,image,track)=>{
  let start=0,base=1,stopClick=0;
  const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  button.addEventListener('touchstart',e=>{
   if(e.touches.length!==2)return;
   e.preventDefault();start=distance(e.touches);base=image.offsetWidth/button.clientWidth;
  },{passive:false});
  button.addEventListener('touchmove',e=>{
   if(!start||e.touches.length!==2)return;
   e.preventDefault();
   const factor=Math.max(1,Math.min(4,base*distance(e.touches)/start));
   const r=button.getBoundingClientRect();
   const x=(e.touches[0].clientX+e.touches[1].clientX)/2-r.left,y=(e.touches[0].clientY+e.touches[1].clientY)/2-r.top;
   const ratio=factor*button.clientWidth/image.offsetWidth;
   const left=(button.scrollLeft+x)*ratio-x,top=(button.scrollTop+y)*ratio-y;
   button.style.setProperty('--scale',factor*100+'%');
   button.classList.toggle('zoomed',factor>1);button.setAttribute('aria-pressed',String(factor>1));
   track.classList.toggle('panning',factor>1);button.scrollTo(left,top);
  },{passive:false});
  const reset=()=>{if(start)stopClick=Date.now()+400;start=0};
  button.addEventListener('touchend',reset);button.addEventListener('touchcancel',reset);
  button.addEventListener('click',e=>{if(Date.now()<stopClick)e.stopImmediatePropagation()},true);
 };
})();
