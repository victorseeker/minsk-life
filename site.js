const placeCategories = ['景点公园','游乐体验','购物','亚洲食品','咖啡与烘焙','中餐厅','餐厅','酒吧与夜店','运动体验','演出博物馆','按摩与放松','聚会娱乐','理发','生活服务'];
const notes = window.minskNotes;
const mapData = window.minskMapPlaces;
const schools = [{code:'BNTU',name:'白俄罗斯国立技术大学'},...(window.minskCampuses||[])];
let activeSchool = schools[0];
try {
  const saved = localStorage.getItem('mlSchool');
  activeSchool = schools.find(s => s.code === saved) || schools[0];
} catch {}
const notesByTitle = new Map([...notes, mapData.campus.note].map(note => [note.title, note]));
const placesByTitle = new Map(mapData.entries.map(place => [place.title, place]));
const notesByPlaceId = new Map(mapData.entries.map(place => [place.id, notesByTitle.get(place.title)]));
const filters = document.querySelector('#filters');
const cards = document.querySelector('#cards');
const query = document.querySelector('#query');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const template = document.querySelector('#card-template');
const detail = document.querySelector('#note-detail');
const copyButton = detail.querySelector('#note-copy');
const shareStatus = detail.querySelector('#note-copy-status');
const shareInput = detail.querySelector('#note-share-url');
const mapButton = detail.querySelector('#note-show-map');
const addressButton = detail.querySelector('#note-copy-address');
const addressStatus = detail.querySelector('#note-address-copy-status');
const addressInput = detail.querySelector('#note-copy-address-value');
const feedbackLink = detail.querySelector('#note-feedback');
let selectedCategory = '全部';
let pendingMapPlace = '';

function externalLink(label, href) {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function formatTravelTime(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return minutes + ' 分钟';
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours + ' 小时' + (remaining ? ' ' + remaining + ' 分钟' : '');
}

function placeLink(placeId, base = location.href) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.pathname='/';
  if(placeId==='bntu'||placeId.startsWith('rec-'))url.searchParams.set('place',placeId);
  else url.pathname='/place-'+placeId+'.html';
  return url;
}

async function copyNoteText(value, status, input, confirmation) {
  const placeId = detail.dataset.placeId;
  try {
    await navigator.clipboard.writeText(value);
    if (!detail.open || detail.dataset.placeId !== placeId) return;
    input.hidden = true;
    status.textContent = confirmation;
  } catch {
    if (!detail.open || detail.dataset.placeId !== placeId) return;
    input.value = value;
    input.hidden = false;
    status.textContent = '请选择文本并复制';
    input.focus();
    input.select();
  }
}

copyButton.addEventListener('click', () => {
  copyNoteText(placeLink(detail.dataset.placeId).href, shareStatus, shareInput, '链接已复制');
});
addressButton.addEventListener('click', () => {
  const note = notesByPlaceId.get(detail.dataset.placeId);
  if (!note?.russianAddress) return;
  copyNoteText(note.russianAddress, addressStatus, addressInput, note.localNameOnly ? '地点名已复制' : '俄语地址已复制');
});
mapButton.addEventListener('click', () => {
  pendingMapPlace = detail.dataset.placeId;
  detail.close();
});

function revealPendingMapPlace() {
  if (!pendingMapPlace) return;
  const placeId = pendingMapPlace;
  pendingMapPlace = '';
  requestAnimationFrame(() => {
    document.dispatchEvent(new CustomEvent('minsk-show-map-place', { detail: placeId }));
  });
}

function setFeedbackLink(placeId) {
  feedbackLink.href = './feedback.html?place=' + encodeURIComponent(placeId);
}

function addIcon(element, name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'line-icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  element.prepend(svg);
}

const viewer = document.querySelector('#viewer');
const cover = detail.querySelector('.note-cover');
let currentPhotos = [];
let coverDeck;
let fullDeck;

