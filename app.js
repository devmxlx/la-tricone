'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const mast = $('#mast');
const toggle = $('.mobile-toggle');
const links = $$('#nav a');
const sections = links.map(a => $(a.hash));

function setNavigation(open) {
  mast.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  $('use', toggle).setAttribute('href', open ? '#close' : '#menu');
  if (open) links[0].focus({preventScroll:true});
}
toggle.onclick = () => setNavigation(!mast.classList.contains('open'));
mast.addEventListener('click', event => {
  if (event.target.closest('a, [data-reserve]')) setNavigation(false);
});
document.addEventListener('pointerdown', event => {
  if (!mast.contains(event.target) && mast.classList.contains('open')) setNavigation(false);
});
document.addEventListener('focusin', event => {
  if (!mast.contains(event.target) && mast.classList.contains('open')) setNavigation(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mast.classList.contains('open')) {
    setNavigation(false);
    toggle.focus();
  }
});
matchMedia('(max-width:870px)').addEventListener('change', () => setNavigation(false));
let previousSection = 0;
function updateHeader() {
  mast.classList.toggle('scrolled', scrollY > 26);
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const index = end ? 3 : Math.max(0, sections.findLastIndex(section =>
    section.getBoundingClientRect().top <= Math.max(100, innerHeight * .31)));
  if (index !== previousSection) {
    links[previousSection].removeAttribute('aria-current');
    links[index].setAttribute('aria-current', 'location');
    previousSection = index;
  }
}
addEventListener('scroll', updateHeader, { passive:true });
addEventListener('resize', updateHeader);
addEventListener('load', updateHeader);

