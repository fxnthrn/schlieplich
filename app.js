import { api, DEMO } from './api.js';
import { icon } from './icons.js';

const app = document.getElementById('app');
const tabs = document.getElementById('tabs');
const S = { d: null, todoFilter: 'all', todoCat: null };

// ------------------------------------------------------------
// Konstanten
// ------------------------------------------------------------
// Reihenfolge = Weg durch den Supermarkt
const SHOP_CATS = ['Obst & Gemüse', 'Brot & Backwaren', 'Kühlregal', 'Fleisch & Fisch', 'Tiefkühl', 'Vorrat',
  'Süßes & Snacks', 'Getränke', 'Drogerie', 'Haushalt', 'Sonstiges'];
// Erste Schätzung für neue Artikel; danach merkt sich die App eure Zuordnung
const GUESS = {
  'Obst & Gemüse': 'apfel äpfel banane birne orange zitrone limette beere traube kiwi mango avocado tomate gurke paprika zwiebel knoblauch kartoffel möhre karotte salat spinat brokkoli zucchini aubergine pilz champignon lauch ingwer kräuter petersilie basilikum koriander frühlingszwiebel kohl rucola süßkartoffel kürbis obst gemüse',
  'Brot & Backwaren': 'brot brötchen toast baguette croissant brezel knäcke wrap tortilla',
  'Kühlregal': 'milch joghurt quark käse butter sahne schmand frischkäse mozzarella feta parmesan ei eier tofu hummus aufstrich skyr kefir margarine',
  'Fleisch & Fisch': 'fleisch hähnchen huhn hack rind schwein wurst schinken salami lachs fisch thunfisch garnelen speck',
  'Tiefkühl': 'tiefkühl tk pizza eis erbsen pommes',
  'Vorrat': 'nudeln pasta spaghetti reis linsen bohnen kichererbsen mehl zucker salz pfeffer öl essig gewürz brühe tomatenmark passata dose müsli haferflocken nüsse mandeln honig marmelade senf ketchup mayo sojasauce kaffee tee backpulver hefe',
  'Süßes & Snacks': 'schokolade chips kekse gummibärchen snack riegel popcorn süßigkeiten',
  'Getränke': 'wasser saft cola bier wein sprudel limo mate hafermilch sojamilch',
  'Drogerie': 'shampoo duschgel zahnpasta zahnbürste deo seife creme tampons binden rasier wattepads taschentücher pflaster',
  'Haushalt': 'spülmittel klopapier toilettenpapier küchenrolle müllbeutel waschmittel reiniger schwamm alufolie backpapier frischhaltefolie spültabs batterien glühbirne kerzen',
};
const TODO_CATS = [
  ['Termine', 'cal'], ['Gesundheit', 'health'], ['Wohnung', 'home'], ['Reisen', 'plane'],
  ['Freunde & Familie', 'users'], ['Erledigungen', 'mail'], ['Sonstiges', 'pin'],
];
const TODO_ICON = Object.fromEntries(TODO_CATS);
const TODO_TINT = { Termine: 'sky', Gesundheit: 'coral', Wohnung: 'mint', Reisen: 'violet', 'Freunde & Familie': 'coral', Erledigungen: 'sky' };
const catIcon = (c, size = 14) => `<span class="cat" style="--cc:var(--${TODO_TINT[c] || 'muted'})">${icon(TODO_ICON[c] || 'pin', size)}</span>`;
const HEART = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4 6.9 4c2.2 0 3.9 1.2 5.1 3 1.2-1.8 2.9-3 5.1-3C21 4 23.1 8.2 21.6 11.7 19.5 16.4 12 21 12 21z"/></svg>';
const wordmark = (cls = '') => `<span class="wm ${cls}">Schlieplich${HEART}</span>`;

// ------------------------------------------------------------
// Helfer
// ------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (sel, root = document) => root.querySelector(sel);
const isoDay = (d) => d.toLocaleDateString('sv-SE');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const TODAY = () => isoDay(new Date());

