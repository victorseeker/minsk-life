const order = ['景点公园','咖啡店铺','餐饮夜生活','运动体验','演出博物馆','交通与生活','明斯克周边'];
const notes = window.minskNotes;
const filters = document.querySelector('#filters');
const cards = document.querySelector('#cards');
const query = document.querySelector('#query');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const template = document.querySelector('#card-template');
let category = '全部';

function makeCard(note) {
  const card = template.content.cloneNode(true);
  card.querySelector('img').src = note.image;
  card.querySelector('.category').textContent = note.category;
  card.querySelector('h3').textContent = note.title;
  card.querySelector('.summary').textContent = note.summary;
  card.querySelector('.place').textContent = note.place;
  if (note.tip) {
    const tip = card.querySelector('.tip');
    tip.textContent = note.tip;
    tip.hidden = false;
  }
  const source = card.querySelector('.source');
  source.href = note.link;
  source.setAttribute('aria-label', '在小红书阅读原帖：' + note.title);
  return card;
}

function render() {
  const term = query.value.trim().toLocaleLowerCase();
  const results = notes.filter(note => (category === '全部' || note.category === category) &&
    [note.title, note.originalTitle, note.summary, note.place, note.category].some(value => value.toLocaleLowerCase().includes(term)));
  cards.replaceChildren(...results.map(makeCard));
  count.textContent = results.length + ' 条笔记';
  empty.hidden = results.length !== 0;
}

for (const label of ['全部', ...order]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-pressed', String(label === category));
  button.addEventListener('click', () => {
    category = label;
    for (const choice of filters.children) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    render();
  });
  filters.append(button);
}

query.addEventListener('input', render);
render();