function photoDeck(container, start, large) {
  const track = document.createElement('div');
  track.className = 'photo-track';
  const count = document.createElement('span');
  count.className = 'photo-count';
  let index = start;
  const total = currentPhotos.length;
  const credit = large ? document.createElement('div') : null;
  if (credit) credit.className = 'photo-credit';
  const display = () => {
    count.textContent = (index + 1) + ' / ' + total;
    if (!credit) return;
    const photo = currentPhotos[index];
    credit.replaceChildren();
    if (!photo?.source || !photo.credit) return;
    credit.append(externalLink(photo.credit, photo.source));
    if (photo.licenseUrl) credit.append(' · ', externalLink(photo.license, photo.licenseUrl));
  };
  function go(next, animate = true) {
    index = (next + total) % total;
    const smooth = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({left: index * track.clientWidth, behavior: smooth ? 'smooth' : 'instant'});
    display();
  }
  for (const [i, photo] of currentPhotos.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slide';
    button.setAttribute('aria-label', (large ? '缩放：' : '放大查看：') + photo.description);
    const image = new Image();
    image.decoding = 'async';
    image.loading = i === start ? 'eager' : 'lazy';
    image.src = photo.image;
    image.alt = photo.description;
    image.draggable = false;
    button.append(image);
    button.onclick = () => {
      if (!large) return enlargePhoto(i);
      button.style.removeProperty('--scale');
      const zoom = button.classList.toggle('zoomed');
      button.setAttribute('aria-pressed', String(zoom));
      track.classList.toggle('panning', zoom);
      if (zoom) {
        button.scrollLeft = (button.scrollWidth - button.clientWidth) / 2;
        button.scrollTop = (button.scrollHeight - button.clientHeight) / 2;
      }
    };
    if(large)window.bindZoom?.(button,image,track);
    track.append(button);
  }
  const reset = () => {
    track.classList.remove('panning');
    for (const slide of track.querySelectorAll('.zoomed')) {
      slide.style.removeProperty('--scale');
      slide.classList.remove('zoomed');
      slide.setAttribute('aria-pressed','false');
    }
  };
  const move = delta => { reset(); go(index + delta); };
  container.replaceChildren(track);
  if (credit) container.append(credit);
  if (total > 1) {
    container.append(count);
    for (const delta of [-1, 1]) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = delta < 0 ? 'prev' : 'next';
      control.setAttribute('aria-label', delta < 0 ? '上一张' : '下一张');
      control.onclick = () => move(delta);
      container.append(control);
    }
  }
  if (!large) {
    const expand = document.createElement('button');
    expand.className = 'expand';
    expand.setAttribute('aria-label','查看大图');
    addIcon(expand, 'zoom');
    expand.onclick = () => enlargePhoto(index);
    container.append(expand);
  }
  track.onscroll = () => {
    if (!track.clientWidth) return;
    index = Math.round(track.scrollLeft / track.clientWidth);
    display();
  };
  container.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  go(start,false);
  return { go, move, current: () => index };
}

