(()=>{
 const {request,add,explain,api}=window.ML;
 const $=s=>document.querySelector(s);
 const group=$('.account-group');
 const create=(parent,tag,cls,text='')=>{const el=add(parent,tag,text);el.className=cls;return el};
 function avatar(el,id){
  if(!id)return;
  const img=new Image();img.alt='';img.className='member-avatar';
  img.src=api+'/avatar?id='+encodeURIComponent(id);
  img.onerror=()=>img.remove();el.prepend(img);
 }
 async function compress(file,square=false){
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>15*1024*1024)throw Error('请选 15 MB 内的 JPG、PNG 或 WebP 图片');
  let bitmap;
  try{bitmap=await createImageBitmap(file)}catch{throw Error('图片读取失败，请换一张图片')}
  try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   const {width:w,height:h}=bitmap;
   const sw=square?Math.min(w,h):w,sh=square?sw:h;
   let scale=Math.min(1,(square?320:1280)/Math.max(sw,sh));
   for(let i=0;i<8;i++){
    canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,(w-sw)/2,(h-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
    const encoded=canvas.toDataURL('image/jpeg',.83).split(',')[1];
    if(encoded?.length<=(square?120000:330000))return encoded;
    scale*=.8;
   }
   throw Error('图片太大，请换一张图片');
  }finally{bitmap.close()}
 }
 const bell=document.createElement('button');
 bell.id='inbox-bell';bell.hidden=true;bell.type='button';
 bell.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20q2 3 4 0M12 2v1"/></svg><span hidden></span>';
 group.before(bell);
 let current=null,seq=0,applied=false;
 function badge(n){
  bell.lastChild.textContent=n>99?'99+':n;
  bell.lastChild.hidden=!n;bell.setAttribute('aria-label','站内通知'+(n?'，'+n+' 条未读':''));
 }
 function myAvatar(id){
  current=id;
  for(const btn of document.querySelectorAll('.account-btn')){
   btn.querySelector('img')?.remove();avatar(btn,id);
  }
 }
 async function sync(){
  const version=++seq;
  bell.hidden=!ML.name;
  if(!ML.name){current=null;badge(0);return}
  try{
   const result=await request('/inbox',{});
   if(seq!==version)return;
   badge(result.unread);
   if(!applied&&result.school){applied=true;applySchool(result.school)}
   if(current!==result.avatar||!$('.account-btn img'))myAvatar(result.avatar);
  }catch{}
 }
 document.addEventListener('identity',sync);
 setInterval(()=>{if(!document.hidden&&ML.name)sync()},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ML.name)sync()});
 const kinds={comment:'回复了你的地点评论',reply:'回复了你的聊天消息',report:'收到新反馈',resolved:'反馈已处理',suggestion:'有新的地点推荐',live:'推荐地点已上线',rejected:'推荐地点未收录或已撤下'};
 bell.onclick=async()=>{
  if(!ML.name)return;
  const d=document.createElement('dialog');d.className='notice-box';
  d.innerHTML='<header><h2>站内通知</h2><button type="button" hidden>全部已读</button><button type="button" aria-label="关闭">×</button></header><p role="status">正在读取…</p><section></section>';
  const [read,close]=d.querySelectorAll('button'),status=d.querySelector('p'),feed=d.querySelector('section');
  close.onclick=()=>d.close();d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();
  try{
   const {items,unread}=await request('/inbox',{list:true});
   badge(unread);read.hidden=!unread;status.textContent=items.length?'':'暂时没有新通知';
   async function mark(opts){
    const result=await request('/inbox',opts);badge(result.unread);read.hidden=!result.unread;
   }
   read.onclick=async()=>{
    try{await mark({readThrough:items[0].id});for(const item of feed.children)item.classList.remove('unread')}
    catch(e){status.textContent=explain(e)}
   };
   for(const item of items){
    const row=create(feed,'button',item.seen?'':'unread');
    create(row,'strong','',item.kind==='reply'?item.label+' '+kinds.reply:kinds[item.kind]);
    if(item.kind!=='reply')create(row,'span','',item.label||'');
    create(row,'time','',new Date(item.created).toLocaleString('zh-CN',{dateStyle:'short',timeStyle:'short'}));
    row.onclick=async()=>{
     try{if(!item.seen)await mark({read:item.id})}catch(e){status.textContent=explain(e);return}
     d.close();
     if(item.kind==='suggestion'){document.querySelector('.account-btn').click();document.querySelector('#queue')?.previousElementSibling.scrollIntoView();return}
     const href=item.kind==='comment'?'./?place='+encodeURIComponent(item.place)+'#comment-'+item.ref:item.kind==='live'?'./?place=rec-'+item.ref:item.kind==='reply'?'./chat.html#message-'+item.ref:['report','resolved'].includes(item.kind)?'./feedback.html#report-'+item.ref:null;
     if(href){location.href=href;document.dispatchEvent(new Event('notice-target'))}
    };
   }
  }catch(e){status.textContent=explain(e)}
 };
 function applySchool(code){
  if(!code)return;
  try{localStorage.setItem('mlSchool',code)}catch{}
  document.dispatchEvent(new CustomEvent('my-school',{detail:code}));
 }
 function settings(panel,anchor){
  const block=document.createElement('div');block.className='profile-photo';
  block.innerHTML='<span></span><label>更换头像<input type="file" accept="image/jpeg,image/webp,image/png"></label><button type="button">移除头像</button><p role="status"></p>';
  anchor.after(block);
  const [preview,input,remove,status]=['span','input','button','p'].map(k=>block.querySelector(k));
  function draw(){preview.textContent=Array.from(ML.name||'?')[0];avatar(preview,current);remove.hidden=!current}
  draw();
  const onSync=()=>{if(!input.disabled)draw()};
  request('/inbox',{}).then(r=>{if(panel.open&&!input.disabled){current=r.avatar;onSync()}}).catch(()=>{});
  async function save(file){
   input.disabled=remove.disabled=true;status.textContent='正在保存…';
   try{
    const payload=file?{picture:await compress(file,true)}:{remove:true};
    const {avatar:id}=await request('/avatar',payload);
    ++seq;myAvatar(id);draw();status.textContent='已保存';
    ML.load();document.dispatchEvent(new Event('profile-change'));
   }catch(e){status.textContent=explain(e)}
   finally{input.value='';input.disabled=remove.disabled=false}
  }
  input.onchange=()=>{if(input.files[0])save(input.files[0])};
  remove.onclick=()=>save(null);
  const school=add(block,'div','');school.className='school-settings';
  school.innerHTML='<label>我的学校<select aria-label="我的学校"><option value="">未设置</option></select></label><label><input type="checkbox">在聊天室显示学校</label><small role="status"></small>';
  const pick=school.querySelector('select'),show=school.querySelector('input'),note=school.querySelector('small');
  for(const s of [{code:'BNTU',name:'白俄罗斯国立技术大学'},...window.minskCampuses])pick.add(new Option(s.code+' · '+s.name,s.code));
  let saved='',shared=false;
  function paint(){pick.value=saved;pick.disabled=false;show.checked=shared;show.disabled=!saved}
  pick.disabled=show.disabled=true;
  request('/inbox',{}).then(r=>{saved=r.school||'';shared=!!r.display;paint()}).catch(e=>note.textContent=explain(e));
  pick.onchange=show.onchange=async()=>{
   const code=pick.value,display=!!code&&show.checked;
   pick.disabled=show.disabled=true;note.textContent='正在保存…';
   try{
    await request('/school',{school:code,display});
    saved=code;shared=display;note.textContent='已保存';++seq;
    applied=true;applySchool(code||'BNTU');document.dispatchEvent(new Event('profile-change'));
   }catch(e){note.textContent=explain(e)}finally{paint()}
  };
  return block;
 }
 window.MLProfiles={avatar,compress,settings};
})();
