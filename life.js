(() => {
'use strict';
document.addEventListener('keydown',e=>{
 if(e.key==='Tab'||e.key==='Enter'||e.key===' ')document.documentElement.classList.add('keyboard-nav');
},true);
document.addEventListener('pointerdown',()=>document.documentElement.classList.remove('keyboard-nav'),true);
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const {add,request,explain}=window.ML;
const categories=['景点公园','游乐体验','购物','亚洲食品','咖啡与烘焙','中餐厅','餐厅','酒吧与夜店','运动体验','演出博物馆','按摩与放松','聚会娱乐','理发','生活服务'];
function options(select){
 for(const cat of categories)select.add(new Option(cat,cat));
}
all('.categories').forEach(options);
const dailyClaim=$('#daily-claim'),claimNotice=$('#claim-notice');
if(dailyClaim)dailyClaim.onclick=()=>ML.name?refreshWallet(true):account();
let walletSeq=0,claiming=false,claimTimer;
function showDaily(claimed=false){
 if(!dailyClaim)return;
 dailyClaim.hidden=!ML.name||ML.admin;
 dailyClaim.disabled=claimed;
 dailyClaim.querySelector('span').textContent=claimed?'今日已签到':'签到 +1 金币';
 claimNotice.textContent='';
}
const balance=$('.coin-count');
async function refreshWallet(claim=false){
 if(claiming&&ML.name&&!ML.admin)return;
 const seq=++walletSeq;
 if(!ML.name||ML.admin){
  balance.hidden=true;
  balance.textContent='';
  showDaily();
  return;
 }
 if(claim){
  claiming=true;
  dailyClaim.disabled=true;
  claimNotice.textContent='';
 }
 try{
  const info=await request(claim?'/checkin':'/wallet',{});
  if(seq!==walletSeq||!ML.name||ML.admin)return;
  balance.textContent=info.balance+' 金币';
  balance.hidden=false;
  showDaily(info.claimed);
  if(info.earned&&claimNotice){
   clearTimeout(claimTimer);
   claimNotice.textContent='已领取 1 金币';
   claimTimer=setTimeout(()=>{claimNotice.textContent=''},3000);
  }
 }catch(err){
  if(seq!==walletSeq)return;
  balance.hidden=true;
  if(dailyClaim){
   dailyClaim.disabled=false;
   if(claim)claimNotice.textContent=explain(err);
  }
 }finally{if(claim)claiming=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshWallet()});
function identity(){
 const name=ML.name;
 for(const el of all('.account-btn'))el.textContent=name||'登录 / 注册';
 for(const el of all('[data-gated]'))el.hidden=!name;
 for(const el of all('.auth-gate'))el.hidden=!!name;
 if(!ML.admin)$('#dashboard')?.close();
 if($('#listings')){
  $('#listing-form button[type=submit]').textContent=ML.admin?'免费发布':'发布 · 10 金币';
  $('.cost-info').textContent=ML.admin?'管理员免费发布':'每条 10 金币';
  readBoard();
 }
 refreshWallet();
}
async function passwordProof(name,password){
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('minsk-life-v1/'+name.toLowerCase()),iterations:600000},key,256);
 return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('');
}
function account(){
 if(ML.admin){openDashboard();return}
 const d=document.createElement('dialog');
 d.className='account-box';
 d.setAttribute('aria-label','账号');
 d.innerHTML=`<button class="close-auth" aria-label="关闭">×</button><h2></h2>
 <button class="rename-btn" hidden>修改用户名</button>
 <form method="post"><input aria-label="用户名" name="name" autocomplete="username" placeholder="用户名" required minlength="2" maxlength="16" autofocus>
 <input aria-label="密码" name="password" autocomplete="current-password" type="password" placeholder="密码" required minlength="8" maxlength="128">
 <p class="help">用户名 2–16 位，密码至少 8 位</p>
 <button type="submit">登录</button></form><button class="swap"></button><p role="alert"></p>`;
 document.body.append(d);
 const form=d.querySelector('form'), title=d.querySelector('h2'), swap=d.querySelector('.swap'), error=d.querySelector('[role=alert]');
 d.querySelector('.close-auth').onclick=()=>d.close();
 d.onclose=()=>d.remove();
 let register=false,renaming=false;
 const rename=d.querySelector('.rename-btn');
 const photo=ML.name?MLProfiles.settings(d,title):null;
 const redeem=add(d,'details','');redeem.className='redeem';
 rename.before(redeem);
 redeem.innerHTML='<summary>兑换金币</summary><form><input name="code" required maxlength="48" autocomplete="off" aria-label="金币兑换码" placeholder="输入兑换码"><button type="submit">兑换</button></form><p role="status"></p>';
 const claim=redeem.querySelector('form'),result=redeem.querySelector('p');
 claim.onsubmit=async e=>{
  e.preventDefault();
  const code=claim.elements.code.value.trim();
  if(!code){result.textContent='请输入兑换码';return}
  const submit=claim.querySelector('button');submit.disabled=true;result.textContent='兑换中…';
  try{
   const data=await request('/redeem',{code});
   result.textContent='已领取 '+data.amount+' 金币，余额 '+data.balance+' 金币';
   claim.reset();balance.textContent=data.balance+' 金币';balance.hidden=false;refreshWallet();
  }catch(err){result.textContent=explain(err);refreshWallet()}finally{submit.disabled=false}
 };

 rename.onclick=()=>{
  renaming=true;
  form.reset();
  refresh();
  form.elements.name.focus();
 };
 const refresh=()=>{
  error.textContent='';
  if(photo)photo.hidden=renaming;
  redeem.hidden=rename.hidden=!ML.name||renaming;
  form.elements.name.placeholder=renaming?'新用户名':'用户名';
  form.elements.password.placeholder=renaming?'当前密码':'密码';
  form.elements.name.setAttribute('aria-label',form.elements.name.placeholder);
  form.elements.password.setAttribute('aria-label',form.elements.password.placeholder);
  title.textContent=renaming?'修改用户名':ML.name|| (register?'注册账号':'登录 Minsk Life');
  form.hidden=!!ML.name&&!renaming;
  form.querySelector('.help').hidden=!register&&!renaming;
  if(renaming)form.querySelector('.help').textContent='改名后，其他设备请重新登录。';
  form.elements.password.autocomplete=register?'new-password':'current-password';
  form.querySelector('button').textContent=renaming?'保存新用户名':register?'注册并登录':'登录';
  swap.textContent=renaming?'取消':ML.name?'退出登录':register?'已有账号，去登录':'没有账号？注册';
 };
 swap.onclick=async()=>{
  if(renaming){renaming=false;form.reset();refresh();return}
  if(ML.name){
   try{await request('/signout',{})}catch{}
   ML.setUser('','');d.close();location.reload();return;
  }
  register=!register;refresh();
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  const name=form.elements.name.value.trim().normalize('NFKC');
  if((register||renaming)&&/admin|管理[员員]/iu.test(name.replace(/[-_]/g,''))){error.textContent='用户名不能包含 admin 或管理员';return}
  const owner=name.toLowerCase()==='victor';
  if((register||renaming)&&owner){error.textContent='用户名已被使用';return}
  const password=form.elements.password.value;
  if(!/^[\p{L}\p{N}_-]{2,16}$/u.test(name)){error.textContent='请使用 2–16 位中英文、数字、下划线或短横线';return}
  form.querySelector('button').disabled=swap.disabled=true;
  error.textContent='正在验证…';
  try{
   if(owner){
    await ML.loginOwner(password);
    d.close();
    return;
   }
   if(renaming){
    if(name===ML.name)throw Error('请输入不同的用户名');
    const [proof,newProof]=await Promise.all([passwordProof(ML.name,password),passwordProof(name,password)]);
    const result=await request('/rename',{name,proof,newProof});
    ML.setUser(ML.credential,result.name);
    localStorage.setItem('mlRenamed',crypto.randomUUID());
    d.close();
    ML.load();
    return;
   }
   const proof=await passwordProof(name,password);
   const result=await request(register?'/register':'/signin',{name,proof});
   ML.setUser(result.token,result.name); d.close();
  }catch(err){error.textContent=explain(err)}
  finally{form.querySelector('button').disabled=swap.disabled=false}
 };
 refresh();d.showModal();
}
balance.onclick=()=>{
 if(!ML.name||ML.admin)return;
 account();
 const voucher=$('.account-box .redeem');
 voucher.open=true;voucher.querySelector('input').focus();
};
all('.account-btn,.auth-gate').forEach(el=>el.onclick=account);
document.addEventListener('identity',identity);
document.addEventListener('profile-change',()=>{if($('#listings'))readBoard()});
const sig=$('#suggest-form');
if(sig)sig.onsubmit=async e=>{
 e.preventDefault();
 sig.querySelector('button').disabled=true;
 try{
  await request('/suggest',Object.fromEntries(new FormData(sig)));
  sig.reset();$('#suggest').open=false;$('#status').textContent='推荐已提交，审核通过后会出现在地点目录和地图。';
 }catch(err){$('#status').textContent=explain(err)}
 finally{sig.querySelector('button').disabled=false}
};
let section='',last=0,boardSeq=0;
async function readBoard(append=false){
 const seq=++boardSeq,feed=$('#listings'),status=$('#board-status');
 try{
  const result=await request('/listings?section='+encodeURIComponent(section)+(append?'&before='+last:''));
  if(seq!==boardSeq)return;
  status.replaceChildren();if(!append)feed.replaceChildren();
  for(const item of result.items){
   const row=add(feed,'article','');row.dataset.expires=item.created+2592000000;
   const meta=add(row,'header','');
   add(meta,'span',section);
   MLProfiles.avatar(add(meta,'strong',item.nickname),item.avatar);
   add(meta,'time',new Date(item.created).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric',year:'numeric'}));
   add(row,'h3',item.title);add(row,'small','剩余 '+Math.max(1,Math.ceil((item.created+2592000000-Date.now())/86400000))+' 天自动下架');
   add(row,'div',item.details);
   if(item.photo){
    const link=add(row,'a','');
    link.href=ML.api+'/listing-photo?id='+item.id;link.target='_blank';link.rel='noopener';
    const img=add(link,'img','');img.alt=item.title+'配图';img.src=link.href;img.loading='lazy';
   }
   const contact=add(row,'footer','');
   const info=add(contact,'section','');
   add(info,'small','联系方式');
   add(info,'span',item.contact);
   const copy=window.socialUI.button(contact,'copy','复制');
   copy.onclick=async()=>{
    try{
     await navigator.clipboard.writeText(item.contact);
     copy.lastChild.textContent='已复制';
     setTimeout(()=>copy.lastChild.textContent='复制',1800);
    }catch{copy.lastChild.textContent='请手动复制'}
   };
   if(ML.admin||item.nickname===ML.name){
    const verb=ML.admin?'删除':'撤下';
    const remove=window.socialUI.button(meta,'remove',verb+'信息',true);
    remove.onclick=async()=>{
     if(!await window.socialUI.confirmRemoval(verb+'这条信息？',item.nickname,item.title,verb))return;
     try{
      await request(ML.admin?'/admin':'/listings',ML.admin?{action:'removeListing',id:item.id}:{remove:item.id});
      readBoard();
     }catch(err){status.textContent=explain(err)}
    };
   }
  }
  last=result.items.at(-1)?.id||0;
  $('#board-more').hidden=!result.more;
  status.textContent='';
  $('#board-empty').hidden=!!feed.childElementCount;
  $('#board-empty strong').textContent='还没有'+section+'信息';
  $('#board-empty p').textContent=({'二手交易':'有闲置的教材、家具或电器？在这里给它们找个新主人。','租房':'找室友或转租时，记得写上地段、月租和入住日期。','求助':'写清具体问题和需要帮助的时间，不要公开敏感信息。','活动':'写明活动时间、集合地点、费用和报名方式。','拼车':'准备一起出发？写上路线、时间和剩余座位。'})[section];
 }catch(err){if(seq===boardSeq){status.textContent=explain(err);add(status,'button','重试').onclick=()=>readBoard(append)}}
}
if($('#listings')){
 const buttons=all('#sections button'), f=$('#listing-form');
 let photo='';
 const notice=$('#board-status'),send=f.querySelector('button[type=submit]');
 const picker=$('#picture');
 let seq=0;
 picker.onchange=async()=>{
  const n=++seq;
  const file=picker.files[0];
  photo='';

  const info=$('#filename');
  info.replaceChildren();notice.textContent='';
  if(!file){send.disabled=false;return}
  send.disabled=true;
  try{
   if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15*1024*1024)throw Error('请选择 15 MB 以内的 JPG、PNG 或 WebP 图片');
   const bitmap=await createImageBitmap(file);
   if(n!==seq){bitmap.close();return}
   const canvas=document.createElement('canvas');
   let scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
   for(let step=0;step<6;step++){
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    photo=canvas.toDataURL('image/jpeg',.80).split(',')[1];
    if(photo.length<330000)break;
    scale*=.72;
   }
   bitmap.close();
   if(!photo||photo.length>330000)throw Error('请换一张小一点的图片');
   add(info,'img','').src='data:image/jpeg;base64,'+photo;
   const cancel=add(info,'button','移除');cancel.type='button';
   cancel.onclick=()=>{picker.value='';photo='';info.replaceChildren()};
  }catch(e){if(n===seq){photo='';picker.value='';notice.textContent=explain(e)}}
  finally{if(n===seq)send.disabled=false}
 };
 f.onreset=()=>{$('#post-error').textContent='';seq++;photo='';$('#filename').replaceChildren();send.disabled=false};
 function change(index){
  section=buttons[index].textContent;
  buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  $('#publish summary').textContent='＋ 发布'+section;
  f.elements.details.placeholder=['物品状况、价格和取货区域','区域、租金、起租时间和租期','日期、出发地、目的地和人数','需要什么帮助、区域和截止时间','活动内容、日期、地点、费用和人数'][index];
  history.replaceState(null,'','#'+['market','rent','rides','help','events'][index]);
  $('#board-empty').hidden=true;
  $('#listings').replaceChildren();
  readBoard();
 }
 buttons.forEach((el,i)=>el.onclick=()=>{if(![f.elements.title,f.elements.details,f.elements.contact,picker].some(el=>el.value)||confirm('切换板块将清空未发布的信息，继续吗？')){f.reset();change(i)}});
 change(Math.max(0,['#market','#rent','#rides','#help','#events'].indexOf(location.hash)));
 const checkExpiry=()=>{if(!document.hidden&&all('#listings [data-expires]').some(r=>Number(r.dataset.expires)<=Date.now()))readBoard()};
 setInterval(checkExpiry,60000);document.addEventListener('visibilitychange',checkExpiry);
 $('#board-more').onclick=()=>readBoard(true);
 let publishKey='',previous='';
 f.addEventListener('reset',()=>{publishKey=previous=''});
 f.onsubmit=async e=>{
  e.preventDefault();
  if(send.disabled)return;
  const payload={section,picture:photo,...Object.fromEntries(new FormData(f))};
  if(!ML.admin&&!confirm('确认花费 10 金币发布这条信息？撤下不退还金币。'))return;
  const draft=JSON.stringify(payload);
  if(draft!==previous){publishKey=crypto.randomUUID();previous=draft}
  $('#post-error').textContent='';send.disabled=picker.disabled=true;
  buttons.forEach(b=>b.disabled=true);
  try{
   await request('/listings',{...payload,publishKey});
   f.reset();$('#publish').open=false;readBoard();
  }catch(err){$('#post-error').textContent=explain(err)}
  finally{refreshWallet();send.disabled=picker.disabled=false;buttons.forEach(b=>b.disabled=false)}
 };
}
let publicSeq=0;
async function updates(){
 const seq=++publicSeq;
 try{
  const data=await request('/updates');
  if(seq!==publicSeq)return;
  for(const pin of all('.pin')){
   pin.hidden=!data.pin;
   if(!data.pin){pin.replaceChildren();continue}
   if(pin.querySelector('span')?.textContent===data.pin)continue;
   pin.replaceChildren();
   add(pin,'strong','公告');
   add(pin,'span',data.pin);
  }
  if($('#pin-form')&&!$('#pin-form').dataset.dirty){
   $('#pin-form').elements.body.value=data.pin;
   $('#pin-form').elements.body.disabled=false;
   $('#pin-form button').disabled=false;
  }
  for(const row of data.edits||[]){
   const v=JSON.parse(row.body);
   const opt=document.querySelector('#reports')&&Array.from(document.querySelectorAll('option')).find(o=>o.value===row.place);
   if(opt)opt.textContent=v.title;
   if(row.place.startsWith('rec-')){const r=data.recs.find(x=>'rec-'+x.id===row.place);if(r)Object.assign(r,v)}
  }
  for(const rec of data.recs)document.dispatchEvent(new CustomEvent('approved',{detail:rec}));
  if($('#cards'))applyCommunity(data);
  if($('#reports')&&data.recs.length)ML.load();
 }catch(err){if($('#dashboard')&&ML.admin)$('#admin-status').textContent=explain(err)}
}
document.addEventListener('refresh-public',updates);
updates();
setInterval(()=>{if(!document.hidden)updates()},90000);
let userBefore=0,usersSeq=0;
async function members(append=false){
 const seq=++usersSeq,msg=$('#admin-status');
 if(!msg)return;
 try{
  const {items,more}=await request('/admin',{action:'users',search:$('#user-search').elements.search.value,before:append?userBefore:0});
  if(seq!==usersSeq||!ML.admin||!msg.isConnected)return;
  const feed=$('#users');
  if(!append)feed.replaceChildren();
  if(!items.length&&!append)add(feed,'p','没有匹配的注册用户。');
  for(const user of items){
   const row=add(feed,'article','');
   const line=add(row,'div','');
   line.className='member-line';
   const account=add(line,'div','');
   add(account,'strong',user.name);
   add(account,'small',user.banned?'已封号':'正常');
   add(line,'b',user.balance+' 金币');
   const edit=add(line,'button','修改金币');
   const toggle=add(line,'button',user.banned?'解封':'封号');
   toggle.className=user.banned?'restore':'ban';
   const counts='聊天 '+user.messages+' · 评论 '+user.comments+' · 信息 '+user.listings+' · 反馈 '+user.reports+' · 推荐 '+user.suggestions;
   add(row,'p',counts);
   edit.onclick=async()=>{
    const raw=prompt('设置 '+user.name+' 的金币总数（当前 '+user.balance+'）',String(user.balance));
    if(raw===null)return;
    const amount=Number(raw);
    if(!/^\d+$/.test(raw.trim())||!Number.isSafeInteger(amount)){alert('请输入非负整数');return}
    if(amount===user.balance||!confirm('确认修改 '+user.name+' 的余额？\n'+user.balance+' → '+amount+' 金币'))return;
    edit.disabled=true;
    try{
     await request('/admin',{action:'setCoins',id:user.id,confirmName:user.name,version:user.version,amount});
     msg.textContent=user.name+' 的余额已设为 '+amount+' 金币';
    }catch(err){alert(explain(err))}
    finally{edit.disabled=false;if(msg.isConnected)await members()}
   };
   toggle.onclick=async()=>{
    if(!confirm(user.banned?'解封 '+user.name+'？此前删除的内容不会恢复。':'确认封禁 '+user.name+' 并强制所有设备退出？\n'+counts+'\n包括聊天图片、评分及已发布的推荐地点，永久清除，无法恢复。'))return;
    toggle.disabled=true;
    try{
     await request('/admin',{action:user.banned?'unban':'ban',id:user.id,confirmName:user.name});
     msg.textContent=user.name+(user.banned?' 已解封':' 已封禁，发布内容已清除');
     await members();queue();
    }catch(err){toggle.disabled=false;alert(explain(err))}
   };
  }
  userBefore=items.at(-1)?.id;
  $('#user-more').hidden=!more;
 }catch(err){msg.textContent=explain(err)}
}
async function queue(){
 const feed=$('#queue');
 if(!feed)return;
 try{
  const items=await request('/admin',{action:'queue'});
  if(!ML.admin||!feed.isConnected)return;
  feed.replaceChildren();
  if(!items.length)add(feed,'p','暂时没有推荐地点。');
  for(const rec of items){
   const row=add(feed,'article','');
   const live=rec.state==='live';
   add(row,'strong',(live?'已发布 · ':'待审核 · ')+rec.title);
   if(live)add(row,'a',' 查看地点').href='./?place=rec-'+rec.id;
   else{
    const f=add(row,'form','');
    f.method='post';
    for(const [name,text] of Object.entries({title:'名称',category:'分类',address:'地址',description:'推荐理由',lat:'纬度，例如 53.92',lng:'经度，例如 27.59'})){
     const el=add(add(f,'label',text),name==='category'?'select':name==='description'?'textarea':'input','');
     el.name=name;el.required=true;
     if(name==='category')options(el);
     if(name==='lat'||name==='lng'){el.type='number';el.step='any'}
     el.value=rec[name]??'';
    }
    const link=add(f,'a','在地图核对位置');
    link.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(rec.address+', Минск');link.target='_blank';link.rel='noopener';
    add(f,'button','审核通过并发布');
    f.onsubmit=async e=>{
     e.preventDefault();
     const data=Object.fromEntries(new FormData(f));
     try{await request('/admin',{action:'approve',id:rec.id,...data,lat:Number(data.lat),lng:Number(data.lng)});queue()}
     catch(err){alert(explain(err))}
    };
   }
   add(row,'button',live?'撤下推荐':'拒绝推荐').onclick=async()=>{
    if(!confirm('确定移除这条推荐？'))return;
    try{await request('/admin',{action:'reject',id:rec.id});queue()}catch(err){alert(explain(err))}
   };
  }
 }catch(err){feed.textContent=explain(err)}
}
// Count each visible document once. Polls, dialogs and history restores are not page loads.
function visitorId(){
 let id=localStorage.getItem('mlVisitor');
 if(!id){
  id=crypto.randomUUID();
  localStorage.setItem('mlVisitor',id);
 }
 return id;
}
async function countView(){
 if(document.visibilityState!=='visible')return;
 document.removeEventListener('visibilitychange',countView);
 if(ML.admin)return;
 try{
  // Serialize first visits from tabs opened together in the same browser.
  const id=navigator.locks?await navigator.locks.request('mlVisitor',visitorId):visitorId();
  if(!ML.admin)await fetch(ML.api+'/view',{method:'POST',body:id,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true});
 }catch{/* Analytics never blocks the page. */}
}
document.addEventListener('ml-session',()=>{
 if(ML.admin)return;
 document.addEventListener('visibilitychange',countView);
 countView();
},{once:true});

