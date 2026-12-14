(() => {
'use strict';
const api=location.origin==='http://127.0.0.1:8097' ? 'http://127.0.0.1:8797' : 'https://minsk-life-community.a851799314.workers.dev';
const $=selector=>document.querySelector(selector);
const form=$('.community > form, .community details form'), notice=$('#status');
const chat=$('#messages'), list=chat||$('#reports'), endpoint=chat?'/messages':'/reports';
const names=new Map();
document.addEventListener('approved',event=>{
 if(!$('#reports'))return;
 const id='rec-'+event.detail.id;
 if(names.has(id))return;
 names.set(id,event.detail.title);
 form.elements.place.add(new Option(event.detail.title,id));
 if(new URLSearchParams(location.search).get('place')===id){form.elements.place.value=id;$('#new').open=true}
});
let memberName='';
function setUser(key,name){
 memberName=name;
 if(key)localStorage.setItem('mlUser',key);else localStorage.removeItem('mlUser');
 document.dispatchEvent(new Event('identity'));
}
const ownerKey='mlAdmin';
let token=localStorage.getItem(ownerKey)||'', cursor=0, revision=0;
function setAdmin(value){
 token=value;
 if(token)localStorage.setItem(ownerKey,token);
 else localStorage.removeItem(ownerKey);
 if(!token&&window.ML)document.dispatchEvent(new Event('identity'));
 document.dispatchEvent(new Event('ml-session'));
}
async function request(path,body){
 const headers={};
 const sentOwner=token;
 if(path==='/admin') headers.Authorization='Bearer '+token;
 else if((body||path.startsWith('/comments?'))&&path!=='/login'&&path!=='/signin'&&path!=='/register'){
  const key=token||localStorage.getItem('mlUser');
  if(key)headers['X-Member']=key;
 }
 if(body) headers['Content-Type']='application/json';
 const response=await fetch(api+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(response.status===401){
  if(['/signin','/login'].includes(path))throw Error('账号或密码不正确');
  if(sentOwner){
   if((headers.Authorization||headers['X-Member'])&&token===sentOwner&&localStorage.getItem(ownerKey)===sentOwner)setAdmin('');
  }else if(!token&&headers['X-Member']===localStorage.getItem('mlUser'))setUser('','');
  throw Error('登录已失效，请重新登录');
 }
 if(response.status===403)throw Error('账号已停用或没有操作权限');
 if(response.status===409||response.status===400){
  const details=await response.json().catch(()=>({}));
  const reason={CODE_EXISTS:'该兑换码已使用过，请换一个',BAD_CODE:'兑换码无效、已过期或已停用',ALREADY_CLAIMED:'你已经领取过这个兑换码了',BAD_PASSWORD:'当前密码不正确',CLOSED:'此功能暂时关闭',INVALID_SETTING:'请检查填写的内容或图片格式',STALE_SETTING:'设置已变更，请刷新后重试',PRICE_CHANGED:'发布费用已调整，请刷新后重新确认',INSUFFICIENT:'金币不足，发布需要 '+MLStudio.rules.cost+' 金币。',STALE_BALANCE:'余额已变化，请核对最新余额后再修改。',REMOVED:'该信息已被撤下，请重新填写。',RELOAD:'请刷新页面后再发布。'}[details.error];
  if(reason)throw Error(reason);
 }
 if(response.status===409)throw Error((path==='/register'||path==='/rename')?'用户名已被使用':path==='/messages'?'原消息已移除，请取消回复':'已有同名地点或记录已更新，请刷新');
 if(response.status===400)throw Error('请检查填写的信息，用户名不能使用保留名称');
 if(response.status===429) throw Error('操作太频繁，请稍后再试');
 if(!response.ok) throw Error('操作失败，请刷新后重试');
 return response.json();
}
const explain=e=>e.name==='Error'?e.message:'连接失败，请检查网络后重试';
function add(parent,tag,text){
 const el=document.createElement(tag);
 el.textContent=text;
 parent.append(el);
 return el;
}
function action(row,id,label,type,container=row){
 const button=add(container,'button',label);
 button.onclick=async()=>{
  if(type==='hide'&&!confirm('确定移除这条公开内容？'))return;
  button.disabled=true;
  try{
   await request('/admin',{action:type,id});
   if(type==='resolve'||type==='reopen'){
    row.replaceWith(render({...row.entry,resolved:Number(type==='resolve')}));
   }else row.remove();
   notice.textContent='操作已保存';
  }catch(e){notice.textContent=explain(e);button.disabled=false;alert(explain(e))}
 };
}
let reply=null;
function clearReply(){
 reply=null;
 $('#reply').hidden=true;
}
function attachReply(item){
 if(!window.ML.name){document.querySelector('.auth-gate').click();return}
 reply=item.id;
 const bar=$('#reply');
 bar.hidden=false;
 bar.textContent='回复 '+item.nickname+' · '+(item.message||'[图片]').slice(0,60);
 const cancel=add(bar,'button','取消');
 cancel.type='button';cancel.onclick=clearReply;
 form.elements.message.focus();
}
function flagControl(host,kind,item){
 if(!ML.name||token||item.nickname===ML.name)return;
 const btn=add(host,'button','举报');btn.className='flag-btn';btn.type='button';
 btn.onclick=()=>{
  const d=document.createElement('dialog');d.className='ml-modal flag-box';
  d.innerHTML='<form method="dialog"><button aria-label="关闭">×</button></form><h2>举报内容</h2><p></p><textarea aria-label="举报原因" maxlength="240" placeholder="请说明原因，仅管理员可见"></textarea><small role="status"></small><button type="button">提交举报</button>';
  d.querySelector('p').textContent=item.message.slice(0,80);
  document.body.append(d);d.onclose=()=>d.remove();d.showModal();
  const submit=d.lastElementChild,status=d.querySelector('small');
  submit.onclick=async()=>{
   const reason=d.querySelector('textarea').value.trim();
   if(!reason){status.textContent='请填写举报原因';return}
   submit.disabled=true;
   try{await request('/flag',{kind,id:item.id,reason});d.close();btn.textContent='已举报';btn.disabled=true}
   catch(err){status.textContent=explain(err);submit.disabled=false}
  }
 }
}
function chatControls(row,item,side){
 const {button,confirmRemoval}=window.socialUI;
 if(!token){
  button(side,'reply','回复 '+item.nickname,true).onclick=()=>attachReply(item);flagControl(row.querySelector('header')||side,'message',item);
  return;
 }
 const more=button(side,'more','消息操作',true);
 const menu=add(side,'div','');
 menu.className='bubble-menu';
 const native='showPopover' in menu;
 function closeMenu(){
  if(native)menu.hidePopover();
  else{menu.hidden=true;more.setAttribute('aria-expanded','false')}
 }
 function position(){
  const r=more.getBoundingClientRect();
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.left-42))+'px';
  menu.style.top=Math.max(8,r.bottom+menu.offsetHeight+8<innerHeight?r.bottom:r.top-menu.offsetHeight)+'px';
 }
 if(native){
  menu.setAttribute('popover','auto');
  more.popoverTargetElement=menu;
  menu.addEventListener('toggle',()=>{if(menu.matches(':popover-open'))position()});
 }else{
  closeMenu();
  more.onclick=()=>{
   if(!menu.hidden)return closeMenu();
   menu.hidden=false;more.setAttribute('aria-expanded','true');position();
  };
  side.addEventListener('focusout',e=>{if(!side.contains(e.relatedTarget))closeMenu()});
  side.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
 }
 button(menu,'reply','回复').onclick=()=>{closeMenu();attachReply(item)};
 const remove=button(menu,'remove','删除消息');
 remove.onclick=async()=>{
  closeMenu();
  if(!await confirmRemoval('删除这条消息？',item.nickname,item.message||'[图片]')||!token)return;
  more.disabled=true;
  try{
   await request('/admin',{action:'removeMessage',id:item.id});
   if(reply===item.id)clearReply();
   row.remove();notice.textContent='';
   await load();
  }catch(e){notice.textContent=explain(e);more.disabled=false}
 };
}
function render(item){
 const row=document.createElement('article');
 row.entry=item;
 row.id=(chat?'message-':'report-')+item.id;
 let stack=row;
 if(chat){
  const mine=token?item.isAdmin===1:!!(item.registered&&!item.isAdmin&&memberName&&item.nickname===memberName);
  row.classList.toggle('mine',mine);
  const avatar=add(row,'span',Array.from(item.nickname||'?')[0].toUpperCase());
  avatar.className='chat-avatar';avatar.setAttribute('aria-hidden','true');
  MLProfiles.avatar(avatar,item.avatar);
  stack=add(row,'section','');stack.className='chat-stack';
 }
 const head=add(stack,'header','');
 if(chat){
  const author=add(head,'strong',item.nickname+(item.registered?'':' · 游客'));
  if(item.school)add(author,'span',item.school).className='school-tag';
  if(item.isAdmin===1)add(author,'span','管理员').className='chat-admin-badge';
 }
 else add(head,'b',item.resolved?'已处理':'待处理').className=item.resolved?'done':'';
 add(head,'time',new Date(item.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
 if(!chat){
  if(item.place==='general')add(row,'strong','网站建议');
  else add(row,'a',names.get(item.place)||'地点反馈').href='./?place='+encodeURIComponent(item.place);
  if(item.author)add(row,'small',item.author);
 }
 let bubble,side;
 if(chat){
  side=add(stack,'div','');side.className='bubble-line';
  bubble=add(side,'div','');bubble.className='bubble';
 }
 if(chat&&item.reply)add(bubble,'blockquote',item.parentName?item.parentName+' · '+(item.parentText||'[图片]'):'原消息已移除');
 if(chat&&item.photo){
  const link=add(bubble,'a','');
  link.href=api+'/photo?id='+item.id;link.target='_blank';link.rel='noopener';
  const img=add(link,'img','');img.src=link.href;img.alt='聊天图片';img.loading='lazy';
 }
 if(chat){
  if(item.message)add(bubble,'div',item.message);
  chatControls(row,item,side);
 }else{
  add(row,'div',item.description);
  add(row,'p',item.category);
  if(token){
   action(row,item.id,item.resolved?'重新打开':'标为已处理',item.resolved?'reopen':'resolve');
   action(row,item.id,'隐藏','hide');
  }
 }
 return row;
}
let chatVersion=-1,olderBusy=false,chatRole=null;
const older=document.createElement('button');
older.type='button';older.id='older';older.textContent='加载更早消息';
async function previous(){
 if(olderBusy||!older.isConnected||older.hidden)return;
 const anchor=chat.querySelector('article');
 if(!anchor)return;
 olderBusy=true;older.disabled=true;
 try{
  const page=await request('/messages?paged=1&before='+anchor.entry.id);
  if(!anchor.isConnected)return;
  if(page.version!==chatVersion){await load();return}
  const y=anchor.getBoundingClientRect().top;
  anchor.before(...page.items.map(render));
  older.hidden=!page.more;
  chat.scrollTop+=anchor.getBoundingClientRect().top-y;
  older.textContent='加载更早消息';
 }catch{older.textContent='加载失败，点击重试'}
 finally{olderBusy=false;older.disabled=false}
}
older.onclick=previous;
chat?.addEventListener('scroll',()=>{if(chat.scrollTop<48)previous()});
function refreshChat(page){
 const latest=chat.querySelector('article:last-of-type');
 const atBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<65;
 const offset=latest?page.items.findIndex(item=>item.id===latest.entry.id):-1;
 if(offset<0||page.version!==chatVersion||chatRole!==window.ML.name){
  chatRole=window.ML.name;
  chatVersion=page.version;
  older.hidden=!page.more;
  chat.replaceChildren(older,...page.items.map(render));
  if(!page.items.length)add(chat,'p','还没有消息，来打个招呼吧。');
 }else{
  if(offset===page.items.length-1)return;
  chat.append(...page.items.slice(offset+1).map(render));
 }
 if(atBottom||!latest)chat.scrollTop=chat.scrollHeight;
}
async function load(more=false){
 if(!list)return;
 const seq=++revision;
 try{
  const data=await request(chat?'/messages?paged=1':endpoint+(more?'?before='+cursor:''));
  if(seq!==revision)return;
  if(chat)refreshChat(data);
  else{
   if(!more)list.replaceChildren();
   list.append(...data.items.map(render));
   if(!list.childElementCount)list.textContent='还没有反馈记录。';
   cursor=data.items.at(-1)?.id||0;
   $('#more').hidden=!data.more;
  }
  document.dispatchEvent(new Event('ml-loaded'));
  if(notice.dataset.offline){notice.textContent='';delete notice.dataset.offline}
 }catch(e){
  if(!list.childElementCount)list.textContent='暂时无法加载';
  notice.textContent=explain(e);notice.dataset.offline='1';const retry=add(notice,'button','重新加载');retry.onclick=()=>load();
 }
}
if(list){
 let target='';
 async function revealNotice(){
  const hash=location.hash.slice(1);
  if(!/^(message|report)-[0-9]+$/.test(hash)||hash===target||!list.childElementCount)return;
  target=hash;
  const id=Number(hash.split('-')[1]);
  while(!document.getElementById(hash)){
   const edge=chat?chat.querySelector('article')?.entry.id:cursor;
   if(!edge||edge<id||(chat?older:$('#more')).hidden)break;
   if(chat)await previous();else await load(true);
   if((chat?chat.querySelector('article')?.entry.id:cursor)===edge)break;
  }
  const row=document.getElementById(hash);
  if(row){row.scrollIntoView({block:'center'});row.classList.add('notified');setTimeout(()=>row.classList.remove('notified'),2400)}
  else notice.textContent='这条内容已不在列表中';
 }
 document.addEventListener('notice-target',()=>{target='';revealNotice()});
 window.addEventListener('hashchange',revealNotice);
 document.addEventListener('ml-loaded',revealNotice);
 if(chat){

  if('showPopover' in chat)chat.addEventListener('scroll',()=>chat.querySelector('.bubble-menu:popover-open')?.hidePopover());
  const input=form.elements.message;
  const resize=()=>{input.style.height='auto';input.style.height=Math.min(130,input.scrollHeight+2)+'px'};
  input.addEventListener('input',resize);
  input.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){
    e.preventDefault();if(!form.querySelector('.compose button').disabled)form.requestSubmit();
   }
  });
  setInterval(()=>{if(!document.hidden)load()},8000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 }else{
  const select=form.elements.place;
  for(const {id,title} of window.minskMapPlaces.entries){
   names.set(id,title);select.add(new Option(title,id));
  }
  const place=new URLSearchParams(location.search).get('place');
  if(names.has(place)){select.value=place;$('#new').open=true}
  $('#more').onclick=()=>load(true);
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(chat)data.reply=reply;
  if(chat?!data.message.trim():Object.values(data).some(value=>!value.trim())){notice.textContent='请填写完整内容';return}
  const submit=form.querySelector(chat?'.compose button':'button');
  submit.disabled=true;
  try{
   await request(endpoint,data);
   if(chat){
    form.elements.message.value='';form.elements.message.style.height='';clearReply();
    notice.textContent='';list.scrollTop=list.scrollHeight;
   }else{
    form.reset();$('#new').open=false;notice.textContent='已公开提交，感谢反馈！';
   }
   await load();
  }catch(e){notice.textContent=explain(e)}
  finally{submit.disabled=false}
 };
}

if($('#hours-editor')){
 const editor=$('#hours-editor'), fields=$('#week-fields'), note=$('#note-detail');
 const entry=$('#hours-edit-form'), message=$('#hours-error');
 const dayIndexes=[1,2,3,4,5,6,0];
 const inputs=[];
 let version=0;
 function refresh(){
  updateStatuses();
  const key=note.dataset.placeId;
  editor.hidden=!token||!key;
  if(note.open && notesByPlaceId.has(key))showSchedule(key,notesByPlaceId.get(key));
 }
 async function fetchHours(){
  const n=++version;
  try{
   const rows=await request('/hours');
   if(n!==version)return;
   for(const id of updatedHours.keys())applySchedule(id,null);
   for(const row of rows)applySchedule(row.place,row.week,row.updated);
   refresh();
  }catch{if(token)message.textContent='未能同步营业时间，请刷新后再编辑。'}
 }
 for(const i of dayIndexes){
  const label=add(fields,'label','周'+'日一二三四五六'[i]);
  const input=add(label,'input','');
  input.placeholder='休息';
  inputs[i]=input;
 }
 function fillWeek(){
  const week=window.minskHours[note.dataset.placeId];
  for(const i of dayIndexes)inputs[i].value=(week?.[i]||[]).map(([a,b])=>clockText(a)+'-'+clockText(b)).join(', ');
  message.textContent='';
 }
 editor.querySelector('summary').onclick=()=>{if(!editor.open)fillWeek()};
 $('#hours-repeat').onclick=()=>{for(const i of dayIndexes)inputs[i].value=inputs[1].value};
 function readDay(input){
  const text=input.value.trim().replaceAll('：',':');
  if(!text||text==='休息')return [];
  const slots=text.split(/[,，、]/);
  if(slots.length>4)throw Error('每天最多 4 段营业时间');
  return slots.map(slot=>{
   const m=slot.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d)$/);
   if(!m){input.focus();throw Error('时间格式请用 09:00-21:00，午夜写 00:00')}
   const a=Number(m[1])*60+Number(m[2]),b=Number(m[3])*60+Number(m[4]);
   if(a===b&&a!==0)throw Error('全天营业请填写 00:00-00:00');
   return [a,b];
  }).sort((a,b)=>a[0]-b[0]);
 }
 entry.onsubmit=async e=>{
  e.preventDefault();
  const key=note.dataset.placeId;
  try{
   const reset=e.submitter?.id==='hours-reset';
   if(reset&&!confirm('清除对这家店时间的修改，恢复站点原始资料？'))return;
   const week=reset?null:inputs.map(readDay);
   if(week&&!week.some(d=>d.length)&&!confirm('将此地点设为整周休息？'))return;
   version++;
   const result=await request('/admin',{action:'hours',place:key,week});
   applySchedule(key,week,result.updated);
   refresh();
   if(key===note.dataset.placeId){fillWeek();message.textContent=reset?'已恢复原始资料':'已保存，所有访客可见'}
  }catch(err){if(key===note.dataset.placeId)message.textContent=explain(err)}
 };
 document.addEventListener('place-open',()=>{editor.open=false;refresh()});
 document.addEventListener('ml-session',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!editor.open)fetchHours()});
 setInterval(()=>{if(!document.hidden&&!editor.open)fetchHours()},300000);
 refresh();
 fetchHours();
}
const commentForm=$('#comment-form');
if(commentForm){
 const area=$('#comments'), feed=$('#comment-list'), msg=$('#comment-status');
 const more=$('#more-comments'), note=$('#note-detail'), jump=$('#see-comments');
 const submit=commentForm.querySelector('[type=submit]');
 const picker=$('#comment-photo'),preview=$('#comment-preview');
 let photo='',upload=0;
 function resetPhoto(){
  ++upload;photo='';picker.value='';preview.hidden=true;preview.querySelector('img').removeAttribute('src');
 }
 commentForm.addEventListener('reset',resetPhoto);
 preview.querySelector('button').onclick=resetPhoto;
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  resetPhoto();
  const version=upload;
  submit.disabled=true;msg.textContent='正在处理图片…';
  try{
   const result=await MLProfiles.compress(file);
   if(version!==upload)return;
   photo=result;preview.hidden=false;preview.querySelector('img').src='data:image/jpeg;base64,'+photo;
   msg.textContent='';
  }catch(e){if(version===upload)msg.textContent=explain(e)}
  finally{if(version===upload)submit.disabled=false}
 };
 let place='', before=0, generation=0;
 const url=()=>'/comments?place='+encodeURIComponent(place);
 jump.onclick=()=>{area.scrollIntoView({block:'start'});commentForm.elements.message.focus({preventScroll:true})};
 let replying=null;
 const replyBar=document.createElement('div');
 replyBar.className='reply-note';
 const quote=add(replyBar,'span',''),cancel=add(replyBar,'button','取消回复');
 cancel.type='button';
 commentForm.prepend(replyBar);
 function setReply(item){
  replying=item;
  replyBar.hidden=!item;
  quote.textContent=item?'回复 '+item.nickname+' · '+item.message.slice(0,38):'';
  const stars=commentForm.querySelector('fieldset');
  stars.disabled=stars.hidden=!!item;
  submit.textContent=item?'发布回复':'发布评论';
 }
 cancel.onclick=()=>setReply(null);
 commentForm.addEventListener('reset',()=>setReply(null));
 function commentRow(item){
  const row=document.createElement('article');
  const header=add(row,'header','');
  MLProfiles.avatar(add(header,'strong',item.nickname+(item.registered?'':' · 游客')),item.avatar);
  if(item.stars)add(header,'b','★'.repeat(item.stars));
  add(header,'time',new Date(item.created).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',dateStyle:'short',timeStyle:'short'})+' · 明斯克');
  row.id='comment-'+item.id;
  if(item.parentName)add(row,'blockquote',item.parentName+' · '+item.parentText);
  add(row,'p',item.message);
  const tools=add(row,'div','');tools.className='review-actions';
  const like=add(tools,'button',''),respond=add(tools,'button','回复');
  function showLikes(state){
   like.setAttribute('aria-pressed',String(!!state.liked));
   like.textContent=(state.liked?'♥ 已赞':'♡ 赞')+(state.likes?' '+state.likes:'');
  }
  showLikes(item);
  like.onclick=async()=>{
   if(!ML.name)return $('.account-btn').click();
   like.disabled=true;
   try{showLikes(await request('/like',{id:item.id,liked:like.getAttribute('aria-pressed')!=='true'}))}
   catch(e){msg.textContent=explain(e)}finally{like.disabled=false}
  };
  respond.onclick=()=>{
   if(!ML.name)return $('.account-btn').click();
   setReply(item);jump.onclick();
  };
  flagControl(tools,'comment',item);
  if(item.photo){
   const link=add(row,'a','');link.target='_blank';link.rel='noopener';
   link.href=api+'/comment-photo?id='+item.id;
   const img=add(link,'img','');row.append(tools);img.alt='查看评论配图';img.loading='lazy';img.src=link.href;
  }
  if(token){
   const remove=add(row,'button','删除评论');
   remove.type='button';
   remove.onclick=async()=>{
    if(!confirm('确定删除这条评论？'))return;
    const version=generation;
    try{
     await request('/admin',{action:'removeComment',id:item.id});
     if(version===generation){row.remove();msg.textContent='评论已删除';document.dispatchEvent(new Event('refresh-public'))}
    }catch(e){if(version===generation)msg.textContent=explain(e)}
   };
  }
  return row;
 }
 async function readComments(append=false){
  const version=++generation;
  more.disabled=true;
  try{
   const data=await request(url()+(append?'&before='+before:''));
   if(version!==generation)return;
   if(!append)feed.replaceChildren();
   feed.append(...data.items.map(commentRow));
   before=data.items.at(-1)?.id||0;
   if(location.hash.startsWith('#comment-')){
    const target=document.getElementById(location.hash.slice(1));
    if(target){target.scrollIntoView({block:'center'});target.classList.add('highlight-review')}
   }
   more.hidden=!data.more;
   more.textContent='查看更多评论';
   msg.textContent=feed.childElementCount?'':'还没有评论，欢迎分享你的体验。';
  }catch(e){
   if(version!==generation)return;
   msg.textContent=explain(e);
   more.hidden=false;
   more.textContent='重新加载';
  }finally{if(version===generation)more.disabled=false}
 }
 more.onclick=()=>readComments(Boolean(before));
 function openComments(){
  generation++;
  place=note.dataset.placeId;
  area.hidden=jump.hidden=!place;
  feed.replaceChildren();
  more.hidden=true;
  before=0;
  commentForm.reset();

  submit.disabled=false;
  if(place){
   msg.textContent='正在读取评论…';
   readComments();
  }
 }
 commentForm.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled||!place)return;
  const body=Object.fromEntries(new FormData(commentForm));
  if(replying)body.reply=replying.id;
  body.stars=Number(body.stars)||null;
  if(photo)body.picture=photo;
  if(!body.message.trim()){msg.textContent='请填写评论';return}
  const version=++generation;
  submit.disabled=true;
  more.disabled=true;
  msg.textContent='正在发布…';
  try{
   await request(url(),body);
   if(version!==generation)return;
   commentForm.reset();document.dispatchEvent(new Event('refresh-public'));
   commentForm.elements.message.value='';
   before=0;
   submit.disabled=false;
   msg.textContent='评论已发布';
   await readComments();
  }catch(e){
   if(version===generation){msg.textContent=explain(e);submit.disabled=more.disabled=false}
  }
 };
 document.addEventListener('identity',()=>{if(note.open&&place)readComments()});
 document.addEventListener('place-open',openComments);
 document.addEventListener('profile-change',()=>{if(note.open&&place)readComments()});
 document.addEventListener('ml-session',()=>{if(note.open&&place)readComments()});
 note.addEventListener('close',()=>{generation++;place=''});
 if(note.open)openComments();
}

