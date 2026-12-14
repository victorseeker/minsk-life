window.setupManage=panel=>{
 const {request,add,explain}=ML;
 const box=document.createElement('div');box.className='manage-tools';
 panel.querySelector('#admin-status').after(box);
 MLStudio.controls(box);
 const vouchers=add(box,'details','');vouchers.className='vouchers';
 vouchers.innerHTML=`<summary>金币兑换码</summary>
 <form><label>自定义兑换码<input name="code" placeholder="输入要分享的兑换码" required maxlength="48" autocomplete="off"></label>
 <div class="code-fields"><label>金币数量<input type="number" min="1" step="1" name="amount" inputmode="numeric" placeholder="10" required></label>
 <label>有效期<select name="days"><option value="1">1 天</option><option value="7" selected>7 天</option><option value="30">30 天</option></select></label></div>
 <small>从创建时起算，每个账号限领一次。仅管理员可见此列表。</small>
 <button type="submit">创建兑换码</button><p role="status"></p></form>`;
 const create=vouchers.querySelector('form'),info=create.querySelector('p'),list=add(vouchers,'div',''),more=add(vouchers,'button','查看更多');
 const date=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
 let cursor=0,sequence=0;
 async function refreshCodes(append=false){
  const ticket=++sequence;more.hidden=true;
  if(!append)list.textContent='读取中…';
  try{
   const result=await admin({action:'vouchers',before:append?cursor:undefined});
   if(ticket!==sequence)return;
   if(!append)list.replaceChildren();
   if(!result.items.length&&!append)add(list,'small','还没有创建兑换码');
   for(const item of result.items){
    cursor=item.id;
    const row=add(list,'article',''),live=!item.stopped&&item.expires>result.now;
    add(row,'strong',item.code);
    add(row,'small',item.amount+' 金币 · '+item.claims+' 人已领取 · '+(item.stopped?'已停用':live?'有效':'已过期'));
    add(row,'small','明斯克时间 '+date(item.expires)+' 到期');
    if(!live)continue;
    const copy=add(row,'button','复制兑换码'),stop=add(row,'button','停用');
    copy.onclick=async()=>{
     try{await navigator.clipboard.writeText(item.code);copy.textContent='已复制'}catch{prompt('请复制兑换码',item.code)}
    };
    stop.onclick=async()=>{
     if(!confirm('停用「'+item.code+'」？已领取的金币将保留。'))return;
     stop.disabled=true;
     try{await admin({action:'stopVoucher',id:item.id});refreshCodes()}catch(e){stop.disabled=false;info.textContent=explain(e)}
    };
   }
   more.hidden=!result.more;
  }catch(e){list.textContent=explain(e);add(list,'button','重试').onclick=()=>refreshCodes()}
 }
 vouchers.ontoggle=()=>{if(vouchers.open)refreshCodes()};
 more.onclick=()=>refreshCodes(true);
 create.onsubmit=async e=>{
  e.preventDefault();
  const code=create.elements.code.value.trim().normalize('NFKC').toUpperCase(),amount=Number(create.elements.amount.value),days=Number(create.elements.days.value);
  if(!/^[\p{L}\p{N}_-]{1,48}$/u.test(code)){info.textContent='请用中英文、数字、短横线或下划线，最多 48 位';return}
  if(!Number.isSafeInteger(amount)||amount<=0){info.textContent='请输入正整数';return}
  const btn=create.querySelector('button');btn.disabled=true;info.textContent='创建中…';
  try{
   const r=await admin({action:'createVoucher',code,amount,days});
   info.textContent='已创建 '+r.code+' · 每人 '+amount+' 金币';create.reset();refreshCodes();
  }catch(e){info.textContent=explain(e)}finally{btn.disabled=false}
 };
 const flags=add(box,'details',''),summary=add(flags,'summary','举报处理'),inbox=add(flags,'div','');
 const admin=payload=>request('/admin',payload);
 async function readFlags(){
  inbox.textContent='读取中…';
  try{
   const rows=await admin({action:'flags'});
   summary.textContent='举报处理 · '+rows.length;
   inbox.replaceChildren();
   if(!rows.length)add(inbox,'p','暂无待处理举报');
   for(const r of rows){
    const article=add(inbox,'article','');
    add(article,'b',(r.kind==='message'?'聊天':'地点评论')+' · '+r.author);
    add(article,'p',r.message);add(article,'small',r.reporter+' 举报 · '+r.reason);
    for(const [label,action,id] of [['标为已处理','resolveFlag',r.id],['删除原文',r.kind==='message'?'removeMessage':'removeComment',r.target]]){
     const b=add(article,'button',label);b.onclick=async()=>{
      if(action!=='resolveFlag'&&!confirm('确认删除这条内容？'))return;
      b.disabled=true;
      try{await admin({action,id});await readFlags();ML.load?.()}catch(e){b.disabled=false;add(article,'p',explain(e))}
     };
    }
   }
  }catch(e){inbox.textContent=explain(e);add(inbox,'button','重新加载').onclick=readFlags}
 }
 flags.ontoggle=()=>{if(flags.open)readFlags()};readFlags();
 if(!document.querySelector('#cards')){
  add(box,'a','添加或编辑地点 ↗').href='./?manage=places';return;
 }
 const section=add(box,'details','');add(section,'summary','添加或编辑地点');
 const pick=add(section,'select','');pick.setAttribute('aria-label','选择要编辑的地点');
 function options(id){
  pick.replaceChildren(new Option('＋ 新增地点',''));
  for(const [key,n] of notesByPlaceId)if(key!=='bntu'&&n)pick.add(new Option(n.title,key));
  pick.value=id;
 }
 const f=add(section,'form','');
 const fields=[['title','名称',100],['category','分类'],['address','地址',180],['lat','纬度',0],['lng','经度',0],['description','简介',480],['activities','详情',600],['price','价格',300]];
 for(const [key,label,max] of fields){
  const el=add(add(f,'label',label),key==='category'?'select':max>200?'textarea':'input','');
  el.name=key;el.required=key!=='activities';
  if(max)el.maxLength=max;
  if(max===0){el.type='number';el.step='any'}
  if(key==='category')for(const name of placeCategories)el.add(new Option(name,name));
 }
 const save=add(f,'button','保存并发布'),status=add(section,'p','');
 status.setAttribute('role','status');
 add(section,'small','营业时间请在地点详情中设置。更换坐标后需重新核算学校和地铁距离。');
 let revision=0;
 function fill(){
  const n=notesByPlaceId.get(pick.value),p=n&&placesByTitle.get(n.title).points[0];
  revision=n?.revision||0;
  const data={...n,lat:p?.coordinates[0],lng:p?.coordinates[1],description:n?.summary};
  for(const [key] of fields)f.elements[key].value=data[key]??(key==='category'?placeCategories[0]:'');
  status.textContent='';
 }
 options('');pick.onchange=fill;fill();
 f.onsubmit=async ev=>{
  ev.preventDefault();
  const data=Object.fromEntries(new FormData(f));
  if(!confirm('确认发布「'+data.title+'」？'))return;
  save.disabled=true;
  try{
   const r=await admin({...data,action:'savePlace',id:pick.value,revision,lat:Number(data.lat),lng:Number(data.lng)});
   status.textContent='已保存，正在更新目录…';
   try{const updated=await request('/updates');MLStudio.apply(updated.settings);applyCommunity(updated);MLStudio.catalog();options(r.id);fill();status.textContent='已发布到目录和地图'}
   catch{status.textContent='已保存，请刷新页面查看'}
  }catch(e){status.textContent=explain(e)}finally{save.disabled=false}
 };
 const update=()=>{if(!panel.isConnected)return;options(pick.value)};
 document.addEventListener('catalog-change',update);panel.addEventListener('close',()=>document.removeEventListener('catalog-change',update),{once:true});
 if(location.search.includes('manage=places'))section.open=true;
};
if(location.search.includes('manage=places')&&ML.admin)document.querySelector('.account-btn')?.click();
