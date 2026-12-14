(()=>{
 const box=document.querySelector('#weekly');
 if(!box)return;
 const brands={kfcbelarus:'KFC',burgerkingbelarus:'Burger King',dodopizza_belarus:'Dodo Pizza'};
 const body=box.querySelector('section'),headline=box.querySelector('summary small');
 const rule='https://dodopizza.by/minsk/bonusactions';
 const fmt=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const add=(el,tag,text)=>{const n=document.createElement(tag);n.textContent=text;el.append(n);return n};
 function link(el,label,url){const a=add(el,'a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
 let feed=[],failed=false,offset=0,busy=false,last=0;
 function draw(){
  const now=Date.now()+offset;
  const local=new Date(now+10800000),weekday=local.getUTCDay();
  body.replaceChildren();
  const deals=[];
  if(now<Date.parse('2026-12-31T23:00:00+03:00')){
   deals.push(['外卖披萨六折','每天 11:00–23:00，至 12 月 31 日。限指定 30 / 35 厘米披萨，不含拼盘、迷你、加料等，不与其他优惠叠加。','WEEK']);
   if(now<Date.parse('2026-12-29T23:00:00+03:00')){
    const tue=['周二第二张披萨免费','每周二 11:00–23:00，限指定 30 / 35 厘米披萨。堂食、自取、外卖均可，外卖至少点两张。','1002'];
    if(weekday===2&&local.getUTCHours()<23)deals.unshift(tue);else deals.push(tue);
   }
  }
  const items=feed.flatMap(c=>c.items).filter(i=>i.expires>now&&Object.hasOwn(brands,i.brand)&&/^\d+$/.test(i.id)).sort((a,b)=>b.start-a.start);
  headline.textContent=deals.length?'Dodo Pizza · '+deals[0][0]:items.length?brands[items[0].brand]+' · '+items[0].title:'KFC · Burger King · Dodo Pizza';
  function card(name,title,detail,code,url){
   const row=add(body,'article','');add(row,'small',name);add(row,'h3',title);
   if(detail)add(row,'p',detail);
   const actions=add(row,'div','');
   if(code){
    const b=add(actions,'button','复制码 '+code);
    b.onclick=async()=>{try{await navigator.clipboard.writeText(code);b.textContent='已复制 '+code}catch{prompt('复制优惠码',code)}};
   }
   if(url)link(actions,'查看原文',url);
  }
  const manual=MLStudio.deals.filter(d=>d.expires>now);
  if(manual.length)headline.textContent=manual[0].brand+' · '+manual[0].title;
  for(const d of manual)card(d.brand+' · 至 '+fmt(d.expires),d.title,d.detail,d.code,d.url);
  for(const [name,text,code] of deals)card('Dodo Pizza · 明斯克时间',name,text,code,rule);
  if(items.length){
   add(body,'h4','近期消息');add(body,'p','来自品牌官方频道，按发布时间展示。优惠是否仍有效、参与门店和使用条件请看原文。');
   for(const i of items)card(brands[i.brand]+' · '+fmt(i.start)+' 发布',i.title,i.detail,i.code,'https://t.me/'+i.brand+'/'+i.id);
  }else if(!deals.length&&!manual.length)add(body,'p','暂未发现新优惠，可以直接查看品牌官方频道。');
  const foot=add(body,'footer','');
  for(const [brand,name] of Object.entries(brands))link(foot,name,'https://t.me/'+brand);
  const ok=feed.filter(c=>now-c.checked<6*3600000);
  add(body,'small',failed?'自动更新暂时不可用，请查看官方频道。':ok.length===3?'每 4 小时检查 · 最近同步 '+fmt(Math.max(...ok.map(c=>c.checked))):'部分频道待同步，点击品牌查看原文。');
 }
 async function sync(){
  if(busy||Date.now()-last<60000)return;
  busy=true;
  try{const data=await ML.request('/offers');feed=data.channels;offset=data.now-Date.now();failed=false;last=Date.now()}
  catch{failed=true}finally{busy=false;draw()}
 }
 document.addEventListener('studio-deals',draw);draw();sync();
 box.ontoggle=()=>{if(box.open){draw();sync()}};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setInterval(()=>{if(!document.hidden)sync()},900000);
})();