// The guest controls the slideshow. A dish stays put while the menu is being read.
const slides = $$('.slide');
const indicators = $$('.lines button');
const title = $('.annotation span');
let currentSlide = 0;
function animateIn(element) {
  element.classList.remove('changed');
  requestAnimationFrame(() => requestAnimationFrame(() => element.classList.add('changed')));
}
function showSlide(index) {
  currentSlide = (index + slides.length) % slides.length;
  slides.forEach((s,i) => {
    s.classList.toggle('active', i === currentSlide);
    indicators[i].setAttribute('aria-pressed', i === currentSlide);
  });
  title.textContent = indicators[currentSlide].getAttribute('aria-label');
  animateIn(title);
}
$('.previous').onclick = () => showSlide(currentSlide - 1);
$('.next').onclick = () => showSlide(currentSlide + 1);
indicators.forEach((button, i) => button.onclick = () => showSlide(i));
$('.slider-controls').onkeydown = event => {
  if (['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    showSlide(currentSlide + (event.key === 'ArrowLeft' ? -1 : 1));
    indicators[currentSlide].focus({preventScroll:true});
  }
};
let startPoint;
$('#start').addEventListener('touchstart', event => {
  startPoint = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
$('#start').addEventListener('touchend', event => {
  if (!startPoint) return;
  const dx = event.changedTouches[0].clientX - startPoint.clientX;
  const dy = event.changedTouches[0].clientY - startPoint.clientY;
  if (Math.abs(dx) > 48 && Math.abs(dx) > 1.65 * Math.abs(dy)) showSlide(currentSlide + (dx < 0 ? 1 : -1));
  startPoint = null;
}, {passive:true});

// One source of menu data powers categories, search and locally stored favorites.
const groups = Object.keys(menuData);
const dishes = groups.flatMap(group => menuData[group].map(([id,name,details,price]) =>
  ({id,name,details,price,group})));
const photos = {
  'Pizza':['pizza','Pizza Margherita',50],
  'Pasta':['pasta','Spaghetti mit Venusmuscheln',81],
  'Antipasti':['antipasti','Bruschetta mit Tomaten und Basilikum',50],
  'Salate':['insalata','Gemischter Salat mit Tomaten, Oliven und Gurken',50],
  'Fleisch & Fisch':['tagliata','Tagliata mit Rucola und Parmesan',50],
  'Dolci':['tiramisu','Tiramisù mit Kakao',79],
  'Getränke':['vino','Zwei Weingläser im Abendlicht',50]
};
const shortNames = ['Pizzen','Pastagerichte','Vorspeisen','Salate','Gerichte','Desserts','Getränke'];
const money = new Intl.NumberFormat('de-DE',{ style:'currency', currency:'EUR' });
const list = $('#dishes');
const categoryBar = $('.categories');
const extra = $('#more');
const fav = $('#favorites');
const searchButton = $('#search-toggle');
const query = $('#query');
const searchBox = $('#search-area');
const stateBar = $('#menu-state');
const artwork = $('#menu-photo');
const empty = $('#empty');
const storageKey = 'la-tricone.merkliste.v1';
let saved = new Set();
try {
  const ids = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(ids)) saved = new Set(ids.filter(id => dishes.some(d => d.id === id)));
} catch { /* Local storage can be disabled. Keep in-memory favorites. */ }
let selected = 'Pizza';
let favoritesOnly = false;
let expanded = false;
function normalize(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/['’]/g,'');
}
function findDishes(term) {
  const parts = normalize(term).split(/\s+/);
  return dishes.filter(d => {
    if (favoritesOnly && !saved.has(d.id)) return false;
    if (!term.trim()) return favoritesOnly || d.group === selected;
    const target = normalize([d.name,d.group,d.details,d.id===305?'Pinsa':''].join(' '));
    return parts.every(part => /^#?\d+$/.test(part)
      ? d.id === Number(part.replace('#','')) : target.includes(part));
  });
}
function displayFavorites() {
  const count = $('span',fav);
  count.textContent = String(saved.size);
  count.hidden = !saved.size;
  fav.setAttribute('aria-pressed',favoritesOnly);
  fav.setAttribute('aria-label',favoritesOnly ? 'Merkliste schließen' : 'Merkliste anzeigen (' + saved.size + ')');
}
function setHeart(button,dish) {
  const marked = saved.has(dish.id);
  const label = dish.name + (marked ? ' von der Merkliste entfernen' : ' merken');
  button.setAttribute('aria-pressed',marked);
  button.setAttribute('aria-label',label);
  button.title = label;
}
function toggleHeart(button,dish) {
  const index = [...list.children].indexOf(button.closest('li'));
  if (saved.has(dish.id)) saved.delete(dish.id);
  else saved.add(dish.id);
  try { localStorage.setItem(storageKey,JSON.stringify([...saved])); } catch {}
  if (favoritesOnly) {
    renderMenu();
    const remaining = $$('.heart',list);
    (remaining[Math.min(index, remaining.length - 1)] || fav).focus({preventScroll:true});
  } else {
    setHeart(button,dish);
    displayFavorites();
    $('#menu-live').textContent = dish.name + (saved.has(dish.id) ? ' gemerkt' : ' entfernt');
  }
}
function createRow(dish,showGroup) {
  const li = document.createElement('li');
  li.className = 'dish';
  const info = document.createElement('div');
  if (showGroup) {
    const category = document.createElement('div');
    category.className = 'kind';
    category.textContent = dish.group + ' · Nr. ' + dish.id;
    info.append(category);
  }
  const name = document.createElement('h3');
  name.textContent = dish.name;
  info.append(name);
  if (dish.details) {
    const ingredients = document.createElement('p');
    ingredients.textContent = dish.details;
    info.append(ingredients);
  }
  const price = document.createElement('span');
  price.className = 'price';
  price.textContent = money.format(dish.price);
  const button = document.createElement('button');
  button.className = 'icon-btn heart';
  button.innerHTML = '<svg aria-hidden="true" class="icon"><use href="#heart"/></svg>';
  setHeart(button,dish);
  button.onclick = () => toggleHeart(button,dish);
  li.append(info,price,button);
  return li;
}
function renderMenu() {
  const term = query.value.trim();
  const mixed = !!term || favoritesOnly;
  const matches = findDishes(term);
  const group = mixed && matches.length ? matches[0].group : selected;
  const [file,alt,offset] = photos[group];
  const src = 'assets/' + file + '.webp';
  if (artwork.getAttribute('src') !== src) {
    artwork.src = src;
    artwork.alt = alt;
    artwork.style.objectPosition = offset + '% 50%';
    animateIn(artwork);
  }
  displayFavorites();
  categoryBar.hidden = mixed;
  stateBar.hidden = !mixed;
  const count = matches.length;
  const summary = favoritesOnly ? 'Merkliste (' + count + ')' : count + ' Treffer';
  $('span',stateBar).textContent = summary;
  $('#menu-live').textContent = mixed ? summary : selected + ', ' + count + ' Einträge';
  $$('.categories button').forEach(button => button.setAttribute('aria-pressed',button.textContent === selected));
  const allowExpand = !mixed && count > 6;
  const visible = allowExpand && !expanded ? matches.slice(0,5) : matches;
  list.replaceChildren(...visible.map(dish => createRow(dish,mixed)));
  extra.hidden = !allowExpand;
  extra.setAttribute('aria-expanded',expanded);
  $('span',extra).textContent = expanded ? 'Weniger anzeigen' : 'Alle ' + count + ' ' + shortNames[groups.indexOf(selected)] + ' anzeigen';
  $('#sides').hidden = mixed || selected !== 'Fleisch & Fisch';
  empty.hidden = count > 0;
  if (!count) {
    $('h3',empty).textContent = term ? 'Keine Treffer' : 'Deine Merkliste ist leer';
    $('p',empty).textContent = term ? 'Versuche eine andere Zutat oder einen kürzeren Namen.' : 'Tippe auf das Herz neben einem Gericht, um es hier zu speichern.';
    $('button',empty).textContent = term ? 'Suche zurücksetzen' : 'Gerichte entdecken';
  }
  requestAnimationFrame(updateHeader);
}
function setSearch(open) {
  searchBox.hidden = !open;
  searchButton.setAttribute('aria-expanded',open);
  if (open) query.focus({preventScroll:true});
  else query.value = '';
}
function resetMenu() {
  favoritesOnly = false;
  setSearch(false);
  renderMenu();
}
groups.forEach(group => {
  const button = document.createElement('button');
  button.textContent = group;
  button.onclick = () => {
    selected = group;
    expanded = false;
    resetMenu();
  };
  categoryBar.append(button);
});
extra.onclick = () => {
  expanded = !expanded;
  renderMenu();
  if (expanded) {
    const firstNewRow = list.children[5];
    $('.heart',firstNewRow).focus({preventScroll:true});
    firstNewRow.scrollIntoView({block:'nearest'});
  } else {
    $('#speisekarte').scrollIntoView();
  }
};
searchButton.onclick = () => {
  favoritesOnly = false;
  setSearch(searchBox.hidden);
  renderMenu();
};
query.oninput = renderMenu;
$('button',searchBox).onclick = () => {
  setSearch(false);
  renderMenu();
  searchButton.focus({preventScroll:true});
};
query.onkeydown = event => {
  if (event.key==='Escape') {
    event.preventDefault();
    $('button',searchBox).click();
  }
};
fav.onclick = () => {
  favoritesOnly = !favoritesOnly;
  setSearch(false);
  renderMenu();
};
$('button',stateBar).onclick = resetMenu;
$('button',empty).onclick = () => {
  if (!query.value.trim()) return resetMenu();
  query.value = '';
  renderMenu();
  query.focus();
};
renderMenu();

// Prepare a phone call. No booking is sent and no table availability is assumed.
const dateInput = $('#date');
const timeInput = $('#time');
const party = $('#party');
const note = $('#schedule-note');
const reservation = $('#reservation');
const clock = new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
const prettyDate = new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
function timeInHeppenheim() {
  const parts = Object.fromEntries(clock.formatToParts(new Date()).map(({type,value}) => [type,value]));
  return {date:[parts.year,parts.month,parts.day].join('-'),minutes:Number(parts.hour)*60+Number(parts.minute)};
}
function nextDate(date) {
  const tomorrow = new Date(date+'T12:00:00Z');
  tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
  return tomorrow.toISOString().slice(0,10);
}
function serviceTimes(date,now) {
  if (!date || date < now.date) return [];
  const weekday = new Date(date+'T12:00:00Z').getUTCDay();
  if (weekday === 1) return [];
  const periods = weekday===0 ? [[690,810],[1050,1290]] : [[1050,1290]];
  const options = [];
  for (const [from,to] of periods) {
    for(let i=from;i<=to;i+=30) {
      if (date === now.date && i <= now.minutes) continue;
      options.push(String(Math.floor(i/60)).padStart(2,'0') + ':' + String(i%60).padStart(2,'0'));
    }
  }
  return options;
}
function refreshTimes(init=false) {
  const now = timeInHeppenheim();
  dateInput.min = now.date;
  if (init && !serviceTimes(dateInput.value,now).length) {
    let candidate = now.date;
    while (!serviceTimes(candidate,now).length) candidate = nextDate(candidate);
    dateInput.value = candidate;
  }
  const date = dateInput.value;
  const times = serviceTimes(date,now);
  const previous = timeInput.value;
  timeInput.replaceChildren(...times.map(time => new Option(time+' Uhr',time)));
  timeInput.disabled = !times.length;
  if (times.length) {
    timeInput.value = times.includes(previous) ? previous : times.includes('19:00') ? '19:00' : times[0];
    summarize();
  } else {
    note.classList.add('error');
    note.textContent = !date || date < now.date ? 'Bitte wähle heute oder ein späteres Datum.' :
      new Date(date+'T12:00:00Z').getUTCDay() === 1 ? 'Montags ist Ruhetag. Bitte wähle einen anderen Tag.' :
      'Für heute gibt es keine weiteren Uhrzeiten. Bitte wähle einen anderen Tag.';
  }
}
function summarize() {
  if (timeInput.disabled) return;
  const formatted = prettyDate.format(new Date(dateInput.value+'T12:00:00Z'));
  note.classList.remove('error');
  note.textContent = formatted+' · '+timeInput.value+' Uhr · '+party.value+(party.value==='1'?' Person':' Personen');
}
function adjustParty(delta) {
  const guests = Math.min(99,Math.max(1,Number(party.value)+delta));
  party.value = String(guests);
  $('#less').disabled = guests === 1;
  $('#plus').disabled = guests === 99;
  summarize();
}
$('#less').onclick = () => adjustParty(-1);
$('#plus').onclick = () => adjustParty(1);
dateInput.onchange = () => refreshTimes();
timeInput.onchange = summarize;
$$('[data-reserve]').forEach(button => button.onclick = () => {
  refreshTimes(true);
  reservation.showModal();
});
$$('[data-info]').forEach(button => button.onclick = () => {
  $('#info-title').textContent = button.textContent;
  $('#credits').hidden = button.dataset.info !== 'credits';
  $('#privacy').hidden = button.dataset.info !== 'privacy';
  $('#info').showModal();
});
$$('dialog').forEach(modal => {
  $('.dismiss',modal).onclick = () => modal.close();
  modal.onclick = event => {
    if(event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if(event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
  };
});
