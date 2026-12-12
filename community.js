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
