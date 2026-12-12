(() => {
'use strict';
const api=location.origin==='http://127.0.0.1:8097' ? 'http://127.0.0.1:8797' : 'https://minsk-life-community.a851799314.workers.dev';
const $=selector=>document.querySelector(selector);
const form=$('.community > form, .community details form'), admin=$('#admin'), notice=$('#status');
const chat=$('#messages'), list=chat||$('#reports'), endpoint=chat?'/messages':'/reports';
const names=new Map();
let token=sessionStorage.getItem('mlAdmin')||'', cursor=0, revision=0, lastChat='';
function setAdmin(value){
 token=value;
 if(token) sessionStorage.setItem('mlAdmin',token);
 else sessionStorage.removeItem('mlAdmin');
 admin.hidden=!token;
 document.dispatchEvent(new Event('ml-session'));
}
async function request(path,body){
 const headers={};
 if(path==='/admin') headers.Authorization='Bearer '+token;
 if(body) headers['Content-Type']='application/json';
 const response=await fetch(api+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(response.status===401){
  setAdmin('');
  throw Error(path==='/login'?'账号或密码不正确':'登录已过期，请重新登录');
 }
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
function action(row,id,label,type){
 const button=add(row,'button',label);
 button.onclick=async()=>{
  if(['hide','removeMessage'].includes(type)&&!confirm('确定移除这条公开内容？'))return;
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
function render(item){
 const row=document.createElement('article');
 row.entry=item;
 const head=add(row,'header','');
 if(chat) add(head,'strong',item.nickname);
 else add(head,'b',item.resolved?'已处理':'待处理').className=item.resolved?'done':'';
 add(head,'time',new Date(item.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
 if(!chat) add(row,'a',names.get(item.place)||item.place).href='./?place='+encodeURIComponent(item.place);
 add(row,'div',chat?item.message:item.description);
 if(!chat)add(row,'p',item.category);
 if(token){
  if(chat)action(row,item.id,'删除消息','removeMessage');
  else{
   action(row,item.id,item.resolved?'重新打开':'标为已处理',item.resolved?'reopen':'resolve');
   action(row,item.id,'隐藏','hide');
  }
 }
 return row;
}
async function load(more=false){
 if(!list)return;
 const seq=++revision;
 try{
  const data=await request(endpoint+(more?'?before='+cursor:''));
  if(seq!==revision)return;
  const items=chat?data:data.items;
  if(chat){
   const signature=JSON.stringify([Boolean(token),items.map(item=>item.id)]);
   if(signature===lastChat && !notice.dataset.offline)return;
   lastChat=signature;
  }
  const scroll=list.scrollHeight-list.scrollTop-list.clientHeight<60;
  if(!more)list.replaceChildren();
  list.append(...items.map(render));
  if(!list.childElementCount)list.textContent=chat?'还没有消息，来打个招呼吧。':'还没有纠错记录。';
  if(chat){
   if(scroll)list.scrollTop=list.scrollHeight;
  }else{
   cursor=items.at(-1)?.id||0;
   $('#more').hidden=!data.more;
  }
  if(notice.dataset.offline){notice.textContent='';delete notice.dataset.offline}
 }catch(e){
  if(!list.childElementCount)list.textContent='暂时无法加载';
  notice.textContent=explain(e);notice.dataset.offline='1';
 }
}
if(list){
 if(chat){
  form.elements.nickname.value=localStorage.getItem('mlNickname')||'';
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
  if(Object.values(data).some(value=>!value.trim())){notice.textContent='请填写完整内容';return}
  const submit=form.querySelector('button');
  submit.disabled=true;
  try{
   await request(endpoint,data);
   if(chat){
    form.elements.message.value='';localStorage.setItem('mlNickname',data.nickname);
    notice.textContent='';list.scrollTop=list.scrollHeight;
   }else{
    form.reset();$('#new').open=false;notice.textContent='已公开提交，感谢纠错！';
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
 const submit=commentForm.querySelector('button');
 let place='', before=0, generation=0;
 const url=()=>'/comments?place='+encodeURIComponent(place);
 jump.onclick=()=>{area.scrollIntoView({block:'start'});commentForm.elements.message.focus({preventScroll:true})};
 function commentRow(item){
  const row=document.createElement('article');
  const header=add(row,'header','');
  add(header,'strong',item.nickname);
  add(header,'time',new Date(item.created).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',dateStyle:'short',timeStyle:'short'})+' · 明斯克');
  add(row,'p',item.message);
  if(token){
   const remove=add(row,'button','删除评论');
   remove.type='button';
   remove.onclick=async()=>{
    if(!confirm('确定删除这条评论？'))return;
    const version=generation;
    try{
     await request('/admin',{action:'removeComment',id:item.id});
     if(version===generation){row.remove();msg.textContent='评论已删除'}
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
  commentForm.elements.nickname.value=localStorage.getItem('mlNickname')||'';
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
  if(!body.nickname.trim()||!body.message.trim()){msg.textContent='请填写昵称和评论';return}
  const version=++generation;
  submit.disabled=true;
  more.disabled=true;
  msg.textContent='正在发布…';
  try{
   await request(url(),body);
   if(version!==generation)return;
   localStorage.setItem('mlNickname',body.nickname);
   commentForm.elements.message.value='';
   before=0;
   submit.disabled=false;
   msg.textContent='评论已发布';
   await readComments();
  }catch(e){
   if(version===generation){msg.textContent=explain(e);submit.disabled=more.disabled=false}
  }
 };
 document.addEventListener('place-open',openComments);
 note.addEventListener('close',()=>{generation++;place=''});
 if(note.open)openComments();
}

const signature=$('#signature');
const status=$('#admin-status');
const dialog=document.createElement('dialog');
dialog.id='admin-dialog';
dialog.setAttribute('aria-labelledby','login-heading');
dialog.innerHTML=`
 <button type="button" aria-label="关闭登录" class="dismiss-login">×</button>
 <h2 id="login-heading">管理员登录</h2>
 <form id="login" method="post">
  <input name="username" placeholder="管理员账号" aria-label="管理员账号" autocomplete="username" required autofocus>
  <input name="password" type="password" placeholder="密码" aria-label="密码" autocomplete="current-password" required>
  <button type="submit">登录</button>
  <p role="alert"></p>
 </form>`;
document.body.append(dialog);
const login=$('#login');
const error=login.querySelector('p');
const submit=login.querySelector('button');
let clicks=0, lastTap=0;
signature.onclick=()=>{
 const now=performance.now();
 clicks=now-lastTap<1200?clicks+1:1;
 lastTap=now;
 if(clicks<5)return;
 clicks=0;
 if(token){admin.focus();return}
 status.textContent='';
 dialog.showModal();
};
dialog.querySelector('.dismiss-login').onclick=()=>dialog.close();
dialog.onclose=()=>{login.reset();error.textContent=''};
admin.onclick=async()=>{
 admin.disabled=true;
 try{
  await request('/admin',{action:'logout'});
  setAdmin('');
  status.textContent='已退出登录';
 }catch(e){status.textContent=explain(e)}
 finally{admin.disabled=false}
 await load();
};
login.onsubmit=async event=>{
 event.preventDefault();
 if(submit.disabled)return;
 error.textContent='';
 submit.disabled=true;
 try{
  const data=await request('/login',Object.fromEntries(new FormData(login)));
  if(!dialog.open)return;
  setAdmin(data.token);
  dialog.close();
  status.textContent='已登录';
  if(list){await load();window.scrollTo(0,0)}
 }catch(e){if(dialog.open)error.textContent=explain(e)}
 finally{submit.disabled=false}
};
async function start(){
 const saved=sessionStorage.getItem('mlAdmin')||'';
 token=saved;
 if(saved){
  try{await request('/admin',{action:'check'})}catch{setAdmin('')}
 }
 setAdmin(token);
 await load();
}
window.addEventListener('pageshow',event=>{
 if(event.persisted){status.textContent='';start()}
});
start();
})();
