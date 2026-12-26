(()=>{
'use strict';
const {add,request,explain,api}=ML,$=s=>document.querySelector(s);
const home=!!$('#cards'),admin=data=>request('/admin',data);
const heroDefault=$('.hero-image img')?.cloneNode(),introDefault=$('meta[name=description]')?.content;
const baseIcons={...window.mapIcons},originals=new Map();
const baseSchool={code:'BNTU',name:'白俄罗斯国立技术大学',address:'просп. Независимости, 65',coordinates:home?mapData.entries.find(x=>x.id==='bntu').points[0].coordinates:[53.920828,27.592625]};
const defaults=[baseSchool,...(window.minskCampuses||[])];
const source=s=>s.startsWith('./media/')?s:api+'/studio-image?id='+s;
let state={},ready=false,signature='',needsRender=false;
const read=(key,otherwise)=>state[key]?.value??otherwise;
const schoolList=()=>defaults.map(s=>({...s})).concat(read('schools',[]).filter(v=>!defaults.some(s=>s.code===v.code))).map(s=>{
 const v=read('schools',[]).find(v=>v.code===s.code);
 if(!v)return s;
 if(s.coordinates&&v.lat===s.coordinates[0]&&v.lng===s.coordinates[1])return {...s,name:v.name,address:v.address};
 return {...v,custom:true,coordinates:[v.lat,v.lng],times:{},source:'https://yandex.by/maps/?pt='+v.lng+','+v.lat+'&z=17'};
});
const flags={register:true,board:true,chat:true,comments:true};
const rules={welcome:5,daily:1,cost:10};
function apply(data){
 if(!data)return;
 ready=true;
 for(const [k,v] of Object.entries(data))if(!state[k]||v.rev>=state[k].rev)state[k]=v;
 const next=JSON.stringify(Object.entries(state).map(([k,v])=>[k,v.rev]));
 if(next===signature)return;
 signature=next;
 Object.assign(rules,read('rules',{}));Object.assign(flags,read('switches',{}));
 const root=document.body;
 for(const k of Object.keys(flags))root.classList.toggle('no-'+k,!flags[k]);
 const unavailable=($('#messages')&&!flags.chat)||($('#listings')&&!flags.board);
 if(unavailable&&!$('.closed-area'))add($('main.community'),'p','暂时关闭，请稍后再来。').className='closed-area';
 if(!unavailable&&$('.closed-area'))location.reload();
 if($('#listing-form')&&!ML.admin){
  $('#listing-form button[type=submit]').textContent='发布 · '+rules.cost+' 金币';
  $('.cost-info').textContent='每条 '+rules.cost+' 金币';
 }
 const daily=$('#daily-claim');
 if(daily&&!daily.disabled)daily.querySelector('span').textContent='签到 +'+rules.daily+' 金币';
 const cats=read('categories',null);
 if(cats)for(const select of document.querySelectorAll('.categories,#dashboard select[name=category],#rankings select')){
  const saved=select.value,first=select.closest('#rankings')?[select.options[0]]:[];
  select.replaceChildren(...first,...cats.map(c=>new Option(c.name,c.name)));
  if([...select.options].some(o=>o.value===saved))select.value=saved;
 }
 for(const sel of document.querySelectorAll('.school-settings select')){
  const prev=sel.value;
  sel.replaceChildren(new Option('未设置',''),...schoolList().map(s=>new Option(s.code+' · '+s.name,s.code)));
  sel.value=prev;
 }
 if(!home)return;
 const site=read('site',{}),hero=$('.hero-image img');
 if(site.hero){hero.removeAttribute('srcset');hero.src=source(site.hero);hero.alt='Minsk Life'}
 else if(state.site){for(const k of ['src','srcset','alt'])hero.setAttribute(k,heroDefault.getAttribute(k))}
 if(!site.intro&&state.site){
  $('.studio-intro')?.remove();
  for(const el of document.querySelectorAll('meta[name=description],meta[property="og:description"]'))el.content=introDefault;
 }
 if(site.intro){
  for(const el of document.querySelectorAll('meta[name=description],meta[property="og:description"]'))el.content=site.intro;
  ($('.studio-intro')||add($('.hero-copy'),'p','')).className='studio-intro';
  $('.studio-intro').textContent=site.intro;
 }
 if(site.share)$('meta[property="og:image"]').content=source(site.share);
 MLStudio.deals=read('offers',[]);document.dispatchEvent(new Event('studio-deals'));
 if(cats){
  placeCategories.splice(0,placeCategories.length,...cats.map(c=>c.name));
  window.editedIcons=new Set();
  outingCategories.clear();
  for(const c of cats){
   mapIcons[c.name]=c.icon;
   if(baseIcons[c.name]!==c.icon)editedIcons.add(c.name);
   if(c.outing)outingCategories.add(c.name);
  }
  if(!placeCategories.includes(selectedCategory))selectedCategory='全部';
  buildFilters();
 }
 if(state.schools){
  let current=activeSchool.code;try{current=localStorage.getItem('mlSchool')||current}catch{}
  const updated=schoolList().map(s=>s.code==='BNTU'&&!s.custom?schools[0]:s);
  schools.splice(0,schools.length,...updated);activeSchool=schools.find(s=>s.code===current)||schools[0];
 }
 if(cats||state.schools){document.dispatchEvent(new Event('studio-map'));needsRender=true}
}
function gallery(note){
 return [note.image,...(note.gallery||[]).map(p=>p.image)].filter(Boolean);
}
function catalog(){
 for(const [key,s] of Object.entries(state)){
  if(!key.startsWith('gallery:'))continue;
  const id=key.slice(8),n=notesByPlaceId.get(id);
  if(!n||n.galleryRev===s.rev)continue;
  if(!originals.has(id))originals.set(id,[...(n.gallery||[])]);
  const [first,...rest]=s.value.map(source);
  n.image=first;n.gallery=rest.map(image=>originals.get(id).find(p=>p.image===image)||{image,description:n.title});
  n.galleryRev=s.rev;needsRender=true;
  if(detail.open&&detail.dataset.placeId===id&&!detail.querySelector('textarea')?.value)openNote(n);
 }
 if(needsRender){render();needsRender=false}
}
const icons={restaurant:'餐厅',chinese:'中餐',coffee:'咖啡',amusement:'游乐',stage:'演出',museum:'博物馆',bar:'酒吧',landmark:'建筑',outdoors:'自然',activity:'运动',wellness:'放松',shopping:'购物',services:'服务',groceries:'食品',hair:'理发',dice:'桌游',billiards:'台球',printer:'打印',phone:'手机',clinic:'医院',pharmacy:'药店',police:'警局',post:'邮局'};
function button(p,label,fn){
 const b=add(p,'button',label);b.type='button';b.onclick=fn;return b;
}
function field(p,label,v,max=60,type='text'){
 const input=add(add(p,'label',label),type==='textarea'?'textarea':'input','');
 if(type!=='textarea')input.type=type;
 if(type==='checkbox')input.checked=v;
 else{input.value=v??'';input.maxLength=max}
 if(type==='number')input.step='any';
 return input;
}
async function upload(file,key){
 if(!file?.type.startsWith('image/')||file.size>24000000)throw Error('请选择 24 MB 以内的图片');
 const pic=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  for(const [width,quality] of [[1600,.84],[1280,.76],[960,.7],[720,.64]]){
   const ratio=Math.min(1,width/Math.max(pic.width,pic.height));
   canvas.width=Math.max(1,Math.round(pic.width*ratio));canvas.height=Math.max(1,Math.round(pic.height*ratio));
   canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height);
   const blob=await new Promise(done=>canvas.toBlob(done,'image/webp',quality));
   if(!blob||blob.type!=='image/webp')throw Error('浏览器无法导出 WebP，请使用新版 Chrome');
   if(blob.size>360000)continue;
   const image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)});
   return (await admin({action:'upload',key,image})).id;
  }
  throw Error('图片太大，请选择较小的照片');
 }finally{pic.close()}
}
function controls(box){
 const controller=new AbortController();box.closest("dialog").addEventListener("close",()=>controller.abort(),{once:true});
 const tools=add(box,'div','');tools.className='studio';
 function section(label,draw){
  const d=add(tools,'details','');add(d,'summary',label);
  const area=add(d,'div','');area.className='studio-area';
  d.ontoggle=async()=>{
   if(!d.open)return;
   for(const other of tools.querySelectorAll('details[open]'))if(other!==d)other.open=false;
   if(d.dataset.loaded&&label!=='系统状态')return;
   area.replaceChildren();
   try{
    if((!ready||home&&label==='地点图片')&&label!=='系统状态'){
     area.textContent='正在读取设置…';
     const data=await request('/updates');apply(data.settings);
     if(!ready)throw Error('设置暂未载入，请刷新');
     if(home){applyCommunity(data);catalog()}
     area.replaceChildren();
    }
    draw(area);d.dataset.loaded='1';
   }catch(e){area.textContent=explain(e)}
  };
 }
 function save(p,key,get,label='保存设置'){
  let rev=state[key]?.rev||0;
  const b=button(p,label,async()=>{
   if(p.querySelector('input:invalid,textarea:invalid')){p.querySelector(':invalid').reportValidity();return}
   b.disabled=true;
   try{
    const v=get();if(v===undefined)return;
    if(!confirm('确认将修改发布到网站？'))return;
    msg.textContent='正在保存…';
    const r=await admin({action:'configure',key,value:v,rev});rev=r.rev;
    apply({[key]:{value:v,rev}});if(home)catalog();if(key==='schools')document.dispatchEvent(new Event('studio-schools'));
    msg.textContent='已保存 · 刷新页面可查看最新效果';
   }catch(e){msg.textContent=explain(e)}finally{b.disabled=false}
  });
  b.className='studio-save';
  const msg=add(p,'p','');msg.setAttribute('role','status');
 }
 function picker(p,label,key,done){
  const input=field(p,label,'',1,'file');input.accept='image/jpeg,image/webp,image/png,image/avif';
  const note=add(p,'small','自动压缩为 WebP');
  input.onchange=async()=>{
   if(!input.files.length)return;
   const group=p.closest('.studio-area');group.inert=true;note.textContent='正在处理图片…';
   try{done(await upload(input.files[0],key));note.textContent='图片已上传，保存后生效'}
   catch(e){note.textContent=explain(e)}finally{group.inert=false;input.value=''}
  };
 }
 if(home){
 section('地点图片',p=>{
  const select=add(p,'select','');select.setAttribute('aria-label','选择地点图片');
  select.add(new Option('选择地点',''));
  for(const [id,n] of notesByPlaceId)if(n&&id!=='bntu')select.add(new Option(n.title,id));
  const holder=add(p,'div','');
  document.addEventListener('catalog-change',()=>{
   const saved=select.value;select.replaceChildren(new Option('选择地点',''));
   for(const [id,n] of notesByPlaceId)if(n&&id!=='bntu')select.add(new Option(n.title,id));
   select.value=saved;
  },{signal:controller.signal});
  select.onchange=()=>{
   holder.replaceChildren();const id=select.value;if(!id)return;
   const key='gallery:'+id,images=[...read(key,gallery(notesByPlaceId.get(id)))],grid=add(holder,'div','');
   grid.className='studio-grid';
   function paint(){
    grid.replaceChildren();
    images.forEach((s,i)=>{
     const row=add(grid,'article',''),img=add(row,'img','');img.src=source(s);img.alt=i?'详情图片':'封面';
     if(i)button(row,'设封面',()=>{images.unshift(...images.splice(i,1));paint()});else add(row,'b','封面');
     button(row,'移除',()=>{images.splice(i,1);paint()});
    });
   }
   paint();picker(holder,'添加图片',key,id=>{images.push(id);paint()});
   add(holder,'small','首图作为卡片封面，最多 20 张。移除仅影响网站展示。');
   save(holder,key,()=>{if(images.length>20)throw Error('最多 20 张');return [...images]},'保存图片');
  };
 });
 section('分类与地图图标',p=>{
  const rows=placeCategories.map(name=>({name,icon:mapIcons[name],outing:outingCategories.has(name)}));
  const list=add(p,'div','');
  function draw(){
   list.replaceChildren();
   rows.forEach((r,i)=>{
    const row=add(list,'article','');row.className='studio-row';add(row,'strong',r.name);
    const icon=add(row,'select','');icon.setAttribute('aria-label',r.name+'图标');
    for(const [key,name] of Object.entries(icons))icon.add(new Option(name,key));
    icon.value=r.icon;icon.onchange=()=>r.icon=icon.value;
    const move=j=>{rows.splice(j,0,...rows.splice(i,1));draw()};
    button(row,'↑',()=>move(i-1)).disabled=!i;button(row,'↓',()=>move(i+1)).disabled=i===rows.length-1;
    const count=notes.filter(n=>n.category===r.name).length;
    if(count)add(row,'small',count+' 个地点');else button(row,'删除',()=>{rows.splice(i,1);draw()});
    if(!['生活服务','理发','购物','亚洲食品','按摩与放松'].includes(r.name)){
     const out=field(row,'随机去哪儿',r.outing,1,'checkbox');out.onchange=()=>r.outing=out.checked;
    }
   });
  }
  draw();const name=field(p,'新增分类','',12);
  button(p,'加入列表',()=>{
   const n=name.value.trim();if(!n||n==='全部'||rows.some(r=>r.name===n))return alert('请填写不重复的分类名');
   rows.push({name:n,icon:'services',outing:false});name.value='';draw();
  });
  add(p,'small','请先将地点移到其他分类，再删除空分类。');
  save(p,'categories',()=>structuredClone(rows));
 });
 section('我的学校',p=>{
  const select=add(p,'select','');select.setAttribute('aria-label','编辑学校');
  const code=field(p,'学校简称','',12),name=field(p,'学校全名'),address=field(p,'地址','',140);
  const lat=field(p,'纬度','',20,'number'),lng=field(p,'经度','',20,'number');
  function load(){
   const s=schoolList().find(s=>s.code===select.value);
   code.disabled=!!s;code.value=s?.code||'';name.value=s?.name||'';address.value=s?.address||'';
   lat.value=s?.coordinates[0]??'';lng.value=s?.coordinates[1]??'';
  }
  function options(){select.replaceChildren(new Option('＋ 添加学校',''),...schoolList().map(s=>new Option(s.code+' · '+s.name,s.code)))}
  options();select.onchange=load;
  add(p,'small','新坐标用于地图实时路线。坐标变动后不沿用旧的卡片通勤时间。');
  save(p,'schools',()=>{
   const item={code:code.value.trim(),name:name.value.trim(),address:address.value.trim(),lat:+lat.value,lng:+lng.value};
   if(!select.value&&schoolList().some(s=>s.code.toLowerCase()===item.code.toLowerCase()))throw Error('学校简称已存在');
   return [...read('schools',[]).filter(s=>s.code!==item.code),item];
  });
  document.addEventListener('studio-schools',()=>{const v=code.value.trim();options();select.value=v;load()},{signal:controller.signal});
 });
 }else add(tools,'a','前往首页管理图片、分类和学校 ↗').href='./?manage=places';
 section('网站介绍与封面',p=>{
  const v={hero:'',share:'',intro:'',...read('site',{})};
  const intro=field(p,'网站介绍',v.intro,180,'textarea');
  intro.placeholder='留空时首页只显示 Minsk Life';
  for(const [k,label] of [['hero','首页封面'],['share','分享封面']]){
   const row=add(p,'article',''),img=add(row,'img','');img.alt=label;
   const paint=()=>img.src=v[k]?source(v[k]):k==='hero'?'./media/compact/minsk-gates.webp':'./media/minsk-share.jpg';
   paint();picker(row,label,'site',id=>{v[k]=id;paint()});
   button(row,'恢复默认',()=>{v[k]='';paint()});
  }
  save(p,'site',()=>({...v,intro:intro.value.trim()}));
  add(p,'small','自定义分享图请用下方链接。分享主域名前，请在 Mac 运行「同步网站分享封面」。平台可能缓存旧图。');
  button(p,'复制分享链接',async()=>{
   const link=api+'/share?v='+(state.site?.rev||0);
   try{await navigator.clipboard.writeText(link);add(p,'small','已复制')}catch{prompt('复制分享链接',link)}
  });
 });
 section('金币规则',p=>{
  const items=Object.entries({welcome:'注册赠送',daily:'每日签到',cost:'信息板每条费用'}).map(([k,label])=>{
   const n=field(p,label,rules[k],6,'number');n.min=0;n.max=100000;n.step=1;n.required=true;return [k,n];
  });
  add(p,'small','仅影响后续操作。填 0 可取消赠送或免费发布，管理员发帖始终免费。');
  save(p,'rules',()=>Object.fromEntries(items.map(([k,n])=>[k,+n.value])));
 });
 section('每周优惠',p=>{
  const rows=structuredClone(read('offers',[])),list=add(p,'div','');
  function draw(){
   list.replaceChildren();
   for(const item of rows){
    const row=add(list,'article','');
    for(const [k,name,max] of [['brand','商家',40],['title','优惠标题',70],['detail','说明',320],['code','优惠码（选填）',36],['url','来源链接（选填，仅 HTTPS）',350]]){
     const input=field(row,name,item[k],max,k==='detail'?'textarea':'text');
     input.oninput=()=>item[k]=input.value.trim();
    }
    const end=field(row,'明斯克时间截止至',new Date(item.expires+10800000).toISOString().slice(0,16),20,'datetime-local');
    end.required=true;end.oninput=()=>item.expires=Date.parse(end.value+':00+03:00');
    if(item.expires<=Date.now())add(row,'small','已过期，前台已隐藏');
    button(row,'移除优惠',()=>{rows.splice(rows.indexOf(item),1);draw()});
   }
  }
  draw();button(p,'＋ 新增优惠',()=>{rows.push({brand:'',title:'',detail:'',url:'',code:'',expires:Math.floor(Date.now()/60000)*60000+604800000});draw()});
  add(p,'small','手动优惠排在自动更新的品牌优惠之前。同步时间可在系统状态查看。');
  save(p,'offers',()=>structuredClone(rows));
 });
 section('功能开关',p=>{
  const items=Object.entries({register:'新用户注册',chat:'聊天室',board:'信息板',comments:'地点评论与点赞'}).map(([k,label])=>[k,field(p,label,flags[k],1,'checkbox')]);
  add(p,'small','勾选表示开放。暂停不会清空已有数据，登录和管理入口始终保留。');
  save(p,'switches',()=>Object.fromEntries(items.map(([k,n])=>[k,n.checked])));
 });
 section('系统状态',p=>{
  const result=add(p,'div','');
  async function refresh(){
   result.textContent='正在检查…';
   const time=performance.now();
   try{
    const r=await admin({action:'health'});
    result.replaceChildren();
    add(result,'p','Cloudflare 接口及数据库正常 · '+Math.round(performance.now()-time)+' ms');
    add(result,'small','后台上传图片 '+r.images.n+' 张 · '+(r.images.bytes/1048576).toFixed(2)+' MB');
    const fmt=t=>t?new Date(t).toLocaleString('zh-CN',{timeZone:'Europe/Minsk',hour12:false}):'暂无';
    for(const c of r.channels){
     const row=add(result,'article','');
     add(row,'b',({'web-kfc':'KFC 官网','web-bk':'Burger King 官网','web-dodo':'Dodo Pizza 官网',kfcbelarus:'KFC 频道',burgerkingbelarus:'Burger King 频道',dodopizza_belarus:'Dodo Pizza 频道'}[c.brand]||c.brand)+' · '+(!c.checked?'尚未成功':r.now-c.checked>21600000?'同步延迟':c.attempt>c.checked?'最近尝试未完成':'正常'));
     add(row,'small','上次成功 '+fmt(c.checked)+' · 明斯克时间');
    }
   }catch(e){result.textContent='未能获取状态 · '+explain(e)}
  }
  button(p,'重新检查',refresh);refresh();
 });
}
window.MLStudio={apply,catalog,flags,rules,schoolList,controls,deals:[]};
})();