function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button class="toast-btn">${esc(action.label)}</button>` : '');
  t.classList.add('show');
  if (action) $('.toast-btn', t).onclick = () => { t.classList.remove('show'); action.fn(); };
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), action ? 4500 : 2600);
}
async function guard(fn) {
  try { return await fn(); } catch (e) { if (e.message === 'Abgebrochen') return; console.error(e); toast('Fehler: ' + (e.message || e)); }
}
function guessCat(name) {
  const key = name.trim().toLowerCase();
  const known = S.d.catalog.find((c) => c.key === key);
  if (known) return known.category;
  const words = key.split(/\s+/);
  for (const [cat, list] of Object.entries(GUESS)) {
    for (const w of list.split(' ')) if (words.some((x) => x === w || (w.length > 3 && x.includes(w)))) return cat;
  }
  return 'Sonstiges';
}
// "2 Milch", "Milch 2x", "500g Hack" → {name, qty}
function parseItem(raw) {
  let s = raw.trim().replace(/\s+/g, ' '), qty = null, m;
  if ((m = s.match(/^(\d+[.,]?\d*\s?(?:x|stk|g|kg|ml|l|pck|packungen?|dosen?|flaschen?)?)\s+(.+)$/i))) { qty = m[1]; s = m[2]; }
  else if ((m = s.match(/^(.+?)\s+(\d+[.,]?\d*\s?(?:x|stk|g|kg|ml|l)?)$/i))) { s = m[1]; qty = m[2]; }
  return { name: s.charAt(0).toUpperCase() + s.slice(1), qty: qty?.replace(/x$/i, '') || null };
}
function fmtDue(t) {
  if (!t.due_date) return '';
  const d = new Date(t.due_date + 'T00:00'), diff = Math.round((d - new Date(TODAY() + 'T00:00')) / 864e5);
  let s = diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : diff === -1 ? 'Gestern'
    : d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  if (t.due_time) s += ', ' + t.due_time.slice(0, 5);
  return s;
}
function calendarLink(t) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: t.title, ctz: 'Europe/Berlin' });
  if (t.note) p.set('details', t.note);
  const d = t.due_date.replaceAll('-', '');
  if (t.due_time) {
    const [h, m] = t.due_time.split(':').map(Number);
    const end = new Date(2000, 0, 1, h + 1, m);
    const endDay = h === 23 ? isoDay(addDays(new Date(t.due_date + 'T00:00'), 1)).replaceAll('-', '') : d;
    const hm = (x, y) => String(x).padStart(2, '0') + String(y).padStart(2, '0') + '00';
    p.set('dates', `${d}T${hm(h, m)}/${endDay}T${hm(end.getHours(), end.getMinutes())}`);
  } else {
    p.set('dates', `${d}/${isoDay(addDays(new Date(t.due_date + 'T00:00'), 1)).replaceAll('-', '')}`);
  }
  return 'https://calendar.google.com/calendar/render?' + p;
}
const member = (id) => S.d.byMember[id];
const nameOf = (id) => (id === S.d.me ? 'Ich' : member(id)?.name || '?');

function derive(d) {
  d.byMember = Object.fromEntries(d.members.map((m) => [m.id, m]));
  d.meM = d.byMember[d.me];
  d.other = d.members.find((m) => m.id !== d.me);
  return d;
}
async function refresh() { S.d = derive(await api.loadAll()); }

// ------------------------------------------------------------
// Start & Routing
// ------------------------------------------------------------
async function boot() {
  if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  const uid = await guard(() => api.init());
  if (!uid) return renderLogin();
  await guard(refresh);
  if (!S.d) { app.innerHTML = '<p class="muted">Daten konnten nicht geladen werden.</p><button class="secondary" onclick="location.reload()">Neu laden</button>'; return; }
  if (!S.d.meM) {
    app.innerHTML = '<div class="card"><h2>Kein Zugriff</h2><p class="muted">Dein Account ist nicht als Mitglied eingetragen.</p><button id="lo">Abmelden</button></div>';
    $('#lo').onclick = async () => { await api.signOut(); location.reload(); };
    return;
  }
  tabs.hidden = false;
  for (const a of tabs.querySelectorAll('a')) a.insertAdjacentHTML('afterbegin', icon({ home: 'home', shop: 'cart', todos: 'todo', inv: 'box', more: 'more' }[a.dataset.tab], 23));
  addEventListener('hashchange', route);
  // Live-Sync: Änderungen von der anderen Person sofort übernehmen
  let timer;
  api.subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select')) return;
      await guard(refresh); rerender();
    }, 250);
  });
  route();
}

function route() {
  if (S.goto) { const g = S.goto; S.goto = null; route.keep = false; location.hash = '#inv/' + g; return; }
  const [view, arg] = (location.hash.slice(1) || 'home').split('/');
  const full = !route.keep;
  if (full) $('#toast').classList.remove('show');
  for (const a of tabs.querySelectorAll('a')) a.classList.toggle('active', a.dataset.tab === view);
  ({ home: renderHome, shop: renderShop, todos: renderTodos, inv: () => renderInv(arg), more: renderMore }[view] || renderHome)();
  animate(full);
  loadPhotos();
  if (full) scrollTo(0, 0);
  route.keep = false;
}

// ------------------------------------------------------------
// Animationen: Einblenden beim Scrollen, Zahlen hochzählen, Balken füllen
// ------------------------------------------------------------
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el) {
  const to = +el.dataset.count, t0 = performance.now(), dur = 700 + Math.min(to, 30) * 15;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
    if (p < 1) requestAnimationFrame(step);
  };
  el.textContent = '0'; requestAnimationFrame(step);
}
function animate(full) {
  app.classList.toggle('anim', full && !REDUCED);
  if (!full || REDUCED) return;
  const io = new IntersectionObserver((entries) => {
    let k = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      if (el.classList.contains('reveal')) el.style.setProperty('--d', Math.min(k++, 10) * 45 + 'ms');
      el.classList.add('in');
      if (el.dataset.count) countUp(el);
      io.unobserve(el);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
  for (const el of app.querySelectorAll('h1, h2, h3, .stat, .card.list > *, .card.people, .empty, .tile, .addbar, .seg, .chips, .photo, .photo-add, .searchbar, button.block, .hint-card')) { el.classList.add('reveal'); io.observe(el); }
  for (const el of app.querySelectorAll('.bar, [data-count]')) io.observe(el);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rerender = () => { route.keep = true; route(); };

// ------------------------------------------------------------
// Login
// ------------------------------------------------------------
function renderLogin() {
  tabs.hidden = true;
  app.innerHTML = `
    <div style="margin:18vh 0 8px">${wordmark('big')}</div>
    <p class="muted" style="margin-bottom:28px">Melde dich mit deinem Account von Schönes Schrubben an.</p>
    <form id="login">
      <label for="em">E-Mail</label><input id="em" type="email" autocomplete="username" required>
      <label for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password" required>
      <button class="block" style="margin-top:22px">Anmelden</button>
    </form>`;
  $('#login').onsubmit = async (e) => {
    e.preventDefault();
    const ok = await guard(async () => { await api.signIn(e.target.em.value.trim(), e.target.pw.value); return true; });
    if (ok) location.reload();
  };
}

// ------------------------------------------------------------
// Start
// ------------------------------------------------------------
function openTodos() { return S.d.todos.filter((t) => !t.done); }
function isMine(t) { return !t.assignee || t.assignee === S.d.me; }

function renderHome() {
  const d = S.d, h = new Date().getHours();
  const hi = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const now = Date.now(), DAY = 864e5;
  const shopOpen = d.shop.filter((i) => !i.checked).length;
  const inCart = d.shop.filter((i) => i.checked && now - new Date(i.checked_at) < DAY).length;
  const open = openTodos();
  const doneWeek = d.todos.filter((t) => t.done && now - new Date(t.done_at) < 7 * DAY);
  const byDue = (a, b) => (a.due_date + (a.due_time || '')).localeCompare(b.due_date + (b.due_time || ''));
  const due = open.filter((t) => t.due_date && t.due_date <= TODAY() && isMine(t)).sort(byDue);
  const week = open.filter((t) => t.due_date && t.due_date > TODAY() && t.due_date <= isoDay(addDays(new Date(), 7))).sort(byDue);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  // Wer hat diese Woche was geschafft?
  const people = d.members.map((m) => ({
    m, todos: doneWeek.filter((t) => t.done_by === m.id).length,
    shop: d.shop.filter((i) => i.checked && i.checked_by === m.id && now - new Date(i.checked_at) < 7 * DAY).length,
  }));
  const max = Math.max(1, ...people.map((p) => Math.max(p.todos, p.shop)));
  const placesN = d.places.length, itemsN = d.items.length;
  const nav = (href, ic, name, meta, tint) => `
    <a class="nav tint-${tint}" href="${href}"><span class="ico">${icon(ic, 19)}</span>
      <span class="grow"><div class="name">${name}</div><div class="meta">${meta}</div></span>
      ${icon(href.startsWith('..') ? 'ext' : 'chev', 18, 'chev')}</a>`;
  app.innerHTML = `
    <div class="glow"></div>
    ${DEMO ? '<div class="banner">Demo-Modus · Daten bleiben nur in diesem Browser</div>' : ''}
    <div class="topbar">${wordmark()}<a class="avatar" href="#more" style="background:${esc(d.meM.color)}">${esc(d.meM.name.slice(0, 1).toUpperCase())}</a></div>
    <p class="muted small" style="margin:22px 0 0">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>${hi}, <span class="accent">${esc(d.meM.name)}</span></h1>
    <div class="stats">
      <a class="card stat tint-violet" href="#shop"><div class="label">${icon('cart', 15)} Einkauf</div>
        <div class="val" data-count="${shopOpen}">${shopOpen}</div><div class="sub">${inCart ? `${inCart} schon im Wagen` : 'auf der Liste'}</div>
        <div class="bar"><i style="--w:${pct(inCart, inCart + shopOpen)}%"></i></div></a>
      <a class="card stat tint-coral" href="#todos"><div class="label">${icon('todo', 15)} To-Dos</div>
        <div class="val" data-count="${open.length}">${open.length}</div><div class="sub">${due.length ? `<span class="warn">${due.length} fällig</span>` : 'offen'} · ${doneWeek.length} erledigt</div>
        <div class="bar"><i style="--w:${pct(doneWeek.length, doneWeek.length + open.length)}%"></i></div></a>
    </div>
    ${due.length ? `<h2>Heute</h2><div class="card list">${due.slice(0, 6).map(todoRow).join('')}</div>` : ''}
    ${week.length ? `<h2>Nächste 7 Tage</h2><div class="card list">${week.slice(0, 5).map(todoRow).join('')}</div>` : ''}
    <h2>Diese Woche</h2>
    <div class="card people">
      ${people.map((p) => `
        <div class="person">
          <div class="row spread"><span class="row" style="gap:8px"><span class="legend-dot" style="background:${esc(p.m.color)}"></span><b>${esc(p.m.name)}</b></span>
            <span class="muted small"><span class="n" data-count="${p.todos}">${p.todos}</span> To-Dos · <span class="n" data-count="${p.shop}">${p.shop}</span> Einkäufe</span></div>
          <div class="bar" style="--tc:${esc(p.m.color)}"><i style="--w:${pct(p.todos, max)}%"></i></div>
          <div class="bar" style="--tc:${esc(p.m.color)};opacity:.45;margin-top:5px;height:4px"><i style="--w:${pct(p.shop, max)}%"></i></div>
        </div>`).join('')}
      <div class="muted small">Oben To-Dos, unten abgehakte Einkäufe · letzte 7 Tage</div>
    </div>
    <h2>Bereiche</h2>
    <div class="card list">
      ${nav('#shop', 'cart', 'Einkauf', 'Liste und Stammartikel', 'violet')}
      ${nav('#todos', 'todo', 'To-Dos', 'Termine, Wohnung, Reisen …', 'coral')}
      ${nav('#inv', 'box', 'Inventar', placesN ? `${placesN} Orte · ${itemsN} Dinge` : 'Wo ist was?', 'sky')}
      ${nav('../putzplan/', 'clean', 'Putzen', 'Schönes Schrubben', 'mint')}
    </div>`;
  bindTodoRows();
}

// ------------------------------------------------------------
// Einkauf
// ------------------------------------------------------------
function renderShop() {
  const d = S.d;
  const open = d.shop.filter((i) => !i.checked);
  const done = d.shop.filter((i) => i.checked).sort((a, b) => (b.checked_at || '').localeCompare(a.checked_at || ''));
  const openNames = new Set(open.map((i) => i.name.toLowerCase()));
  const missingStaples = d.staples.filter((s) => !openNames.has(s.name.toLowerCase()));
  const groups = SHOP_CATS.map((c) => [c, open.filter((i) => i.category === c)]).filter(([, l]) => l.length);
  // Artikel, die ihr oft kauft, aber gerade nicht auf der Liste stehen
  const quick = d.catalog.filter((c) => !openNames.has(c.key)).slice(0, 12);

  app.innerHTML = `
    <div class="row spread"><h1>Einkauf</h1><span class="muted num">${open.length ? `${open.length} offen` : ''}</span></div>
    <form id="add" class="addbar">
      <input id="q" placeholder="2 Milch, Tomaten, …" autocomplete="off" enterkeyhint="done">
      <button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button>
    </form>
    <div id="sugg" class="chips"></div>
    ${missingStaples.length ? `<button class="secondary block" id="staples" style="margin-top:12px">${icon('repeat', 17)} Wocheneinkauf hinzufügen · ${missingStaples.length}</button>` : ''}
    ${open.length ? groups.map(([c, l]) => `
      <h3>${esc(c)}</h3>
      <div class="card list">${l.map((i) => `
        <div class="task shop" data-id="${i.id}">
          <div class="box"></div>
          <div class="grow"><div class="t">${esc(i.name)}${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div>${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</div>
          ${i.added_by && i.added_by !== d.me ? `<span class="dot" style="background:${esc(member(i.added_by)?.color)}" title="von ${esc(nameOf(i.added_by))}"></span>` : ''}
          <button class="x edit" aria-label="Bearbeiten">${icon('dots', 18)}</button>
        </div>`).join('')}
      </div>`).join('') : `<div class="empty">${icon('cart', 32)}<p>Die Liste ist leer.</p></div>`}
    ${quick.length ? `<h3>Oft gekauft</h3><div class="chips">${quick.map((c) => `<button class="chip" data-quick="${esc(c.name)}">${icon('plus', 14)} ${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${done.length ? `<details ${S.showDone ? 'open' : ''} id="donebox"><summary>${icon('chev', 16)} Im Wagen · ${done.length}</summary>
      <div class="card list">${done.slice(0, 40).map((i) => `
        <div class="task shop done" data-id="${i.id}"><div class="box">${icon('check')}</div>
          <div class="t grow">${esc(i.name)}${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div>
          <span class="muted small">${esc(i.checked_by ? nameOf(i.checked_by) : '')}</span>
        </div>`).join('')}</div>
      <button class="danger block" id="clear">${icon('trash', 16)} Liste aufräumen</button>
    </details>` : ''}`;

  const q = $('#q'), sugg = $('#sugg');
  const showSugg = () => {
    const v = q.value.trim().toLowerCase();
    if (!v) { sugg.innerHTML = ''; return; }
    const { name } = parseItem(q.value);
    const n = name.toLowerCase();
    const hits = d.catalog.filter((c) => c.key.startsWith(n) || (n.length > 2 && c.key.includes(n))).slice(0, 6);
    sugg.innerHTML = hits.map((c) => `<button type="button" class="chip" data-s="${esc(c.name)}">${esc(c.name)}</button>`).join('')
      + (name ? `<span class="muted small hint">→ ${esc(guessCat(name))}</span>` : '');
  };
  q.oninput = showSugg;
  sugg.onclick = (e) => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    const { qty } = parseItem(q.value);
    addItems([{ name: b.dataset.s, qty }]); q.value = ''; sugg.innerHTML = ''; q.focus();
  };
  $('#add').onsubmit = (e) => {
    e.preventDefault();
    // Mehrere auf einmal: "Milch, Eier, Brot"
    const items = q.value.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map(parseItem);
    if (!items.length) return;
    addItems(items); q.value = ''; sugg.innerHTML = ''; q.focus();
  };
  if ($('#staples')) $('#staples').onclick = () => addItems(missingStaples.map(({ name, qty, category }) => ({ name, qty, category })), true);
  for (const b of app.querySelectorAll('[data-quick]')) b.onclick = () => addItems([{ name: b.dataset.quick }]);
  for (const row of app.querySelectorAll('.task.shop')) {
    row.onclick = (e) => {
      const item = d.shop.find((i) => i.id === row.dataset.id);
      if (e.target.closest('.edit')) return editShopItem(item);
      toggleItem(item, row);
    };
  }
  const db = $('#donebox'); if (db) db.ontoggle = () => { S.showDone = db.open; };
  if ($('#clear')) $('#clear').onclick = () => guard(async () => {
    await api.remove('shop_items', done.map((i) => i.id));
    await refresh(); rerender(); toast('Erledigte entfernt');
  });
}

async function addItems(items, staples = false) {
  const open = new Set(S.d.shop.filter((i) => !i.checked).map((i) => i.name.toLowerCase()));
  const rows = items.filter((i) => !open.has(i.name.toLowerCase()))
    .map((i) => ({ name: i.name, qty: i.qty || null, category: i.category || guessCat(i.name) }));
  const dup = items.length - rows.length;
  if (!rows.length) return toast(dup === 1 ? 'Steht schon auf der Liste' : 'Steht alles schon drauf');
  await guard(async () => {
    const added = await api.insert('shop_items', rows);
    S.d.shop.push(...added);
    for (const r of added) {
      const key = r.name.toLowerCase(), c = S.d.catalog.find((x) => x.key === key);
      if (c) { c.use_count++; c.category = r.category; } else S.d.catalog.push({ key, name: r.name, category: r.category, use_count: 1 });
    }
    rerender();
    if (staples) toast(`${rows.length} Stammartikel hinzugefügt`);
    else if (dup) toast(`${rows.length} hinzugefügt, ${dup} stand schon drauf`);
  });
  $('#q')?.focus();
}

async function toggleItem(item, row) {
  const checked = !item.checked;
  if (row && checked && !REDUCED) { row.classList.add('checking', 'leaving'); await sleep(480); }
  const patch = { checked, checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? S.d.me : null };
  Object.assign(item, patch); rerender();
  await guard(() => api.update('shop_items', item.id, patch));
}

function editShopItem(item) {
  dialog(`
    <h2>Artikel</h2>
    <label>Name</label><input name="name" value="${esc(item.name)}" required>
    <label>Menge</label><input name="qty" value="${esc(item.qty || '')}" placeholder="z. B. 2 oder 500 g">
    <label>Kategorie</label><select name="category">${SHOP_CATS.map((c) => `<option ${c === item.category ? 'selected' : ''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
    <label>Notiz</label><input name="note" value="${esc(item.note || '')}" placeholder="z. B. die laktosefreie">
    <label class="check"><input type="checkbox" name="staple" ${S.d.staples.some((s) => s.name.toLowerCase() === item.name.toLowerCase()) ? 'checked' : ''}> Stammartikel (jede Woche)</label>
    <div class="row" style="margin-top:18px"><button type="button" class="danger" data-del>Löschen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const patch = { name: f.name.value.trim(), qty: f.qty.value.trim() || null, category: f.category.value, note: f.note.value.trim() || null };
    await api.update('shop_items', item.id, patch);
    await setStaple(patch, f.staple.checked);
  },
  async () => { await api.remove('shop_items', item.id); });
}

async function setStaple(item, on) {
  const ex = S.d.staples.find((s) => s.name.toLowerCase() === item.name.toLowerCase());
  if (on && !ex) await api.insert('shop_staples', [{ name: item.name, qty: item.qty, category: item.category, sort: S.d.staples.length }]);
  if (on && ex) await api.update('shop_staples', ex.id, { qty: item.qty, category: item.category });
  if (!on && ex) await api.remove('shop_staples', ex.id);
}

// ------------------------------------------------------------
// To-Dos
// ------------------------------------------------------------
function todoRow(t) {
  const who = t.assignee ? member(t.assignee) : null;
  const overdue = !t.done && t.due_date && t.due_date < TODAY();
  return `
    <div class="task todo ${t.done ? 'done' : ''}" data-id="${t.id}">
      <div class="box">${t.done ? icon('check') : ''}</div>
      <div class="grow">
        <div class="t">${esc(t.title)}</div>
        <div class="meta">${catIcon(t.category)}${t.due_date ? `<span class="${overdue ? 'warn' : ''}">${esc(fmtDue(t))}</span><span>·</span>` : ''}${t.private ? `${icon('lock')}Privat` : who ? `<span class="dot" style="background:${esc(who.color)}"></span>${esc(nameOf(t.assignee))}` : 'Zusammen'}${t.note ? `<span>·</span>${icon('note')}` : ''}</div>
      </div>
    </div>`;
}
function bindTodoRows() {
  for (const row of app.querySelectorAll('.task.todo')) {
    row.onclick = (e) => {
      const t = S.d.todos.find((x) => x.id === row.dataset.id);
      if (e.target.closest('.box')) return toggleTodo(t, row);
      editTodo(t);
    };
  }
}
async function toggleTodo(t, row) {
  const done = !t.done;
  if (row && done && !REDUCED) { row.classList.add('checking', 'leaving'); row.querySelector('.box').innerHTML = icon('check'); await sleep(480); }
  const patch = { done, done_at: done ? new Date().toISOString() : null, done_by: done ? S.d.me : null };
  Object.assign(t, patch); rerender();
  await guard(() => api.update('todos', t.id, patch));
  if (done) toast('Erledigt', { label: 'Rückgängig', fn: () => toggleTodo(t) });
}

function renderTodos() {
  const d = S.d, f = S.todoFilter, today = TODAY(), in7 = isoDay(addDays(new Date(), 7)), tomorrow = isoDay(addDays(new Date(), 1));
  const match = (t) => (f === 'all' || (f === 'me' && t.assignee === d.me && !t.private) || (f === 'other' && t.assignee === d.other?.id) || (f === 'both' && !t.assignee) || (f === 'private' && t.private))
    && (!S.todoCat || t.category === S.todoCat);
  const open = openTodos().filter(match).sort((a, b) => ((a.due_date || '9') + (a.due_time || '')).localeCompare((b.due_date || '9') + (b.due_time || '')) || a.created_at.localeCompare(b.created_at));
  const done = d.todos.filter((t) => t.done && match(t)).sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''));
  const buckets = [
    ['Überfällig', open.filter((t) => t.due_date && t.due_date < today)],
    ['Heute', open.filter((t) => t.due_date === today)],
    ['Morgen', open.filter((t) => t.due_date === tomorrow)],
    ['Nächste 7 Tage', open.filter((t) => t.due_date > tomorrow && t.due_date <= in7)],
    ['Später', open.filter((t) => t.due_date > in7)],
    ['Ohne Datum', open.filter((t) => !t.due_date)],
  ].filter(([, l]) => l.length);
  const seg = [['all', 'Alle'], ['me', esc(d.meM.name)], ['other', esc(d.other?.name || 'Partner')], ['both', 'Zusammen'], ['private', icon('lock', 16)]];

  app.innerHTML = `
    <div class="row spread"><h1>To-Dos</h1><button class="secondary" id="new" style="padding:9px 14px">${icon('plus', 17)} Neu</button></div>
    <form id="quick" class="addbar"><input id="tq" placeholder="Schnell notieren …" autocomplete="off" enterkeyhint="done"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    <div class="seg" style="margin-top:12px">${seg.map(([k, l]) => `<button data-f="${k}" aria-pressed="${f === k}" ${k === 'private' ? 'aria-label="Privat" style="flex:.55"' : ''}>${l}</button>`).join('')}</div>
    <div class="chips scroll">${TODO_CATS.map(([c, i]) => `<button class="chip" data-c="${esc(c)}" aria-pressed="${S.todoCat === c}">${icon(i)} ${esc(c)}</button>`).join('')}</div>
    ${f === 'private' ? `<p class="muted small" style="margin:14px 4px 0">${icon('lock', 13, 'inl')} Nur du siehst diese To-Dos.</p>` : ''}
    ${buckets.length ? buckets.map(([h, l]) => `<h3 class="${h === 'Überfällig' ? 'warn' : ''}">${h}</h3><div class="card list">${l.map(todoRow).join('')}</div>`).join('')
      : `<div class="empty">${icon('check', 32)}<p>Nichts offen${f !== 'all' || S.todoCat ? ' in diesem Filter' : ''}.</p></div>`}
    ${done.length ? `<details><summary>${icon('chev', 16)} Erledigt · ${done.length}</summary><div class="card list">${done.slice(0, 30).map(todoRow).join('')}</div></details>` : ''}`;

  $('#new').onclick = () => editTodo(null);
  $('#quick').onsubmit = (e) => {
    e.preventDefault();
    const title = $('#tq').value.trim(); if (!title) return;
    const priv = f === 'private';
    const assignee = f === 'me' || priv ? d.me : f === 'other' ? d.other?.id : null;
    guard(async () => {
      const [row] = await api.insert('todos', [{ title, category: S.todoCat || 'Sonstiges', assignee, private: priv }]);
      S.d.todos.push(row); rerender(); $('#tq').focus();
      toast('Notiert', { label: 'Details', fn: () => editTodo(row) });
    });
  };
  for (const b of app.querySelectorAll('[data-f]')) b.onclick = () => { S.todoFilter = b.dataset.f; rerender(); };
  for (const b of app.querySelectorAll('[data-c]')) b.onclick = () => { S.todoCat = S.todoCat === b.dataset.c ? null : b.dataset.c; rerender(); };
  bindTodoRows();
}

function editTodo(t) {
  const d = S.d, isNew = !t;
  t = t || { title: '', category: S.todoCat || 'Sonstiges', private: S.todoFilter === 'private', assignee: ['me', 'private'].includes(S.todoFilter) ? d.me : S.todoFilter === 'other' ? d.other?.id : null };
  const mayPrivate = isNew || t.created_by === d.me;
  const who = [[d.me, d.meM.name], [d.other?.id, d.other?.name], ['', 'Zusammen']].filter(([id]) => id !== undefined);
  dialog(`
    <h2>${isNew ? 'Neues To-Do' : 'To-Do'}</h2>
    <label>Was?</label><input name="title" value="${esc(t.title)}" required placeholder="z. B. Hautarzt anrufen">
    ${mayPrivate ? `<label class="check" style="margin-top:14px"><input type="checkbox" name="priv" ${t.private ? 'checked' : ''}> ${icon('lock', 16)} Privat – nur ich sehe das</label>` : ''}
    <div id="whobox" ${t.private ? 'hidden' : ''}><label>Wer?</label><div class="seg">${who.map(([id, n]) => `<button type="button" data-who="${id}" aria-pressed="${(t.assignee || '') === id}">${esc(n)}</button>`).join('')}</div>
    </div><input type="hidden" name="assignee" value="${t.assignee || ''}">
    <label>Kategorie</label><div class="chips">${TODO_CATS.map(([c, i]) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${t.category === c}">${icon(i)} ${esc(c)}</button>`).join('')}</div>
    <input type="hidden" name="category" value="${esc(t.category)}">
    <div class="row"><div class="grow"><label>Datum</label><input type="date" name="due_date" value="${t.due_date || ''}"></div>
      <div style="width:40%"><label>Uhrzeit</label><input type="time" name="due_time" value="${t.due_time?.slice(0, 5) || ''}"></div></div>
    <div class="chips" id="dq"><button type="button" class="chip" data-d="0">Heute</button><button type="button" class="chip" data-d="1">Morgen</button><button type="button" class="chip" data-d="7">In 1 Woche</button><button type="button" class="chip" data-d="">Kein Datum</button></div>
    <label>Notiz</label><textarea name="note" rows="3" placeholder="Adresse, Telefonnummer, Details …">${esc(t.note || '')}</textarea>
    ${!isNew && t.due_date ? `<a class="btn secondary block" style="margin-top:14px" target="_blank" rel="noopener" href="${esc(calendarLink(t))}">${icon('cal', 17)} In Google Kalender eintragen</a>` : ''}
    <div class="row" style="margin-top:18px">${isNew ? '' : '<button type="button" class="danger" data-del>Löschen</button>'}<span class="grow"></span><button value="ok">${isNew ? 'Hinzufügen' : 'Speichern'}</button></div>`,
  async (f) => {
    const priv = !!f.priv?.checked;
    const row = { title: f.title.value.trim(), assignee: priv ? d.me : f.assignee.value || null, category: f.category.value, ...(f.priv && { private: priv }),
      due_date: f.due_date.value || null, due_time: f.due_date.value && f.due_time.value ? f.due_time.value : null, note: f.note.value.trim() || null };
    if (isNew) await api.insert('todos', [row]); else await api.update('todos', t.id, row);
  },
  isNew ? null : async () => { await api.remove('todos', t.id); },
  (f) => {
    if (f.priv) f.priv.onchange = () => { $('#whobox', f).hidden = f.priv.checked; };
    for (const b of f.querySelectorAll('[data-who]')) b.onclick = () => { f.assignee.value = b.dataset.who; f.querySelectorAll('[data-who]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    for (const b of f.querySelectorAll('[data-cat]')) b.onclick = () => { f.category.value = b.dataset.cat; f.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    for (const b of f.querySelectorAll('[data-d]')) b.onclick = () => { f.due_date.value = b.dataset.d === '' ? '' : isoDay(addDays(new Date(), +b.dataset.d)); if (!f.due_date.value) f.due_time.value = ''; };
  });
}

// ------------------------------------------------------------
// Mehr
// ------------------------------------------------------------
function renderMore() {
  const d = S.d;
  app.innerHTML = `
    <h1>Mehr</h1>
    <h2>Stammartikel</h2>
    <p class="muted small">Landen mit „Wocheneinkauf hinzufügen“ auf der Liste.</p>
    <div class="card list">
      ${d.staples.length ? d.staples.map((s) => `<div class="task-edit"><span class="grow">${esc(s.name)}${s.qty ? `<span class="qty">${esc(s.qty)}</span>` : ''}</span><span class="muted small">${esc(s.category)}</span><button class="x" data-rm="${s.id}" aria-label="Entfernen">${icon('x', 17)}</button></div>`).join('') : '<p class="muted small" style="margin:10px 16px">Noch keine.</p>'}
    </div>
    <form id="addst" class="addbar"><input id="st" placeholder="Stammartikel hinzufügen …"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    <h2>Mein Profil</h2>
    <div>
      <label style="margin-top:0">Name</label><input id="myname" value="${esc(d.meM.name)}">
      <label>Farbe</label><input id="mycolor" type="color" value="${esc(d.meM.color)}" style="height:48px;padding:6px">
      <button class="secondary block" id="saveme" style="margin-top:12px">Speichern</button>
    </div>
    <h2>Passwort ändern</h2>
    <form id="pwform">
      <input type="email" name="username" autocomplete="username" value="" hidden>
      <label style="margin-top:0">Neues Passwort</label>
      <input type="password" name="pw" autocomplete="new-password" minlength="10" required placeholder="mind. 10 Zeichen">
      <button class="secondary block" style="margin-top:12px">Passwort speichern</button>
    </form>
    <p class="muted small">Gilt auch für Schönes Schrubben (gleicher Account).</p>
    <h2>App installieren</h2>
    <p class="muted small">iPhone: In Safari öffnen → Teilen → „Zum Home-Bildschirm“.</p>
    <button class="danger block" id="logout" style="margin-top:24px">${icon('logout', 17)} Abmelden</button>
    <p class="muted small" style="text-align:center;margin-top:28px">${wordmark()}<br>v1</p>`;
  for (const b of app.querySelectorAll('[data-rm]')) b.onclick = () => guard(async () => { await api.remove('shop_staples', b.dataset.rm); await refresh(); rerender(); });
  $('#addst').onsubmit = (e) => {
    e.preventDefault();
    const { name, qty } = parseItem($('#st').value); if (!name) return;
    guard(async () => { await setStaple({ name, qty, category: guessCat(name) }, true); await refresh(); rerender(); });
  };
  $('#saveme').onclick = () => guard(async () => { await api.updateMe({ name: $('#myname').value.trim() || d.meM.name, color: $('#mycolor').value }); await refresh(); toast('Gespeichert'); });
  api.email().then((e) => { const u = $('#pwform [name=username]'); if (u) u.value = e; });
  $('#pwform').onsubmit = (e) => {
    e.preventDefault();
    guard(async () => { await api.setPassword(e.target.pw.value); e.target.reset(); toast('Passwort geändert'); });
  };
  $('#logout').onclick = async () => { await api.signOut(); location.reload(); };
}

// ------------------------------------------------------------
// Inventar (Wohnungsbibliothek)
// ------------------------------------------------------------
const KINDS = { room: ['Raum', 'home'], furniture: ['Möbel', 'archive'], shelf: ['Fach', 'layers'], box: ['Kiste', 'box'] };
const CHILD_KIND = { room: 'furniture', furniture: 'shelf', shelf: 'box', box: 'box' };
const ROOM_ICONS = [['bad', 'bath'], ['küche', 'kitchen'], ['schlaf', 'bed'], ['wohn', 'sofa'], ['flur', 'door'], ['arbeit', 'lamp'], ['ankleide', 'shirt']];
const TINTS = ['violet', 'coral', 'mint', 'sky'];
const placeIcon = (p) => (p.kind === 'room' ? (ROOM_ICONS.find(([k]) => p.name.toLowerCase().includes(k)) || [, 'home'])[1] : KINDS[p.kind]?.[1] || 'box');
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const stem = (w) => (w.length > 4 ? w.replace(/(en|er|n|e|s)$/, '') : w);

function inv() {
  const d = S.d;
  const byId = Object.fromEntries(d.places.map((p) => [p.id, p]));
  const kids = {}, itemsOf = {};
  for (const p of d.places) (kids[p.parent_id || 'root'] ||= []).push(p);
  for (const k in kids) kids[k].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'de'));
  for (const i of d.items) (itemsOf[i.place_id] ||= []).push(i);
  for (const k in itemsOf) itemsOf[k].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const path = (id) => { const out = []; let p = byId[id]; while (p && out.length < 12) { out.unshift(p); p = byId[p.parent_id]; } return out; };
  const memo = {};
  const count = (id) => (memo[id] ??= (itemsOf[id]?.length || 0) + (kids[id] || []).reduce((s, c) => s + count(c.id), 0));
  const label = (id) => path(id).map((p) => p.name).join(' › ');
  return { byId, kids, itemsOf, path, count, label };
}

function invSearch(q) {
  const I = inv(), words = norm(q).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return [];
  const has = (hay) => words.every((w) => hay.includes(w));
  const res = [];
  for (const it of S.d.items) {
    const own = norm([it.name, it.note, ...(it.tags || [])].join(' '));
    if (has(own)) res.push({ it, score: norm(it.name).startsWith(words[0]) ? 3 : 2 });
    else if (has(own + ' ' + norm(I.label(it.place_id)))) res.push({ it, score: 1 });
  }
  for (const p of S.d.places) if (has(norm(p.name + ' ' + (p.note || '')))) res.push({ p, score: 2.5 });
  return res.sort((a, b) => b.score - a.score).slice(0, 40);
}

function thumb(p, size = 'sm') {
  return p.photo_path
    ? `<span class="thumb ${size}" data-photo="${esc(p.photo_path)}"></span>`
    : `<span class="thumb ${size} ico">${icon(placeIcon(p), size === 'sm' ? 19 : 26)}</span>`;
}

function renderInv(id) {
  if (id && !inv().byId[id]) id = null;
  return id ? renderPlace(id) : renderInvHome();
}

function renderInvHome() {
  const I = inv(), rooms = I.kids.root || [];
  app.innerHTML = `
    <div class="glow"></div>
    <h1>Inventar</h1>
    <div class="searchbar">${icon('search', 19)}<input id="iq" type="search" placeholder="Wo ist …? z. B. Lichterkette" autocomplete="off" value="${esc(S.invQ || '')}"></div>
    <div id="ires"></div>
    <div id="ihome">
      <p class="muted small" style="margin:14px 4px 0">${rooms.length} Räume · ${S.d.places.length - rooms.length} Schränke, Fächer & Kisten · ${S.d.items.length} Dinge</p>
      <div class="tiles">${rooms.map((r, k) => `
        <a class="card tile tint-${TINTS[k % 4]}" href="#inv/${r.id}">
          ${r.photo_path ? `<span class="cover" data-photo="${esc(r.photo_path)}"></span>` : ''}
          <span class="ico">${icon(placeIcon(r), 22)}</span>
          <span class="grow"></span>
          <b>${esc(r.name)}</b><span class="small muted">${pl((I.kids[r.id] || []).length, 'Ort', 'Orte')} · ${pl(I.count(r.id), 'Ding', 'Dinge')}</span>
        </a>`).join('')}
        <button class="card tile add" id="addroom">${icon('plus', 22)}<span>Raum</span></button>
      </div>
      ${S.d.items.length ? '' : `<div class="card hint-card"><b>${icon('sparkles', 16, 'inl')} So füllt ihr die Bibliothek</b>
        <p class="small muted" style="margin:6px 0 0">Raum öffnen, Schränke und Kisten anlegen, je ein Foto machen. Die Fotos könnt ihr mir auch im Chat schicken, dann trage ich ein, was darin ist.</p></div>`}
    </div>`;
  const q = $('#iq'), res = $('#ires'), home = $('#ihome');
  const show = () => {
    S.invQ = q.value;
    const hits = invSearch(q.value);
    home.hidden = !!q.value.trim();
    res.innerHTML = !q.value.trim() ? '' : hits.length ? `<div class="card list" style="margin-top:12px">${hits.map((h) => h.it ? `
      <a class="nav" href="#inv/${h.it.place_id}"><span class="ico">${icon('tag', 17)}</span>
        <span class="grow"><div class="name">${esc(h.it.name)}</div><div class="meta">${esc(inv().label(h.it.place_id))}</div></span>${icon('chev', 18, 'chev')}</a>` : `
      <a class="nav" href="#inv/${h.p.id}">${thumb(h.p)}
        <span class="grow"><div class="name">${esc(h.p.name)}</div><div class="meta">${esc(KINDS[h.p.kind][0])}${h.p.parent_id ? ' in ' + esc(inv().label(h.p.parent_id)) : ''}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>`
      : `<div class="empty">${icon('search', 30)}<p>Nichts gefunden für „${esc(q.value)}“.</p></div>`;
    loadPhotos();
  };
  q.oninput = show;
  if (S.invQ) show();
  $('#addroom').onclick = () => editPlace(null, null);
}

function renderPlace(id) {
  const I = inv(), p = I.byId[id], path = I.path(id), parent = I.byId[p.parent_id];
  const kids = I.kids[id] || [], items = I.itemsOf[id] || [];
  const childKind = CHILD_KIND[p.kind];
  app.innerHTML = `
    <div class="glow"></div>
    <a class="backlink" href="${parent ? '#inv/' + parent.id : '#inv'}">${icon('back', 18)} ${esc(parent ? parent.name : 'Inventar')}</a>
    ${path.length > 2 ? `<div class="crumbs">${path.slice(0, -1).map((x) => `<a href="#inv/${x.id}">${esc(x.name)}</a>`).join(' › ')}</div>` : ''}
    <div class="row spread" style="align-items:flex-start"><h1>${esc(p.name)}</h1><button class="x" id="editp" aria-label="Bearbeiten">${icon('pencil', 19)}</button></div>
    <p class="muted small" style="margin:0 2px">${esc(KINDS[p.kind][0])} · ${pl(I.count(id), 'Ding', 'Dinge')}${p.note ? ' · ' + esc(p.note) : ''}</p>
    ${p.photo_path ? `<div class="photo" data-photo="${esc(p.photo_path)}"><button class="secondary photo-btn" id="photo">${icon('camera', 16)} Neues Foto</button></div>`
      : `<button class="card photo-add" id="photo">${icon('camera', 22)}<span>Foto hinzufügen</span></button>`}
    <input type="file" id="file" accept="image/*" hidden>
    <h2>Darin <span class="muted" style="font-weight:500">${kids.length || ''}</span></h2>
    ${kids.length ? `<div class="card list">${kids.map((c) => `
      <a class="nav" href="#inv/${c.id}">${thumb(c)}
        <span class="grow"><div class="name">${esc(c.name)}</div><div class="meta">${esc(KINDS[c.kind][0])} · ${pl(I.count(c.id), 'Ding', 'Dinge')}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>` : ''}
    <button class="secondary block" id="addchild">${icon('plus', 17)} ${esc(KINDS[childKind][0])} hinzufügen</button>
    <h2>Gegenstände <span class="muted" style="font-weight:500">${items.length || ''}</span></h2>
    <form id="additem" class="addbar"><input id="iname" placeholder="Lichterketten, Geschenkpapier, …" autocomplete="off" enterkeyhint="done"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    ${items.length ? `<div class="card list" style="margin-top:12px">${items.map((i) => `
      <div class="task item" data-id="${i.id}"><span class="ico-s">${icon('tag', 15)}</span>
        <div class="grow"><div class="t">${esc(i.name)}</div>${i.note || i.tags?.length ? `<div class="meta">${esc([i.note, ...(i.tags || [])].filter(Boolean).join(' · '))}</div>` : ''}</div>
        ${icon('chev', 16, 'chev')}</div>`).join('')}</div>` : `<p class="muted small" style="margin:10px 4px">Noch nichts eingetragen.</p>`}`;
  $('#editp').onclick = () => editPlace(p, p.parent_id);
  $('#addchild').onclick = () => editPlace(null, id, childKind);
  $('#photo').onclick = () => $('#file').click();
  $('#file').onchange = (e) => e.target.files[0] && uploadPlacePhoto(p, e.target.files[0]);
  $('#additem').onsubmit = (e) => {
    e.preventDefault();
    const names = $('#iname').value.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    guard(async () => {
      await api.insert('inv_items', names.map((n) => ({ place_id: id, name: n.charAt(0).toUpperCase() + n.slice(1) })));
      await refresh(); rerender(); $('#iname').focus();
      toast(names.length === 1 ? `${names[0]} eingetragen` : `${names.length} Dinge eingetragen`);
    });
  };
  for (const row of app.querySelectorAll('.task.item')) row.onclick = () => editItem(S.d.items.find((i) => i.id === row.dataset.id));
}

function placeOptions(selected, exclude) {
  const I = inv(), out = [];
  const walk = (pid, depth) => {
    for (const p of I.kids[pid] || []) {
      if (p.id === exclude) continue;
      out.push(`<option value="${p.id}" ${p.id === selected ? 'selected' : ''}>${'  '.repeat(depth)}${depth ? '└ ' : ''}${esc(p.name)}</option>`);
      walk(p.id, depth + 1);
    }
  };
  walk('root', 0);
  return out.join('');
}

function editPlace(p, parentId, kind) {
  const isNew = !p;
  p = p || { name: '', kind: kind || (parentId ? 'furniture' : 'room'), note: '' };
  dialog(`
    <h2>${isNew ? `${esc(KINDS[p.kind][0])} hinzufügen` : esc(p.name)}</h2>
    <label>Name</label><input name="name" value="${esc(p.name)}" required placeholder="${p.kind === 'room' ? 'z. B. Arbeitszimmer' : p.kind === 'box' ? 'z. B. Kiste Weihnachten' : 'z. B. Kleiderschrank links'}">
    <label>Art</label><div class="seg">${Object.entries(KINDS).map(([k, [l]]) => `<button type="button" data-kind="${k}" aria-pressed="${p.kind === k}">${l}</button>`).join('')}</div>
    <input type="hidden" name="kind" value="${p.kind}">
    ${parentId || !isNew ? `<label>Liegt in</label><select name="parent"><option value="">— eigener Raum —</option>${placeOptions(parentId, p.id)}</select>` : ''}
    <label>Notiz</label><input name="note" value="${esc(p.note || '')}" placeholder="z. B. oberstes Fach, hinten links">
    <div class="row" style="margin-top:18px">${isNew ? '' : '<button type="button" class="danger" data-del>Löschen</button>'}<span class="grow"></span><button value="ok">${isNew ? 'Anlegen' : 'Speichern'}</button></div>`,
  async (f) => {
    const row = { name: f.name.value.trim(), kind: f.kind.value, note: f.note.value.trim() || null, parent_id: f.parent ? f.parent.value || null : parentId };
    if (isNew) { const [n] = await api.insert('inv_places', [{ ...row, sort: (inv().kids[parentId || 'root'] || []).length }]); S.goto = n.id; }
    else await api.update('inv_places', p.id, row);
  },
  isNew ? null : async () => {
    const n = inv().count(p.id);
    if (n && !confirm(`„${p.name}“ und alles darin (${n} Dinge) löschen?`)) throw new Error('Abgebrochen');
    await api.remove('inv_places', p.id);
    location.hash = p.parent_id ? '#inv/' + p.parent_id : '#inv';
  },
  (f) => {
    for (const b of f.querySelectorAll('[data-kind]')) b.onclick = () => { f.kind.value = b.dataset.kind; f.querySelectorAll('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
  });
}

function editItem(it) {
  dialog(`
    <h2>${esc(it.name)}</h2>
    <p class="muted small" style="margin:0">${esc(inv().label(it.place_id))}</p>
    <label>Name</label><input name="name" value="${esc(it.name)}" required>
    <label>Liegt in</label><select name="place">${placeOptions(it.place_id)}</select>
    <label>Notiz</label><input name="note" value="${esc(it.note || '')}" placeholder="z. B. 3 Stück, unten in der Kiste">
    <label>Suchbegriffe</label><input name="tags" value="${esc((it.tags || []).join(', '))}" placeholder="z. B. Weihnachten, Deko, Licht">
    <div class="row" style="margin-top:18px"><button type="button" class="danger" data-del>Löschen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    await api.update('inv_items', it.id, { name: f.name.value.trim(), place_id: f.place.value, note: f.note.value.trim() || null,
      tags: f.tags.value.split(',').map((s) => s.trim()).filter(Boolean) });
  },
  async () => { await api.remove('inv_items', it.id); });
}

async function resizeImage(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}
async function uploadPlacePhoto(p, file) {
  toast('Foto wird hochgeladen …');
  await guard(async () => {
    const blob = await resizeImage(file);
    const path = await api.uploadPhoto(`${p.id}/${Date.now()}.jpg`, blob);
    await api.update('inv_places', p.id, { photo_path: path });
    if (p.photo_path) api.removePhoto(p.photo_path).catch(() => {});
    await refresh(); rerender(); toast('Foto gespeichert');
  });
}
// Fotos sind privat → kurzlebige signierte Links, gecacht
const photoCache = {};
async function loadPhotos() {
  const els = [...app.querySelectorAll('[data-photo]')];
  const missing = [...new Set(els.map((e) => e.dataset.photo).filter((p) => !photoCache[p]))];
  if (missing.length) Object.assign(photoCache, await api.photoUrls(missing).catch(() => ({})));
  for (const e of els) {
    const u = photoCache[e.dataset.photo];
    if (u) { e.style.backgroundImage = `url("${u}")`; e.classList.add('loaded'); }
  }
}

// ------------------------------------------------------------
// Dialog-Helfer
// ------------------------------------------------------------
function dialog(html, onSave, onDelete, setup) {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<form method="dialog">${html}</form>`;
  document.body.append(dlg);
  const f = $('form', dlg);
  setup?.(f);
  dlg.addEventListener('close', () => dlg.remove());
  const close = async () => { dlg.close(); await guard(refresh); rerender(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (await guard(async () => { await onSave(f); return true; })) close();
  };
  const del = $('[data-del]', f);
  if (del) del.onclick = async () => { if (await guard(async () => { await onDelete(); return true; })) close(); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}

boot();
