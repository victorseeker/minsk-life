(()=>{
 const box=document.querySelector('#weekly');
 if(!box)return;
 const brands={kfcbelarus:'KFC',burgerkingbelarus:'Burger King',dodopizza_belarus:'Dodo Pizza'};
 const sites={kfcbelarus:'https://kfc.by/news/',burgerkingbelarus:'https://burger-king.by/',dodopizza_belarus:'https://dodopizza.by/minsk/bonusactions'};
 const body=box.querySelector('section'),headline=box.querySelector('summary small');
 const fmt=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const add=(el,tag,text)=>{const n=document.createElement(tag);n.textContent=text;el.append(n);return n};
 function link(el,label,url){const a=add(el,'a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
 let feed=[],web=[],failed=false,offset=0,busy=false,last=0;
 function draw(){
  const now=Date.now()+offset;
  const active=i=>i.expires>now&&(!i.start||i.start<=now);
  const fresh=c=>c.checked>0&&now-c.checked<86400000;
  const official=web.filter(fresh).flatMap(c=>c.items).filter(i=>active(i)&&Object.hasOwn(brands,i.brand)&&i.url.startsWith(new URL(sites[i.brand]).origin+'/'));
  const items=feed.filter(fresh).flatMap(c=>c.items).filter(i=>active(i)&&Object.hasOwn(brands,i.brand)&&/^\d+$/.test(i.id)).sort((a,b)=>b.start-a.start);
  const manual=MLStudio.deals.filter(active);
  const codes=new Set();
  body.replaceChildren();
  let count=0;
  function card(name,title,detail,code,url,heading){
   const key=name.split(' · ')[0]+'-'+(code||title).toLowerCase();
   if(codes.has(key))return;
   codes.add(key);
   if(!count++)headline.textContent=name.split(' · ')[0]+' · '+title;
   if(heading)add(body,'h4',heading);
   const row=add(body,'article','');add(row,'small',name);add(row,'h3',title);
   if(detail)add(row,'p',detail);
   const actions=add(row,'div','');
   if(code){
    const b=add(actions,'button','复制码 '+code);
    b.onclick=async()=>{try{await navigator.clipboard.writeText(code);b.textContent='已复制 '+code}catch{prompt('复制优惠码',code)}};
   }
   if(url)link(actions,'查看原文',url);
   return true;
  }
  for(const d of manual)card(d.brand+' · 至 '+fmt(d.expires),d.title,d.detail,d.code,d.url);
  for(const i of official)card(brands[i.brand]+' · 官网公告',i.title,i.detail,i.code,i.url);
  // Time-limited fallback from Dodo Minsk's terms checked on 2026-12-26.
  if(!web.some(c=>c.brand==='dodopizza_belarus'&&fresh(c))){
   const fallback=[
    ['2001','第二张披萨 3 BYN','12 月 24–27 日，11:00–23:00。限指定 30 / 35 厘米披萨，较低价的一张享优惠。','2026-12-24','2026-12-27'],
    ['WEEK','外卖披萨六折','至 12 月 31 日，每天 11:00–23:00。限指定 30 / 35 厘米披萨，不与其他优惠叠加。','2026-11-30','2026-12-31'],
    ['1002','周二第二张披萨免费','周二 11:00–23:00，限指定 30 / 35 厘米披萨。堂食、自取、外卖均可，外卖至少点两张。','2026-12-01','2026-12-29']
   ];
   for(const [code,title,text,from,to] of fallback){
    if(now>=Date.parse(from+'T00:00:00+03:00')&&now<Date.parse(to+'T23:00:00+03:00'))card('Dodo Pizza · 12 月 26 日核实',title,text,code,sites.dodopizza_belarus);
   }
  }
  let first=true;
  for(const i of items){
   if(card(brands[i.brand]+' · '+fmt(i.start)+' 发布',i.title,i.detail,i.code,'https://t.me/'+i.brand+'/'+i.id,first?'近期频道消息':''))first=false;
  }
  if(!count){
   headline.textContent='KFC · Burger King · Dodo Pizza';
   add(body,'p',failed?'暂时无法更新，请直接查看品牌官网。':'暂未收录新优惠，可直接查看品牌官网。');
  }
  const foot=add(body,'footer','');
  for(const [brand,name] of Object.entries(brands))link(foot,name,sites[brand]);
  const ok=feed.filter(c=>now-c.checked<6*3600000),online=web.filter(c=>!c.delayed&&now-c.checked<6*3600000);
  const stamp=ok.length?'频道 '+ok.length+'/3 · 最近同步 '+fmt(Math.max(...ok.map(c=>c.checked))):'频道待同步';
  add(body,'small',failed?'自动更新暂时不可用，请以品牌公告为准。':'每 4 小时检查 · 官网 '+online.length+'/3 · '+stamp+'（明斯克时间）');
  const pending=web.filter(c=>!online.includes(c)).map(c=>brands[c.brand]);
  if(pending.length)add(body,'small',pending.join('、')+' 官网暂未同步。活动时间、门店和使用条件以原文为准。');
  const channels=add(body,'footer','');
  for(const [brand,name] of Object.entries(brands))link(channels,name+' 频道','https://t.me/'+brand);
 }
 async function sync(){
  if(busy||Date.now()-last<60000)return;
  busy=true;
  try{const data=await ML.request('/offers');feed=data.channels;web=data.websites||[];offset=data.now-Date.now();failed=false;last=Date.now()}
  catch{failed=true}finally{busy=false;draw()}
 }
 document.addEventListener('studio-deals',draw);draw();sync();
 box.ontoggle=()=>{if(box.open){draw();sync()}};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setInterval(()=>{if(!document.hidden)sync()},900000);
})();