function enlargePhoto(index) {
  viewer.showModal();
  fullDeck = photoDeck(viewer.querySelector('.photo-deck'),index,true);
}
viewer.addEventListener('keydown', event => {
  if (!event.defaultPrevented && ['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    fullDeck.move(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
viewer.addEventListener('close', () => {
  if (detail.open && fullDeck) coverDeck.go(fullDeck.current(),false);
  viewer.querySelector('.photo-deck').replaceChildren();
  fullDeck = null;
});
detail.addEventListener('close', () => { if (viewer.open) viewer.close(); });

function currentPlace(){
 return location.pathname.match(/\/place-([a-z0-9-]+)\.html$/)?.[1]||new URLSearchParams(location.search).get('place');
}
function openNote(note) {
  const place = placesByTitle.get(note.title);
  if(place && currentPlace()!==place.id){
    const replace=detail.open;
    const state=replace&&!history.state?.minskNote?{}:{minskNote:place.id};
    history[replace?'replaceState':'pushState'](state,'',placeLink(place.id));
  }
  document.title=note.title+' · Minsk Life';
  document.querySelector('link[rel=canonical]')?.setAttribute('href',placeLink(place.id).href);
  document.getElementById('static-place')?.remove();
  detail.dataset.placeId = place?.id ?? '';
  metrics(detail.querySelector('.metrics'),note,detail.dataset.placeId);
  copyButton.hidden = !place;
  feedbackLink.hidden = !place;
  if (place) setFeedbackLink(place.id);
  shareStatus.textContent = '';
  shareInput.hidden = true;
  mapButton.hidden = !place?.points.length;
  addressButton.hidden = !note.russianAddress;
  addressButton.textContent = note.localNameOnly ? '复制俄语地点名' : '复制俄语地址';
  addressStatus.textContent = '';
  addressInput.hidden = true;
  detail.querySelector('#note-place-tools').hidden = mapButton.hidden && addressButton.hidden;

  currentPhotos = [...(note.gallery ?? [])];
  if (note.image) currentPhotos.unshift({ image: note.image, description: note.title });
  cover.hidden = !currentPhotos.length;
  if (!cover.hidden) coverDeck = photoDeck(cover,0,false);
  detail.querySelector('#note-category').textContent = note.category;
  detail.querySelector('#note-title').textContent = note.title;
  detail.querySelector('#note-summary').textContent = note.summary;
  const isService = note.category === '生活服务';
  detail.querySelector('.note-key-info').classList.toggle('service-info', isService);
  detail.querySelector('#note-price-title').textContent = isService ? '费用' : '价格';
  detail.querySelector('#note-activities').textContent = note.activities;
  detail.querySelector('#note-price').textContent = note.price;
  detail.querySelector('#note-address').textContent = note.address;
  drawStatus(detail.querySelector('.business'),place?.id||'',localMinutes(new Date()));
  showSchedule(place?.id,note);
  detail.querySelector('#note-activities-title').textContent = place?.id.startsWith('rec-')?'推荐理由':
    ({'理发':'预约建议','亚洲食品':'逛店建议','餐厅':'点单建议','咖啡与烘焙':'到店建议'})[note.category] || (isService?'服务':'怎么玩');
  const entrance = detail.querySelector('#note-entrance');
  entrance.textContent = note.entrance ?? '';
  entrance.hidden = !note.entrance;
  const checked = detail.querySelector('#note-checked');
  checked.textContent = note.visitInfoCheckedOn ? '到访信息核对于 ' + note.visitInfoCheckedOn : '';
  checked.hidden = !note.visitInfoCheckedOn;
  const tip = detail.querySelector('#note-tip');
  tip.textContent = note.tip;
  tip.hidden = !note.tip;

  const maps = detail.querySelector('#note-maps');
  const phones = detail.querySelector('#note-phones');
  phones.replaceChildren();
  maps.hidden = !note.destination;
  maps.replaceChildren();
  for (const [label, number] of note.phones ?? []) {
    const call = document.createElement('a');
    call.href = 'tel:' + number;
    call.textContent = label;
    phones.append(call);
  }
  if (note.destination) {
    const destination = encodeURIComponent(note.destination);
    maps.append(
      externalLink('Google Maps 导航', 'https://www.google.com/maps/dir/?api=1&dir_action=navigate&destination=' + destination),
      externalLink('Yandex Maps', note.yandex || 'https://yandex.com/maps/?text=' + destination)
    );
  }

  for (const link of maps.children) addIcon(link, 'route');

  const sources = detail.querySelector('#note-sources');
  const originals = note.originals.map((original, index) => [
    note.originals.length === 1 ? '小红书原帖' : '小红书原帖 ' + (index + 1), original
  ]);
  const sourceLinks = [...note.sources, ...originals, ...(note.photoLinks ?? [])];
  if (place?.walkFromCampus || place?.taxiFromCampus) {
    sourceLinks.push(['路线时间估算 · FOSSGIS / OpenStreetMap', 'https://routing.openstreetmap.de/about.html']);
  }
  sources.replaceChildren(...sourceLinks.map(([label, href]) => {
    const item = document.createElement('li');
    item.append(externalLink(label, href));
    return item;
  }));
  if (!detail.open) detail.showModal();
  detail.scrollTop = 0;
  document.dispatchEvent(new CustomEvent('place-open',{detail:place?.id}));
}

const onlyOpen=document.querySelector('#only-open');
const scores=new Map();
const curatorCount=notes.length;
const budgets={
 'bntu-canteen':'2025 年午餐 7.56','bntu-esh-pi':'人均 7–10','bntu-vasilki':'人均约 10',
 'chinese-tang-house':'人均 30–60','chinese-nihao':'自助参考 30','chinese-kungfu':'每位约 30 以内',
 'chinese-yangtze':'人均 40–55','kuhmistr':'人均 40–50','kamyanitsa':'人均 50–100',
 'brovar':'人均 100–150','lido':'人均 10–25','student-tempo':'人均 12–18','student-padthai':'乌冬 14',
 'student-mirage':'人均 10–25','student-mama':'薄饼 12.80','student-doner':'肉卷 10.50','student-mak':'汉堡 4.20',
 'student-dodo':'人均约 17','student-burger':'人均 5–9','more-rest117':'人均 20–50','more-fulong':'人均 20–40',
 'more-letbe':'人均 20–30','more-ptea':'人均 9–16','more-planetspa':'背部按摩 80',
 'student-happy':'人均 6–22','student-red':'人均 10–15','student-coffeem':'人均 20 起'
};
function matchesOpen(id,now){
 return !onlyOpen.checked||['soon','open'].includes(businessState(window.minskHours[id],now)[0]);
}
function updateCounts(){
 const counts=new Map(),now=localMinutes(new Date());
 for(const note of notes){
  if(!matchesOpen(placesByTitle.get(note.title)?.id,now))continue;
  for(const key of [note.category,'全部'])counts.set(key,(counts.get(key)||0)+1);
 }
 for(const btn of document.querySelectorAll('button[data-category]')){
  let amount=btn.querySelector('.category-amount');
  if(!amount){amount=document.createElement('small');amount.className='category-amount';amount.setAttribute('aria-hidden','true');btn.append(amount)}
  amount.textContent=counts.get(btn.dataset.category)||0;
 }
}
function metrics(el,note,id){
 const score=scores.get(id);
 const budget=!note.priceChanged&&(budgets[id]||note.budget);
 const text=[];
 if(score)text.push('★ '+Number(score.avg).toFixed(1)+' · '+score.n+' 人');
 if(budget)text.push(budget+' BYN');
 else if(['中餐厅','餐厅'].includes(note.category))text.push('人均待核实');
 el.textContent=text.join('　');
 el.hidden=!text.length;
}
let previousRecs='';
function applyCommunity(data){
 scores.clear();
 for(const row of data.scores)scores.set(row.place,row);
 const sig=JSON.stringify([data.recs,data.edits]);
 if(sig!==previousRecs){
  const hadRecs=notes.length>curatorCount;
  previousRecs=sig;
  for(const note of notes.splice(curatorCount)){
   const id=placesByTitle.get(note.title)?.id;
   notesByPlaceId.delete(id);placesByTitle.delete(note.title);notesByTitle.delete(note.title);
  }
  mapData.entries=mapData.entries.filter(e=>!e.id.startsWith('rec-'));
  for(const r of data.recs){
   if(notesByTitle.has(r.title))continue;
   const id='rec-'+r.id;
   const note={title:r.title,category:r.category,summary:r.description.slice(0,85),activities:r.description,price:'价格待核实',tip:'社区推荐 · 管理员审核发布',place:r.address,address:r.address,destination:r.lat+','+r.lng,yandex:'https://yandex.com/maps/?pt='+r.lng+','+r.lat+'&z=17',sources:[['查看推荐位置','https://www.google.com/maps/search/?api=1&query='+r.lat+','+r.lng]],originals:[]};
   const entry={id,title:r.title,points:[{coordinates:[r.lat,r.lng]}]};
   notes.push(note);mapData.entries.push(entry);notesByTitle.set(r.title,note);notesByPlaceId.set(id,note);placesByTitle.set(r.title,entry);
  }
  for(const row of data.edits||[]){
   const n=notesByPlaceId.get(row.place),v=JSON.parse(row.body);
   if(!n||n.revision===row.revision)continue;
   const e=placesByTitle.get(n.title),p=e.points[0];
   if(!p)continue;
   notesByTitle.delete(n.title);placesByTitle.delete(n.title);
   const moved=Math.abs(p.coordinates[0]-v.lat)+Math.abs(p.coordinates[1]-v.lng)>0.00001;
   const changed=moved||v.address!==n.address;
   if(changed||row.place.startsWith('rec-')){
    n.destination=v.lat+','+v.lng;n.russianAddress=v.address;n.place=v.address;
    n.yandex='https://yandex.by/maps/?pt='+v.lng+','+v.lat+'&z=17';
    n.tip='请按地图标注的位置前往。';
    if(moved){
     p.coordinates=[v.lat,v.lng];p.source=n.yandex;
     delete e.walkFromCampus;delete e.taxiFromCampus;
     for(const school of schools)if(school.times)delete school.times[row.place];
     if(window.mlRail)delete mlRail.places[row.place];
    }
   }
   if(n.price!==v.price)n.priceChanged=true;
   Object.assign(n,{revision:row.revision,title:v.title,summary:v.description,price:v.price,activities:v.activities||v.description,category:v.category,address:v.address});
   e.title=n.title;notesByTitle.set(n.title,n);placesByTitle.set(n.title,e);
   if(detail.open&&detail.dataset.placeId===row.place&&!detail.querySelector('textarea')?.value)openNote(n);
  }
  if(detail.open&&detail.dataset.placeId.startsWith('rec-')&&!notesByPlaceId.has(detail.dataset.placeId))detail.close();
  if(data.recs.length||hadRecs||data.edits?.length){
   render();
   document.dispatchEvent(new Event('catalog-change'));
  }
  const requested=new URLSearchParams(location.search).get('place');
  if(requested?.startsWith('rec-')&&!detail.open)openNoteFromUrl();
 }
 for(const row of cards.children)metrics(row.querySelector('.metrics'),notesByPlaceId.get(row.dataset.id),row.dataset.id);
 document.dispatchEvent(new Event("scores-ready"));
 if(detail.open)metrics(detail.querySelector('.metrics'),notesByPlaceId.get(detail.dataset.placeId),detail.dataset.placeId);
}
onlyOpen.onchange=()=>{render();document.dispatchEvent(new Event('minsk-category-change'))};
let prevOpen='';
document.addEventListener('clock-refresh',()=>{
 refreshOutings();
 if(!onlyOpen.checked)return;
 const time=localMinutes(new Date());
 const sig=mapData.entries.filter(p=>matchesOpen(p.id,time)).map(p=>p.id).join();
 if(sig!==prevOpen){prevOpen=sig;render();document.dispatchEvent(new Event('catalog-change'))}
});

const coverLoader=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    target.src=target.dataset.src;target.loading='eager';
    coverLoader.unobserve(target);
  }
},{rootMargin:'350px 0px 780px'}):null;

function makeCard(note,index) {
  const card = template.content.cloneNode(true);
  card.querySelector('.card-image').hidden = !note.image;
  if (note.image) {
    const img=card.querySelector('img');
    const thumb=window.cardThumbs?.[note.image];
    if(thumb)img.parentElement.style.backgroundImage='url(data:image/webp;base64,'+thumb+')';
    img.parentElement.classList.add('loading-cover');
    img.onload=()=>{img.parentElement.style.backgroundImage='none';img.parentElement.classList.remove('loading-cover')};
    const small=note.image.replace('./media/',innerWidth>720?'./media/cards/':'./media/compact/');
    img.decoding='async';img.dataset.src=small;
    img.onerror=()=>{
      if(img.getAttribute('src')===small&&small.includes('/compact/')){img.src=note.image.replace('./media/','./media/cards/');return}
      img.parentElement.classList.remove('loading-cover');img.hidden=true;
      const retry=document.createElement('button');retry.className='cover-retry';retry.textContent='图片加载失败 · 重试';
      retry.onclick=e=>{e.stopPropagation();retry.remove();img.hidden=false;img.src=small};
      img.parentElement.append(retry);
    };
    if(index<3||!coverLoader){img.loading='eager';img.src=small}
    else coverLoader.observe(img);
  }
  card.querySelector('.category').textContent = note.category;
  card.querySelector('h3').textContent = note.title;
  card.querySelector('.summary').textContent = note.summary;
  card.querySelector('.place').textContent = note.place;
  const place = placesByTitle.get(note.title);
  drawStatus(card.querySelector('.business'),place?.id||'',localMinutes(new Date()));
  card.querySelector('.card').dataset.id=place.id;
  metrics(card.querySelector('.metrics'),note,place.id);
  const { taxiNearby } = place;
  const [walkFromCampus,taxiFromCampus] = activeSchool.times
    ? activeSchool.times[place.id] || [] : [place.walkFromCampus,place.taxiFromCampus];
  const travel = card.querySelector('.card-travel');
  const walk = travel.querySelector('.card-walk');
  const taxi = travel.querySelector('.card-taxi');
  travel.hidden = !walkFromCampus && !taxiFromCampus;
  walk.hidden = !walkFromCampus;
  taxi.hidden = !taxiFromCampus;
  if (walkFromCampus) walk.textContent = '从 ' + activeSchool.code + ' 步行约 ' + formatTravelTime(walkFromCampus);
  if (taxiFromCampus) {
    const label = taxiNearby ? '打车到附近约 ' : '打车约 ';
    taxi.textContent = (walkFromCampus ? '' : '从 ' + activeSchool.code + ' ') + label + formatTravelTime(taxiFromCampus);
    if (taxiNearby) taxi.title = '按附近可通车道路估算，不含等车和下车后的步行时间';
  }
  if (!walk.hidden) addIcon(walk, 'walk');
  if (!taxi.hidden) addIcon(taxi, 'car');
  const button = card.querySelector('.card-open');
  const photoCount = note.gallery?.length ?? 0;
  const photoLabel = photoCount ? (photoCount + Number(Boolean(note.image))) + ' 张照片' : '';
  button.setAttribute('aria-label', '查看详情：' + note.title + (photoLabel ? '，' + photoLabel : ''));
  const photoCountText = button.querySelector('.card-photo-count');
  photoCountText.hidden = !photoLabel;
  photoCountText.textContent = ' · ' + photoLabel;
  button.href=placeLink(place.id);
  button.addEventListener('click', e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();openNote(note)}});
  return card;
}