function trafficPanel(panel){
 const section=panel.querySelector('.ml-stats');
 const status=section.querySelector('[role=status]');
 const refresh=section.querySelector('button');
 const fmt=n=>n==null?'—':n.toLocaleString('zh-CN');
 async function read(){
  refresh.disabled=true;
  status.textContent='正在读取统计…';
  try{
   const {days,total,uvSince}=await request('/admin',{action:'traffic'});
   if(!panel.open||!ML.admin)return;
   const today=days[0];
   const values=[today.views,today.visitors,today.registrations,total];
   section.querySelectorAll('dd').forEach((el,i)=>el.textContent=fmt(values[i]));
   const rows=section.querySelector('tbody');
   rows.replaceChildren();
   for(const item of days){
    const row=add(rows,'tr','');
    add(row,'th',item.day).scope='row';
    add(row,'td',fmt(item.views));
    add(row,'td',fmt(item.visitors));
    add(row,'td',fmt(item.registrations));
   }
   status.textContent='按明斯克时间统计 · '+today.day;
   section.querySelector('.stats-note').textContent='每次打开或刷新计一次浏览，同一浏览器每天计一位访客。'+(uvSince?'从 '+uvSince+' 起统计访客并排除已登录的 Victor，首日仅从功能上线时生效。':'')+'「—」表示没有历史数据。';
  }catch(e){status.textContent=explain(e)}
  finally{refresh.disabled=false}
 }
 refresh.onclick=read;
 read();
}
function openDashboard(){
 if(!ML.admin||$('#dashboard'))return;
 const panel=document.createElement('dialog');
 panel.id='dashboard';
 panel.setAttribute('aria-labelledby','panel-title');
 panel.innerHTML=`<header><h2 id="panel-title" tabindex="-1" autofocus>管理面板</h2>
 <button id="admin" type="button">退出登录</button>
 <button class="panel-close" aria-label="关闭管理面板">×</button></header>
 <p id="admin-status" role="status"></p>
<div class="admin-links"><a href="./">地点与评论</a><a href="./chat.html">聊天室</a><a href="./board.html">信息板</a><a href="./feedback.html">反馈</a></div>
<section class="ml-stats" aria-label="网站统计">
<div><h2>网站统计</h2><button type="button">刷新</button></div>
<p role="status"></p>
<dl><div><dt>今日浏览量</dt><dd>—</dd></div><div><dt>今日访客</dt><dd>—</dd></div><div><dt>今日注册</dt><dd>—</dd></div><div><dt>累计注册</dt><dd>—</dd></div></dl>
<details><summary>近 30 天每日数据</summary>
<p class="stats-note"></p>
<table><thead><tr><th>日期</th><th>浏览量</th><th>访客数</th><th>注册人数</th></tr></thead><tbody></tbody></table></details>
</section>
<h2>用户管理</h2>
<p>封号将强制退出并永久清除该账号发布的内容。解封不会恢复内容。</p>
<form id="user-search" method="post" class="compose"><input name="search" placeholder="搜索用户名" maxlength="20"><button>查询</button></form>
<div id="users"></div><button id="user-more" hidden>加载更多</button>
<h2>置顶公告</h2><form id="pin-form" method="post"><textarea disabled name="body" rows="2" maxlength="500" placeholder="仅首页可见，留空保存可撤下公告"></textarea><button disabled>保存公告</button><p role="status"></p></form>
<h2>地点推荐</h2><div id="queue"></div>
`;
 document.body.append(panel);
 window.setupManage(panel);
 panel.onclose=()=>panel.remove();
 panel.querySelector('.panel-close').onclick=()=>panel.close();
 $('#admin').onclick=async e=>{
  e.currentTarget.disabled=true;
  try{await ML.logoutOwner()}catch{}
 };
 panel.showModal();
 MLProfiles.settings(panel,panel.querySelector('header'));
 trafficPanel(panel);
 updates();
 const f=$('#pin-form');
 f.oninput=()=>f.dataset.dirty='1';
 f.onsubmit=async e=>{
  e.preventDefault();
  try{await request('/admin',{action:'pin',body:f.elements.body.value});f.querySelector('p').textContent='公告已保存';delete f.dataset.dirty;updates()}
  catch(err){f.querySelector('p').textContent=explain(err)}
 };
 $('#user-search').onsubmit=e=>{e.preventDefault();members()};
 $('#user-more').onclick=()=>members(true);
 members();queue();
}
})();

{
 const dock=document.createElement('div');
 dock.setAttribute('role','navigation');
 dock.setAttribute('aria-label','主导航');
 dock.className='dock';
 for(const [label,url,path] of [
 ['首页','./','M3 11 12 3l9 8v10h-7v-7h-4v7H3Z'],
 ['聊天室','./chat.html','M21 11a9 8 0 0 1-12 7.6L3 21l1.4-5.6A9 8 0 1 1 21 11Z'],
 ['信息板','./board.html','M3 4h18v16H3ZM7 9h10M7 14h6'],
 ['反馈','./feedback.html','M12 4H4v16h16v-8M10 11l9-9 3 3-9 9-4 1Z']]){
  const a=document.createElement('a');a.href=url;
  a.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="'+path+'"/></svg>'+label;
  dock.append(a);
 }
 document.body.append(dock);
 for(const a of dock.children){
  if(a.pathname===location.pathname.replace(/index[.]html$/,'')){
   a.classList.add('active');
   a.setAttribute('aria-current','page');
  }
 }
}
