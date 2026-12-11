const placeCategories = ['景点公园','游乐体验','购物','咖啡与烘焙','中餐厅','餐厅','酒吧与夜店','运动体验','演出博物馆','按摩与放松','生活服务'];
const notes = window.minskNotes;
const filters = document.querySelector('#filters');
const cards = document.querySelector('#cards');
const query = document.querySelector('#query');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const template = document.querySelector('#card-template');
const detail = document.querySelector('#note-detail');
let selectedCategory = '全部';

function externalLink(label, href) {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function renderGallery(note) {
  const gallery = detail.querySelector('.note-gallery');
  const photos = note.gallery ?? [];
  const albums = note.photoLinks ?? [];
  gallery.hidden = photos.length === 0 && albums.length === 0;
  gallery.querySelector('.gallery-links').replaceChildren(...albums.map(([label, url]) => externalLink(label, url)));
  gallery.querySelector('.gallery-grid').replaceChildren(...photos.map(photo => {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = photo.image;
    image.alt = photo.description;
    image.loading = 'lazy';
    image.decoding = 'async';
    const enlarge = externalLink('', photo.image);
    enlarge.setAttribute('aria-label', '放大查看：' + photo.description);
    enlarge.append(image);
    const caption = document.createElement('figcaption');
    const description = document.createElement('span');
    description.textContent = photo.description;
    caption.append(description, externalLink(photo.credit, photo.source));
    if (photo.licenseUrl) {
      caption.append(' · ', externalLink(photo.license, photo.licenseUrl));
    }
    figure.append(enlarge, caption);
    return figure;
  }));
}

function openNote(note) {
  const cover = detail.querySelector('.note-cover');
  cover.hidden = !note.image;
  const photo = cover.querySelector('img');
  if (note.image) photo.src = note.image;
  else photo.removeAttribute('src');
  detail.querySelector('#note-category').textContent = note.category;
  detail.querySelector('#note-title').textContent = note.title;
  detail.querySelector('#note-summary').textContent = note.summary;
  const isService = note.category === '生活服务';
  detail.querySelector('#note-activities-title').textContent = isService ? '服务' : '怎么玩';
  detail.querySelector('#note-price-title').textContent = isService ? '费用' : '价格';
  detail.querySelector('#note-activities').textContent = note.activities;
  detail.querySelector('#note-price').textContent = note.price;
  detail.querySelector('#note-address').textContent = note.address;
  const tip = detail.querySelector('#note-tip');
  tip.textContent = note.tip;
  tip.hidden = !note.tip;

  const maps = detail.querySelector('#note-maps');
  maps.replaceChildren();
  for (const [label, number] of note.phones ?? []) {
    const call = document.createElement('a');
    call.href = 'tel:' + number;
    call.textContent = label;
    maps.append(call);
  }
  if (note.destination) {
    const destination = encodeURIComponent(note.destination);
    maps.append(
      externalLink('Google Maps 导航', 'https://www.google.com/maps/dir/?api=1&dir_action=navigate&destination=' + destination),
      externalLink('Yandex Maps', note.yandex || 'https://yandex.com/maps/?text=' + destination)
    );
  }

  renderGallery(note);

  const sources = detail.querySelector('#note-sources');
  const originals = note.originals.map((original, index) => [
    note.originals.length === 1 ? '小红书原帖' : '小红书原帖 ' + (index + 1), original
  ]);
  sources.replaceChildren(...[...note.sources, ...originals].map(([label, href]) => {
    const item = document.createElement('li');
    item.append(externalLink(label, href));
    return item;
  }));
  detail.showModal();
  detail.scrollTop = 0;
}

function makeCard(note) {
  const card = template.content.cloneNode(true);
  card.querySelector('.card-image').hidden = !note.image;
  if (note.image) card.querySelector('img').src = note.image;
  card.querySelector('.category').textContent = note.category;
  card.querySelector('h3').textContent = note.title;
  card.querySelector('.summary').textContent = note.summary;
  card.querySelector('.place').textContent = note.place;
  const button = card.querySelector('.card-open');
  const photoCount = note.gallery?.length ?? 0;
  const photoLabel = photoCount ? (photoCount + Number(Boolean(note.image))) + ' 张照片' : '';
  button.setAttribute('aria-label', '查看详情：' + note.title + (photoLabel ? '，' + photoLabel : ''));
  const photoCountText = button.querySelector('.card-photo-count');
  photoCountText.hidden = !photoLabel;
  photoCountText.textContent = ' · ' + photoLabel;
  button.addEventListener('click', () => openNote(note));
  return card;
}

function render() {
  const term = query.value.trim().toLocaleLowerCase();
  const results = notes.filter(note => (selectedCategory === '全部' || note.category === selectedCategory) &&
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
  cards.replaceChildren(...shown.map(makeCard));
  count.textContent = results.length + ' 条笔记';
  empty.hidden = results.length !== 0;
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

for (const label of ['全部', ...placeCategories]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.category = label;
  button.setAttribute('aria-pressed', String(label === selectedCategory));
  button.addEventListener('click', () => toggleCategory(label));
  filters.append(button);
}

query.addEventListener('input', render);
render();