const outingCategories = new Set([
  '餐厅', '中餐厅', '咖啡与烘焙', '景点公园', '演出博物馆',
  '游乐体验', '运动体验', '聚会娱乐', '酒吧与夜店'
]);
function refreshOutings(now=localMinutes(new Date())){
  const term=query.value.trim().toLocaleLowerCase();
  const pool=notes.filter(note=>outingCategories.has(note.category) &&
    (selectedCategory==='全部'||selectedCategory===note.category) &&
    note.title.toLocaleLowerCase().includes(term) && !/成人演出|18\s*[+＋]/.test(note.title) &&
    businessState(window.minskHours[placesByTitle.get(note.title)?.id],now)[0]==='open');
  const button=document.getElementById('surprise');
  button.disabled=!pool.length;
  button.title=pool.length?'随机选一个营业中的吃喝玩乐地点':'当前筛选下暂无营业中的吃喝玩乐地点';
  button.setAttribute('aria-label','随机去哪儿 · '+button.title);
  return pool;
}
function render() {
  const term = query.value.trim().toLocaleLowerCase();
  updateCounts();
  const localTime=localMinutes(new Date());
  const results = notes.filter(note => matchesOpen(placesByTitle.get(note.title)?.id,localTime) && (selectedCategory === '全部' || note.category === selectedCategory) &&
    note.title.toLocaleLowerCase().includes(term));
  const onHome = selectedCategory === '全部' && !term;
  let shown = results;
  if (onHome) {
    const coverStories = [
      './media/guide-library.webp',
      './media/kramba-brioche.webp',
      './media/kramba-kamyanitsa.webp'
    ];
    const featured = coverStories.map(image => results.find(note => note.image === image)).filter(Boolean);
    shown = [...featured, ...results.filter(note => !featured.includes(note))];
  }
  cards.classList.toggle('grid-home', onHome);
  coverLoader?.disconnect();
  cards.replaceChildren(...shown.map(makeCard));
  count.textContent = results.length + ' 个地点';
  refreshOutings(localTime);
  empty.hidden = results.length !== 0;
  empty.textContent=onlyOpen.checked?'暂无符合条件的营业中地点，可关闭筛选查看时间待核实的地点。':'没有匹配结果，试试标题里的关键词。';
}