async function loginOwner(password){
 const data=await request('/login',{username:'Victor',password});
 setAdmin(data.token);
 showAdmin();
}
async function logoutOwner(){
 const ending=token;
 try{await request('/admin',{action:'logout'})}finally{
  if(localStorage.getItem(ownerKey)===ending)setAdmin('');
  location.reload();
 }
}
async function showAdmin(){
 document.dispatchEvent(new Event('identity'));
 await load();
}
document.addEventListener("identity",()=>{if(chat)load()});
document.addEventListener('profile-change',()=>{chatRole=null;if(chat)load()});
window.ML={loginOwner,logoutOwner,request,api,add,explain,get admin(){return !!token},get name(){return token?'Victor':memberName},get credential(){return token||localStorage.getItem('mlUser')||''},setUser,load};
async function start(){
 // Move an existing tab session only after the server confirms it.
 const legacy=sessionStorage.getItem(ownerKey);
 sessionStorage.removeItem(ownerKey);
 token=localStorage.getItem(ownerKey)||legacy||'';
 if(token){
  // Only an explicit 401 for this session invalidates it (handled in request).
  for(const button of document.querySelectorAll('.account-btn'))button.textContent='Victor';
  const restoring=token;
  try{
   await request('/admin',{action:'check'});
   if(restoring===legacy&&token===restoring&&!localStorage.getItem(ownerKey))localStorage.setItem(ownerKey,restoring);
  }catch{
   // Preserve the session during temporary outages. The server checks each action.
  }
 }
 token=localStorage.getItem(ownerKey)||'';
 document.dispatchEvent(new Event('ml-session'));
 if(!token&&localStorage.getItem('mlUser')){
  try{memberName=(await request('/me',{})).name}catch{memberName=''}
 }
 await showAdmin();
}
window.addEventListener('pageshow',event=>{if(event.persisted)start()});
window.addEventListener('storage',e=>{if(e.key===ownerKey||e.key===null||e.key==='mlUser'||e.key==='mlRenamed')location.reload()});
window.addEventListener('DOMContentLoaded',start,{once:true});
})();
