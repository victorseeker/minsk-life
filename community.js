(() => {
'use strict';
const api=location.origin==='http://127.0.0.1:8097' ? 'http://127.0.0.1:8797' : 'https://minsk-life-community.a851799314.workers.dev';
const $=selector=>document.querySelector(selector);
const form=$('.community > form, .community details form'), admin=$('#admin'), notice=$('#status');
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
let token=sessionStorage.getItem('mlAdmin')||'', cursor=0, revision=0, lastChat='';
function setAdmin(value){
 token=value;
 if(token) sessionStorage.setItem('mlAdmin',token);
 else sessionStorage.removeItem('mlAdmin');
 admin.hidden=!token;
 if($('#dashboard')){$('#dashboard').hidden=!token;$('#login').hidden=!!token}
 if(!token&&window.ML)document.dispatchEvent(new Event('identity'));
 document.dispatchEvent(new Event('ml-session'));
}
async function request(path,body){
 const headers={};
 if(path==='/admin') headers.Authorization='Bearer '+token;
 else if(body&&path!=='/login'&&path!=='/signin'&&path!=='/register'){
  const key=token||localStorage.getItem('mlUser');
  if(key)headers['X-Member']=key;
 }
 if(body) headers['Content-Type']='application/json';
 const response=await fetch(api+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(response.status===401){
  if(['/signin','/login'].includes(path))throw Error('账号或密码不正确');
  if(path==='/admin'||token)setAdmin('');else setUser('','');
  throw Error('登录已失效，请重新登录');
 }
 if(response.status===403)throw Error('账号已停用或没有操作权限');
 if(response.status===409)throw Error(path==='/register'?'用户名已被使用':path==='/messages'?'原消息已移除，请取消回复':'已有同名地点或记录已更新，请刷新');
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
let reply=null, photo='';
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
if(chat){
 const picker=$('#picture');
 let seq=0;
 picker.onchange=async()=>{
  const n=++seq;
  const file=picker.files[0];
  photo='';
  const send=form.querySelector('.compose button');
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
}
function render(item){
 const row=document.createElement('article');
 row.entry=item;
 const head=add(row,'header','');
 if(chat) add(head,'strong',item.nickname+(item.registered?'':' · 游客'));
 else add(head,'b',item.resolved?'已处理':'待处理').className=item.resolved?'done':'';
 add(head,'time',new Date(item.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
 if(!chat){
  if(item.place==='general')add(row,'strong','网站建议');
  else add(row,'a',names.get(item.place)||'地点反馈').href='./?place='+encodeURIComponent(item.place);
  if(item.author)add(row,'small',item.author);
 }
 if(chat&&item.reply)add(row,'blockquote',item.parentName?item.parentName+' · '+(item.parentText||'[图片]'):'原消息已移除');
 if(chat&&item.photo){
  const link=add(row,'a','');
  link.href=api+'/photo?id='+item.id;link.target='_blank';link.rel='noopener';
  const img=add(link,'img','');img.src=link.href;img.alt='聊天图片';img.loading='lazy';
 }
 if(chat)add(row,'button','回复').onclick=()=>attachReply(item);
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
  if(!list.childElementCount)list.textContent=chat?'还没有消息，来打个招呼吧。':'还没有反馈记录。';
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
  if(chat){data.reply=reply;data.picture=photo}
  if(chat?(!data.message.trim()&&!photo):Object.values(data).some(value=>!value.trim())){notice.textContent='请填写完整内容';return}
  const submit=form.querySelector(chat?'.compose button':'button');
  submit.disabled=true;
  try{
   await request(endpoint,data);
   if(chat){
    form.elements.message.value='';clearReply();photo='';$('#picture').value='';$('#filename').replaceChildren();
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
 const submit=commentForm.querySelector('button');
 let place='', before=0, generation=0;
 const url=()=>'/comments?place='+encodeURIComponent(place);
 jump.onclick=()=>{area.scrollIntoView({block:'start'});commentForm.elements.message.focus({preventScroll:true})};
 function commentRow(item){
  const row=document.createElement('article');
  const header=add(row,'header','');
  add(header,'strong',item.nickname+(item.registered?'':' · 游客'));
  if(item.stars)add(header,'b','★'.repeat(item.stars));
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
  body.stars=Number(body.stars)||null;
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
 document.addEventListener('place-open',openComments);
 document.addEventListener('ml-session',()=>{if(note.open&&place)readComments()});
 note.addEventListener('close',()=>{generation++;place=''});
 if(note.open)openComments();
}

const login=$('#login');
const status=$('#admin-status');
const dashboard=$('#dashboard');
admin.onclick=async()=>{
 admin.disabled=true;
 try{await request('/admin',{action:'logout'})}catch{}
 setAdmin('');
 location.reload();
};
if(login)login.onsubmit=async event=>{
 event.preventDefault();
 const submit=login.querySelector('button'),error=login.querySelector('p');
 submit.disabled=true;
 try{
  const data=await request('/login',Object.fromEntries(new FormData(login)));
  setAdmin(data.token);login.reset();await showAdmin();
 }catch(e){error.textContent=explain(e)}
 finally{submit.disabled=false}
};
async function showAdmin(){
 if(login){
  login.hidden=Boolean(token);
  dashboard.hidden=!token;
 }
 document.dispatchEvent(new Event('identity'));
 await load();
}
window.ML={request,api,add,explain,get admin(){return !!token},get name(){return token?'Victor':memberName},get credential(){return token||localStorage.getItem('mlUser')||''},setUser,load};
async function start(){
 token=sessionStorage.getItem('mlAdmin')||'';
 if(token){
  try{await request('/admin',{action:'check'})}catch{setAdmin('')}
 }
 setAdmin(token);
 if(!token&&localStorage.getItem('mlUser')){
  try{memberName=(await request('/me',{})).name}catch{memberName=''}
 }
 await showAdmin();
}
window.addEventListener('pageshow',event=>{if(event.persisted)start()});
window.addEventListener('storage',e=>{if(e.key==='mlUser')location.reload()});
window.addEventListener('DOMContentLoaded',start,{once:true});
})();