function selectCategory(category) {
  if (category === selectedCategory) return;
  selectedCategory = category;
  for (const choice of filters.children) {
    choice.setAttribute('aria-pressed', String(choice.dataset.category === category));
  }
  render();
  document.dispatchEvent(new Event('minsk-category-change'));
}

function toggleCategory(category) {
  selectCategory(selectedCategory === category ? '全部' : category);
}

function buildFilters(){filters.replaceChildren();
for (const label of ['全部', ...placeCategories]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.category = label;
  button.setAttribute('aria-pressed', String(label === selectedCategory));
  button.addEventListener('click', () => toggleCategory(label));
  filters.append(button);
}

}
buildFilters();
query.addEventListener('input', render);
render();

function openNoteFromUrl() {
  let placeId = currentPlace();
  const replacement = new Map([['student-tuch','city-83718602419'],['horse-riding','mustang-raubichi'],['nemiga-ice','ice-palace']]).get(placeId);
  if (replacement) {
    placeId = replacement;
    history.replaceState(null, '', placeLink(placeId));
  }
  const note = notesByPlaceId.get(placeId);
  if (note) openNote(note);
  else {
    if (detail.open) detail.close();
    revealPendingMapPlace();
  }
}

window.addEventListener('popstate', openNoteFromUrl);
detail.addEventListener('close', () => {
  if (detail.open) return;
  const url = new URL(location.href);
  const placeId = currentPlace();
  document.title='Minsk Life | Minsk City Guide';
  document.querySelector('link[rel=canonical]')?.setAttribute('href','https://victorr.cv/');
  if (!placeId) {
    revealPendingMapPlace();
    return;
  }
  if (history.state?.minskNote === placeId) {
    history.back();
    return;
  }
  url.pathname='/';url.searchParams.delete('place');
  history.replaceState(history.state, '', url);
  revealPendingMapPlace();
});
openNoteFromUrl();
