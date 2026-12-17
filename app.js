import { api, DEMO } from './api.js';
import { icon } from './icons.js';
import { CONFIG } from './config.js';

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
  deriveClean(d);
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
  tabs.querySelector('[data-tab="todos"]').onclick = (e) => { e.preventDefault(); location.hash = ls('todoMode') === 'shared' ? '#todos' : '#plan'; };
  for (const a of tabs.querySelectorAll('a')) a.insertAdjacentHTML('afterbegin', icon({ home: 'home', shop: 'cart', todos: 'todo', clean: 'clean', inv: 'box' }[a.dataset.tab], 23));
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
  const [view, arg, arg2] = (location.hash.slice(1) || 'home').split('/');
  const sub = arg;
  const full = !route.keep;
  if (full) $('#toast').classList.remove('show');
  for (const a of tabs.querySelectorAll('a')) a.classList.toggle('active', a.dataset.tab === (view === 'plan' ? 'todos' : view));
    if (view !== 'clean' || sub !== 'room') S.clean = S.clean && view === 'clean' ? S.clean : null;
  ({ home: renderHome, shop: renderShop, todos: renderTodos, clean: () => renderClean(arg, arg2), plan: () => renderPlanner(arg, arg2), inv: () => renderInv(arg), more: renderMore }[view] || renderHome)();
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
  for (const el of app.querySelectorAll('h1, h2, h3, .stat, .card.list > *, .card.people, .card.goal, .card:has(.cols), .card.myday, .empty, .tile, .addbar, .seg, .chips, .photo, .photo-add, .searchbar, button.block, .hint-card')) { el.classList.add('reveal'); io.observe(el); }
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

function cleanMeta() {
  const d = S.d, today = TODAY();
  const mine = d.plans.find((p) => p.member_id === d.me && p.day === today);
  if (mine?.room_ids.length) return 'Heute geplant: ' + mine.room_ids.map((id) => d.byRoom[id]?.name).filter(Boolean).join(', ');
  const stale = d.rooms.map((r) => [r, d.lastSession[r.id]]).sort((a, b) => (a[1]?.done_at || '').localeCompare(b[1]?.done_at || ''))[0];
  return stale ? `Am längsten her: ${stale[0].name} (${ago(stale[1]?.done_at)})` : 'Schönes Schrubben';
}
function myDayCard() {
  const d = S.d, today = TODAY();
  const items = d.pitems.filter((it) => it.day === today && !it.list_id);
  const rs = d.proutines.filter((r) => r.active && r.weekdays.includes(wdOf(today)));
  const open = sortItems(items.filter((i) => !i.done));
  const total = items.length + rs.length, done = items.filter((i) => i.done).length + rs.filter((r) => d.plog.some((l) => l.routine_id === r.id && l.day === today)).length;
  return `<h2>Mein Tag</h2><a class="card myday" href="#plan">
    <div class="row spread"><span class="muted small">${open.length ? `${open.length} offen` : total ? 'Alles erledigt 🎉' : 'Noch nichts geplant'}${rs.length ? ` · ${rs.length} Routinen` : ''}</span><b class="num small">${done}/${total}</b></div>
    <div class="bar tint-violet" style="margin:8px 0 ${open.length ? 6 : 0}px"><i style="--w:${total ? Math.round((done / total) * 100) : 0}%"></i></div>
    ${open.slice(0, 4).map((it) => `<div class="mdrow" style="${it.color ? `--pc:${PCOLORS[it.color]}` : ''}"><span class="sqbox"></span><span class="grow">${esc(it.title)}</span>${it.time ? `<span class="muted small">${fmtTime(it.time)}</span>` : ''}${prioSvg(it.priority)}</div>`).join('')}
    ${open.length > 4 ? `<div class="muted small" style="margin-top:4px">+ ${open.length - 4} weitere</div>` : ''}</a>`;
}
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
    ${myDayCard()}
    ${due.length ? `<h2>Gemeinsam fällig</h2><div class="card list">${due.slice(0, 6).map(todoRow).join('')}</div>` : ''}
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
      ${nav('#clean', 'clean', 'Putzen', cleanMeta(), 'mint')}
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
    ${modeSwitch('shared')}
    <div class="row spread"><h1>To-Dos</h1><button class="secondary" id="new" style="padding:9px 14px">${icon('plus', 17)} Neu</button></div>
    <form id="quick" class="addbar"><input id="tq" placeholder="Schnell notieren …" autocomplete="off" enterkeyhint="done"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    <div class="seg" style="margin-top:12px">${seg.map(([k, l]) => `<button data-f="${k}" aria-pressed="${f === k}" ${k === 'private' ? 'aria-label="Privat" style="flex:.55"' : ''}>${l}</button>`).join('')}</div>
    <div class="chips scroll">${TODO_CATS.map(([c, i]) => `<button class="chip" data-c="${esc(c)}" aria-pressed="${S.todoCat === c}">${icon(i)} ${esc(c)}</button>`).join('')}</div>
    ${f === 'private' ? `<p class="muted small" style="margin:14px 4px 0">${icon('lock', 13, 'inl')} Nur du siehst diese To-Dos.</p>` : ''}
    ${buckets.length ? buckets.map(([h, l]) => `<h3 class="${h === 'Überfällig' ? 'warn' : ''}">${h}</h3><div class="card list">${l.map(todoRow).join('')}</div>`).join('')
      : `<div class="empty">${icon('check', 32)}<p>Nichts offen${f !== 'all' || S.todoCat ? ' in diesem Filter' : ''}.</p></div>`}
    ${done.length ? `<details><summary>${icon('chev', 16)} Erledigt · ${done.length}</summary><div class="card list">${done.slice(0, 30).map(todoRow).join('')}</div></details>` : ''}`;

  bindModeSwitch();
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
    <a class="backlink" href="#home">${icon('back', 18)} Start</a>
    <h1>Einstellungen</h1>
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
    <h2>Benachrichtigungen</h2>
    <p class="muted small" style="margin:-4px 4px 10px">Sonntags um 18 Uhr: Wann putzt du diese Woche? An geplanten Tagen um 9 Uhr eine Erinnerung.</p>
    <div id="pushbox"></div>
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
  pushBlock().then((h) => { const b = $('#pushbox'); if (!b) return; b.innerHTML = h; $('#push')?.addEventListener('click', togglePush);
    $('#ptest')?.addEventListener('click', () => guard(async () => { await api.testPush(); toast('Test gesendet – kommt gleich an'); })); });
  api.email().then((e) => { const u = $('#pwform [name=username]'); if (u) u.value = e; });
  $('#pwform').onsubmit = (e) => {
    e.preventDefault();
    guard(async () => { await api.setPassword(e.target.pw.value); e.target.reset(); toast('Passwort geändert'); });
  };
  $('#logout').onclick = async () => { await api.signOut(); location.reload(); };
}

// ------------------------------------------------------------
// Mein Planer (nach Vorbild NoteCircle) – privat pro Person
// ------------------------------------------------------------
const PCOLORS = { red: '#ef6461', violet: '#8b5cf6', blue: '#5b8def', green: '#3fbf7f', lime: '#a3d15b', yellow: '#f5c84c', orange: '#f59a52', sky: '#5bb8f5' };
const WDL = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const wdOf = (iso) => ((new Date(iso + 'T12:00').getDay() + 6) % 7) + 1; // 1 = Mo
const mondayIso = (iso) => isoDay(addDays(new Date(iso + 'T12:00'), -(wdOf(iso) - 1)));
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} };
S.psort = ls('psort') || 'manual';
S.phideDone = ls('phide') === '1';

const prioSvg = (n) => n ? `<svg class="prio" viewBox="0 0 14 22" aria-label="Priorität ${n}">${[0, 1, 2].map((i) =>
  `<path d="M2 ${17 - i * 6}l5-4 5 4" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke="var(--prio)" opacity="${i < n ? 1 : 0.22}"/>`).join('')}</svg>` : '';
const pdot = (c) => (c && PCOLORS[c] ? `<span class="dot" style="background:${PCOLORS[c]}"></span>` : '');
const fmtTime = (t) => (t ? t.slice(0, 5) : '');
const daysListed = (it) => Math.max(0, Math.floor((Date.now() - new Date(it.created_at)) / DAY));

function sortItems(list) {
  const by = S.psort;
  return [...list].sort((a, b) =>
    by === 'time' ? (a.time || '99').localeCompare(b.time || '99') || a.sort - b.sort
      : by === 'priority' ? b.priority - a.priority || a.sort - b.sort
        : a.sort - b.sort || a.created_at.localeCompare(b.created_at));
}
const modeSwitch = (cur) => `<div class="seg modeswitch"><button data-mode="plan" aria-pressed="${cur === 'plan'}">${icon('user', 15)} Mein Planer</button><button data-mode="shared" aria-pressed="${cur === 'shared'}">${icon('users', 15)} Gemeinsam</button></div>`;
const bindModeSwitch = () => app.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { ls('todoMode', b.dataset.mode); location.hash = b.dataset.mode === 'plan' ? '#plan' : '#todos'; }));
const pnav = (cur) => `<div class="chips scroll pnav">${[['day', 'cal', 'Tag'], ['someday', 'clock', 'Someday'], ['lists', 'todo', 'Listen'], ['routines', 'repeat', 'Routinen'], ['goals', 'target', 'Ziele']]
  .map(([k, ic, l]) => `<button class="chip" data-pnav="${k}" aria-pressed="${cur === k}">${icon(ic)} ${l}</button>`).join('')}</div>`;
const bindPnav = () => app.querySelectorAll('[data-pnav]').forEach((b) => (b.onclick = () => { location.hash = b.dataset.pnav === 'day' ? '#plan' : '#plan/' + b.dataset.pnav; }));

function renderPlanner(sub, arg) {
  if (sub === 'someday') return renderSomeday();
  if (sub === 'lists') return renderLists(arg);
  if (sub === 'routines') return renderRoutines();
  if (sub === 'goals') return renderGoals(arg);
  return renderDay(sub === 'day' && /^\d{4}-\d\d-\d\d$/.test(arg || '') ? arg : TODAY());
}

// Zeilen
function pRow(it, opts = {}) {
  const goal = it.goal_id && S.d.pgoals.find((g) => g.id === it.goal_id);
  const meta = [it.time ? `${icon('clock', 12)}${fmtTime(it.time)}${it.remind_min != null ? ' ' + icon('bell', 12) : ''}` : '',
    opts.someday ? `${icon('clock', 12)} seit ${pl(daysListed(it), 'Tag', 'Tagen')}` : '', opts.showDay && it.day ? fmtDue({ due_date: it.day }) : '',
    goal ? `${icon('target', 12)} ${esc(goal.title)}` : '', it.note ? icon('note', 12) : ''].filter(Boolean).join('<span>·</span>');
  return `<div class="task prow ${it.done ? 'done' : ''}" data-id="${it.id}" style="${it.color ? `--pc:${PCOLORS[it.color]}` : ''}">
    <div class="box sq">${it.done ? icon('check') : ''}</div>
    <div class="grow"><div class="t">${esc(it.title)}</div>${meta ? `<div class="meta">${meta}</div>` : ''}</div>
    ${prioSvg(it.priority)}${pdot(it.color)}
    ${opts.drag ? `<span class="handle" aria-label="Verschieben">${icon('grip', 18)}</span>` : ''}</div>`;
}
function bindPRows(root = app) {
  for (const row of root.querySelectorAll('.prow')) {
    row.onclick = (e) => {
      if (e.target.closest('.handle')) return;
      const it = S.d.pitems.find((x) => x.id === row.dataset.id); if (!it) return;
      if (e.target.closest('.box')) return togglePItem(it, row);
      editPItem(it);
    };
  }
  for (const row of root.querySelectorAll('.srow')) {
    row.onclick = (e) => {
      const t = S.d.todos.find((x) => x.id === row.dataset.id); if (!t) return;
      if (e.target.closest('.box')) return toggleTodo(t, row);
      editTodo(t);
    };
  }
  for (const row of root.querySelectorAll('.rrow')) {
    row.onclick = async (e) => {
      const r = S.d.proutines.find((x) => x.id === row.dataset.id), day = row.dataset.day;
      if (!e.target.closest('.box')) return editRoutine(r);
      const done = !S.d.plog.some((l) => l.routine_id === r.id && l.day === day);
      if (done) { S.d.plog.push({ routine_id: r.id, day }); row.classList.add('checking'); } else S.d.plog = S.d.plog.filter((l) => !(l.routine_id === r.id && l.day === day));
      if (done && !REDUCED) await sleep(300);
      rerender(); await guard(() => api.logRoutine(r.id, day, done));
    };
  }
}
async function togglePItem(it, row) {
  const done = !it.done;
  if (row && done && !REDUCED) { row.classList.add('checking'); row.querySelector('.box').innerHTML = icon('check'); await sleep(S.phideDone ? 420 : 260); if (S.phideDone) row.classList.add('leaving'); }
  const patch = { done, done_at: done ? new Date().toISOString() : null };
  Object.assign(it, patch); rerender();
  await guard(() => api.update('planner_items', it.id, patch));
  if (done) toast('Erledigt', { label: 'Rückgängig', fn: () => togglePItem(it) });
}
// Ziehen zum Sortieren (Griff rechts)
function dragSort(container, onDrop) {
  for (const h of container.querySelectorAll('.handle')) {
    h.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation();
      const row = h.closest('.task'), rows = [...container.querySelectorAll(':scope > .task')], from = rows.indexOf(row);
      const rects = rows.map((r) => r.getBoundingClientRect()), hgt = rects[from].height, y0 = e.clientY; let to = from;
      row.classList.add('dragging'); h.setPointerCapture(e.pointerId);
      h.onpointermove = (ev) => {
        const dy = ev.clientY - y0, mid = rects[from].top + hgt / 2 + dy;
        row.style.transform = `translateY(${dy}px)`;
        to = rects.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length;
        rows.forEach((r, i) => { if (i === from) return; const s = from < to && i > from && i <= to ? -hgt : from > to && i < from && i >= to ? hgt : 0; r.style.transform = s ? `translateY(${s}px)` : ''; });
      };
      h.onpointerup = h.onpointercancel = () => {
        h.onpointermove = h.onpointerup = h.onpointercancel = null;
        rows.forEach((r) => (r.style.transform = '')); row.classList.remove('dragging');
        if (to === from) return;
        const ids = rows.map((r) => r.dataset.id); const [m] = ids.splice(from, 1); ids.splice(to, 0, m); onDrop(ids);
      };
    };
  }
}
async function saveOrder(ids) {
  const changed = [];
  ids.forEach((id, i) => { const it = S.d.pitems.find((x) => x.id === id); if (it && it.sort !== i) { it.sort = i; changed.push(it); } });
  rerender();
  await guard(() => Promise.all(changed.map((it) => api.update('planner_items', it.id, { sort: it.sort }))));
}
const nextSort = (list) => (list.length ? Math.max(...list.map((x) => x.sort)) + 1 : 0);

// Eingabefeld unten (Tippen oder Sprechen, mehrere mit Komma/Zeilen)
function addBox(placeholder) {
  return `<form class="capture paddbox" id="padd"><textarea id="ptxt" rows="1" placeholder="${esc(placeholder)}"></textarea>
    <div class="row">${SR ? `<button type="button" class="secondary mic" id="pmic">${icon('mic', 17)}</button>` : ''}<span class="grow"></span><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></div></form>`;
}
function bindAddBox(makeRows) {
  const f = $('#padd'); if (!f) return;
  const ta = $('#ptxt');
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  f.onsubmit = (e) => {
    e.preventDefault();
    const titles = ta.value.split(/\n/).map((s) => s.trim()).filter(Boolean);
    if (!titles.length) return;
    guard(async () => {
      const rows = await api.insert('planner_items', makeRows(titles));
      S.d.pitems.push(...rows); S.focusAdd = true; rerender();
    });
  };
  if (S.focusAdd) { S.focusAdd = false; ta.focus(); }
  const mic = $('#pmic');
  if (mic) {
    let rec = null;
    mic.onclick = () => {
      if (rec) return rec.stop();
      rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true;
      rec.onresult = (e) => { ta.value = [...e.results].map((r) => r[0].transcript).join(' '); };
      rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Mikrofon nicht erlaubt – Diktier-Mikro der Tastatur nutzen' : 'Spracherkennung: ' + e.error);
      rec.onend = () => { rec = null; mic.classList.remove('rec'); };
      rec.start(); mic.classList.add('rec');
    };
  }
}

// ---------- Tagesansicht ----------
function renderDay(day) {
  const d = S.d, today = TODAY(), isToday = day === today;
  const date = new Date(day + 'T12:00');
  const mine = d.pitems.filter((it) => it.day === day && !it.list_id);
  const shared = d.todos.filter((t) => t.due_date === day && t.assignee === d.me);
  const routines = d.proutines.filter((r) => r.active && r.weekdays.includes(wdOf(day)) && (r.created_at || '') .slice(0, 10) <= (day >= today ? '9999' : day));
  const rDone = (r) => d.plog.some((l) => l.routine_id === r.id && l.day === day);
  const visible = sortItems(mine.filter((it) => !(S.phideDone && it.done)));
  const open = sortItems(visible.filter((it) => !it.done)), doneL = visible.filter((it) => it.done);
  const total = mine.length + routines.length + shared.length;
  const doneN = mine.filter((i) => i.done).length + routines.filter(rDone).length + shared.filter((t) => t.done).length;
  const overdue = isToday ? d.pitems.filter((it) => it.day && it.day < today && !it.done && !it.list_id) : [];
  const mon = mondayIso(day);
  const week = [...Array(7)].map((_, i) => isoDay(addDays(new Date(mon + 'T12:00'), i)));
  const cnt = (iso) => d.pitems.filter((it) => it.day === iso && !it.done && !it.list_id).length + d.todos.filter((t) => t.due_date === iso && t.assignee === d.me && !t.done).length;
  const drag = S.psort === 'manual' && S.preorder;
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}
    ${pnav('day')}
    <div class="dayhead">
      <div><div class="muted small daymonth">${date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</div>
        <div class="bigday"><span class="num">${date.getDate()}.</span>${date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}${isToday ? '<span class="todaybadge">HEUTE</span>' : ''}</div></div>
      <div class="row" style="gap:6px">
        <button class="x tool ${S.psort !== 'manual' ? 'on' : ''}" id="psort" aria-label="Sortieren">${icon('sort', 20)}</button>
        <label class="x tool" aria-label="Datum wählen">${icon('cal', 20)}<input type="date" id="pjump" value="${day}"></label>
      </div>
    </div>
    ${S.psortOpen ? `<div class="sortbar"><span class="muted small">Sortieren nach</span>
      ${[['manual', 'Eigene'], ['time', 'Uhrzeit'], ['priority', 'Priorität']].map(([k, l]) => `<button class="chip" data-ps="${k}" aria-pressed="${S.psort === k}">${l}</button>`).join('')}
      ${S.psort === 'manual' ? `<button class="chip" id="preorder" aria-pressed="${!!S.preorder}">${icon('grip', 14)} Ziehen</button>` : ''}</div>` : ''}
    <div class="weekstrip" id="wstrip">${week.map((iso) => { const n = cnt(iso); const dt = new Date(iso + 'T12:00');
      return `<button data-day="${iso}" class="${iso === day ? 'sel' : ''} ${iso === today ? 'today' : ''}"><span>${WDL[wdOf(iso) - 1]}</span><b>${dt.getDate()}</b><i>${n ? '•'.repeat(Math.min(n, 3)) : ''}</i></button>`; }).join('')}</div>
    <div class="dayprog"><div class="bar tint-violet" style="margin:0"><i style="--w:${total ? Math.round((doneN / total) * 100) : 0}%"></i></div><span class="muted small num">${doneN}/${total}</span></div>
    ${overdue.length ? `<button class="card overdue-banner" id="pullover">${icon('undo', 16)} ${pl(overdue.length, 'offene Aufgabe', 'offene Aufgaben')} von früher – nach heute holen</button>` : ''}
    <div id="swipe">
    ${routines.length ? `<h3><span class="rdot"></span>Routinen</h3><div class="card list">${routines.map((r) => `
      <div class="task rrow ${rDone(r) ? 'done' : ''}" data-id="${r.id}" data-day="${day}" style="${r.color ? `--pc:${PCOLORS[r.color]}` : ''}"><div class="box sq">${rDone(r) ? icon('check') : ''}</div>
        <div class="grow"><div class="t">${esc(r.title)}</div>${r.time ? `<div class="meta">${icon('clock', 12)}${fmtTime(r.time)}</div>` : ''}</div>${prioSvg(r.priority)}${pdot(r.color)}</div>`).join('')}</div>` : ''}
    ${shared.length ? `<h3>${icon('users', 13, 'inl')} Gemeinsam</h3><div class="card list">${shared.map((t) => `
      <div class="task srow ${t.done ? 'done' : ''}" data-id="${t.id}"><div class="box sq">${t.done ? icon('check') : ''}</div>
        <div class="grow"><div class="t">${esc(t.title)}</div><div class="meta">${catIcon(t.category)}${t.due_time ? fmtTime(t.due_time) + '<span>·</span>' : ''}${t.private ? 'Privat' : 'aus To-Dos'}</div></div></div>`).join('')}</div>` : ''}
    ${routines.length || shared.length ? '<h3>Aufgaben</h3>' : '<div style="height:12px"></div>'}
    ${open.length || doneL.length ? `<div class="card list" id="plist">${open.map((it) => pRow(it, { drag })).join('')}${doneL.map((it) => pRow(it)).join('')}</div>`
      : `<div class="empty" style="padding:22px 0 8px">${icon('sparkles', 26)}<p>${isToday ? 'Noch nichts für heute.' : 'Nichts geplant.'}</p></div>`}
    </div>
    ${addBox('Todo hinzufügen …')}
    <label class="check hidedone"><input type="checkbox" id="phide" ${S.phideDone ? 'checked' : ''}> Erledigte ausblenden</label>`;
  bindModeSwitch(); bindPnav(); bindPRows();
  const go = (iso, dir) => { S.pdir = dir; location.hash = iso === today ? '#plan' : '#plan/day/' + iso; };
  app.querySelectorAll('#wstrip [data-day]').forEach((b) => (b.onclick = () => go(b.dataset.day, b.dataset.day > day ? 1 : -1)));
  $('#pjump').onchange = (e) => e.target.value && go(e.target.value, e.target.value > day ? 1 : -1);
  $('#psort').onclick = () => { S.psortOpen = !S.psortOpen; rerender(); };
  app.querySelectorAll('[data-ps]').forEach((b) => (b.onclick = () => { S.psort = b.dataset.ps; ls('psort', S.psort); S.preorder = false; rerender(); }));
  if ($('#preorder')) $('#preorder').onclick = () => { S.preorder = !S.preorder; rerender(); };
  $('#phide').onchange = (e) => { S.phideDone = e.target.checked; ls('phide', S.phideDone ? '1' : '0'); rerender(); };
  if ($('#pullover')) $('#pullover').onclick = () => guard(async () => {
    const base = nextSort(mine);
    await Promise.all(overdue.map((it, i) => api.update('planner_items', it.id, { day: today, sort: base + i })));
    await refresh(); rerender(); toast(`${overdue.length} nach heute geholt`);
  });
  if (drag && $('#plist')) dragSort($('#plist'), saveOrder);
  bindAddBox((titles) => titles.map((title, i) => ({ title, day, sort: nextSort(mine) + i })));
  // Wischen: links = nächster Tag, rechts = vorheriger
  const sw = $('#swipe'); let x0 = null, y0 = null;
  sw.ontouchstart = (e) => { if (e.target.closest('.handle')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
  sw.ontouchend = (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(isoDay(addDays(date, dx < 0 ? 1 : -1)), dx < 0 ? 1 : -1);
  };
  if (S.pdir && !REDUCED) { sw.classList.add(S.pdir > 0 ? 'from-right' : 'from-left'); S.pdir = 0; }
}

// ---------- Someday ----------
function renderSomeday() {
  const d = S.d, items = d.pitems.filter((it) => !it.day && !it.list_id);
  const open = sortItems(items.filter((i) => !i.done)), done = items.filter((i) => i.done && !S.phideDone);
  const drag = S.psort === 'manual' && S.preorder;
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}${pnav('someday')}
    <div class="dayhead"><div><div class="muted small daymonth">Irgendwann</div><div class="bigday">Someday</div></div>
      <button class="x tool ${S.preorder ? 'on' : ''}" id="preorder" aria-label="Ziehen zum Sortieren">${icon('grip', 20)}</button></div>
    <div style="height:10px"></div>
    ${open.length || done.length ? `<div class="card list" id="plist">${open.map((it) => pRow(it, { someday: true, drag })).join('')}${done.map((it) => pRow(it, { someday: true })).join('')}</div>`
      : `<div class="empty">${icon('clock', 28)}<p>Alles, was „irgendwann mal“ passieren soll.</p></div>`}
    ${addBox('Irgendwann mal …')}`;
  bindModeSwitch(); bindPnav(); bindPRows();
  $('#preorder').onclick = () => { S.psort = 'manual'; S.preorder = !S.preorder; rerender(); };
  if (drag && $('#plist')) dragSort($('#plist'), saveOrder);
  bindAddBox((titles) => titles.map((title, i) => ({ title, day: null, sort: nextSort(items) + i })));
}

// ---------- Checklisten ----------
function renderLists(id) {
  const d = S.d, lists = [...d.plists].sort((a, b) => a.sort - b.sort);
  const cur = lists.find((l) => l.id === (id || S.plist)) || lists[0];
  if (cur) S.plist = cur.id;
  const items = cur ? d.pitems.filter((it) => it.list_id === cur.id) : [];
  const open = sortItems(items.filter((i) => !i.done)), done = items.filter((i) => i.done);
  const drag = !!S.preorder;
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}${pnav('lists')}
    <div class="chips scroll" style="margin-top:14px">${lists.map((l) => `<button class="chip" data-list="${l.id}" aria-pressed="${l.id === cur?.id}">${esc(l.name)} <span class="muted">${d.pitems.filter((it) => it.list_id === l.id && !it.done).length}</span></button>`).join('')}
      <button class="chip" id="newlist">${icon('plus', 14)} Neue Liste</button></div>
    ${cur ? `
      <div class="dayhead"><div><div class="muted small daymonth">Checkliste · ${done.length}/${items.length}</div><div class="bigday listname">${esc(cur.name)}</div></div>
        <div class="row" style="gap:6px"><button class="x tool ${drag ? 'on' : ''}" id="preorder" aria-label="Sortieren">${icon('grip', 20)}</button><button class="x tool" id="editlist" aria-label="Liste bearbeiten">${icon('pencil', 19)}</button></div></div>
      <div class="bar tint-mint" style="margin:10px 0 0"><i style="--w:${items.length ? Math.round((done.length / items.length) * 100) : 0}%"></i></div>
      <div style="height:12px"></div>
      ${items.length ? `<div class="card list" id="plist">${open.map((it) => pRow(it, { drag, showDay: true })).join('')}${done.map((it) => pRow(it)).join('')}</div>` : ''}
      ${addBox('Punkt hinzufügen …')}`
      : `<div class="empty">${icon('todo', 28)}<p>Noch keine Checkliste.</p></div>`}`;
  bindModeSwitch(); bindPnav(); bindPRows();
  app.querySelectorAll('[data-list]').forEach((b) => (b.onclick = () => { location.hash = '#plan/lists/' + b.dataset.list; }));
  $('#newlist').onclick = () => editList(null);
  if (!cur) return;
  $('#editlist').onclick = () => editList(cur);
  $('#preorder').onclick = () => { S.preorder = !S.preorder; rerender(); };
  if (drag && $('#plist')) dragSort($('#plist'), saveOrder);
  bindAddBox((titles) => titles.map((title, i) => ({ title, list_id: cur.id, day: null, sort: nextSort(items) + i })));
}
function editList(l) {
  dialog(`<h2>${l ? 'Liste bearbeiten' : 'Neue Checkliste'}</h2>
    <label>Name</label><input name="name" value="${esc(l?.name || '')}" required placeholder="z. B. Projekt Da Vinci">
    <div class="row" style="margin-top:18px">${l ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    if (l) await api.update('planner_lists', l.id, { name: f.name.value.trim() });
    else { const [n] = await api.insert('planner_lists', [{ name: f.name.value.trim(), sort: S.d.plists.length }]); S.plist = n.id; location.hash = '#plan/lists/' + n.id; }
  },
  l ? async () => { if (!confirm(`„${l.name}“ mit allen Punkten löschen?`)) throw new Error('Abgebrochen'); await api.remove('planner_lists', l.id); S.plist = null; location.hash = '#plan/lists'; } : null);
}

// ---------- Bearbeiten ----------
function editPItem(it) {
  const d = S.d, wk = mondayIso(it.day || TODAY());
  const goals = d.pgoals.filter((g) => g.week === wk || g.id === it.goal_id);
  const qd = [['Heute', TODAY()], ['Morgen', isoDay(addDays(new Date(), 1))], ['Nächste Woche', isoDay(addDays(new Date(mondayIso(TODAY()) + 'T12:00'), 7))], ['Someday', '']];
  dialog(`
    <h2>Bearbeiten</h2>
    <textarea name="title" rows="2" required>${esc(it.title)}</textarea>
    <label>Datum & Uhrzeit</label>
    <div class="row"><input type="date" name="day" value="${it.day || ''}" class="grow"><input type="time" name="time" value="${fmtTime(it.time)}" style="width:40%"></div>
    <div class="chips" style="margin-top:8px">${qd.map(([l, v]) => `<button type="button" class="chip" data-qd="${v}">${l}</button>`).join('')}</div>
    <label>Erinnerung</label>
    <div class="seg">${[['', 'Keine'], ['0', 'Pünktlich'], ['30', '30 Min'], ['60', '1 Std']].map(([v, l]) => `<button type="button" data-rm="${v}" aria-pressed="${String(it.remind_min ?? '') === v}">${l}</button>`).join('')}</div>
    <input type="hidden" name="remind" value="${it.remind_min ?? ''}">
    <label>Farbe</label>
    <div class="colors"><button type="button" data-col="" aria-pressed="${!it.color}" class="nocol">${icon('x', 14)}</button>${Object.entries(PCOLORS).map(([k, c]) => `<button type="button" data-col="${k}" aria-pressed="${it.color === k}" style="background:${c}"></button>`).join('')}</div>
    <input type="hidden" name="color" value="${it.color || ''}">
    <label>Priorität</label>
    <div class="seg prioseg">${[0, 1, 2, 3].map((n) => `<button type="button" data-pr="${n}" aria-pressed="${it.priority === n}">${n ? prioSvg(n) : '–'}</button>`).join('')}</div>
    <input type="hidden" name="priority" value="${it.priority}">
    ${goals.length ? `<label>${icon('target', 13, 'inl')} Wochenziel</label><select name="goal"><option value="">— keins —</option>${goals.map((g) => `<option value="${g.id}" ${g.id === it.goal_id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select>` : ''}
    ${d.plists.length ? `<label>Checkliste</label><select name="list"><option value="">— keine (Tag/Someday) —</option>${d.plists.map((l) => `<option value="${l.id}" ${l.id === it.list_id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` : ''}
    <label>Notiz</label><textarea name="note" rows="2" placeholder="Details …">${esc(it.note || '')}</textarea>
    ${it.day ? `<a class="btn secondary block" style="margin-top:14px" target="_blank" rel="noopener" href="${esc(calendarLink({ title: it.title, note: it.note, due_date: it.day, due_time: it.time }))}">${icon('cal', 17)} In Google Kalender</a>` : ''}
    <div class="row" style="margin-top:18px"><button type="button" class="danger" data-del>Löschen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const day = f.day.value || null, time = day && f.time.value ? f.time.value : null;
    const remind = time && f.remind.value !== '' ? +f.remind.value : null;
    const patch = { title: f.title.value.trim(), day, time, remind_min: remind, color: f.color.value || null, priority: +f.priority.value, note: f.note.value.trim() || null,
      goal_id: f.goal ? f.goal.value || null : it.goal_id, list_id: f.list ? f.list.value || null : it.list_id };
    if (patch.day !== it.day || patch.time !== it.time || patch.remind_min !== it.remind_min) patch.reminded_at = null;
    await api.update('planner_items', it.id, patch);
  },
  async () => { await api.remove('planner_items', it.id); },
  (f) => {
    const pick = (sel, input, attr) => f.querySelectorAll(sel).forEach((b) => (b.onclick = () => { input.value = b.getAttribute(attr); f.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    pick('[data-rm]', f.remind, 'data-rm'); pick('[data-col]', f.color, 'data-col'); pick('[data-pr]', f.priority, 'data-pr');
    f.querySelectorAll('[data-qd]').forEach((b) => (b.onclick = () => { f.day.value = b.dataset.qd; if (!f.day.value) f.time.value = ''; }));
  });
}

// ---------- Routinen ----------
function renderRoutines() {
  const d = S.d, mon = mondayIso(TODAY());
  const week = [...Array(7)].map((_, i) => isoDay(addDays(new Date(mon + 'T12:00'), i)));
  const list = [...d.proutines].sort((a, b) => a.sort - b.sort);
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}${pnav('routines')}
    <div class="dayhead"><div><div class="muted small daymonth">Wiederkehrend</div><div class="bigday">Routinen</div></div></div>
    <p class="muted small" style="margin:6px 4px 12px">Routinen erscheinen an ihren Wochentagen automatisch auf deinen Tagesseiten.</p>
    ${list.length ? `<div class="card list">${list.map((r) => {
      const due = week.filter((iso) => r.weekdays.includes(wdOf(iso)));
      const done = due.filter((iso) => d.plog.some((l) => l.routine_id === r.id && l.day === iso)).length;
      return `<div class="task routine ${r.active ? '' : 'paused'}" data-id="${r.id}" style="${r.color ? `--pc:${PCOLORS[r.color]}` : ''}">
        <span class="ico-s" style="background:color-mix(in srgb, var(--pc, var(--coral)) 15%, transparent);color:var(--pc, var(--coral))">${icon('repeat', 15)}</span>
        <div class="grow"><div class="t">${esc(r.title)}</div>
          <div class="wdays">${WDL.map((w, i) => `<span class="${r.weekdays.includes(i + 1) ? 'on' : ''} ${week[i] <= TODAY() && d.plog.some((l) => l.routine_id === r.id && l.day === week[i]) ? 'done' : ''}">${w}</span>`).join('')}${r.time ? `<em>${fmtTime(r.time)}</em>` : ''}</div></div>
        <div class="rstat"><b class="num">${done}/${due.length}</b><span>Woche</span></div></div>`; }).join('')}</div>`
      : `<div class="empty">${icon('repeat', 28)}<p>Noch keine Routinen – z. B. „Blumen gießen“ jeden Montag und Donnerstag.</p></div>`}
    <button class="secondary block" id="addr" style="margin-top:12px">${icon('plus', 17)} Routine hinzufügen</button>`;
  bindModeSwitch(); bindPnav();
  app.querySelectorAll('.routine').forEach((row) => (row.onclick = () => editRoutine(d.proutines.find((r) => r.id === row.dataset.id))));
  $('#addr').onclick = () => editRoutine(null);
}
function editRoutine(r) {
  const isNew = !r;
  r = r || { title: '', weekdays: [1, 2, 3, 4, 5, 6, 7], time: null, color: null, priority: 0, active: true };
  dialog(`
    <h2>${isNew ? 'Neue Routine' : 'Routine'}</h2>
    <label>Was?</label><input name="title" value="${esc(r.title)}" required placeholder="z. B. Blumen gießen">
    <label>An welchen Tagen?</label>
    <div class="wdpick">${WDL.map((w, i) => `<button type="button" data-wd="${i + 1}" aria-pressed="${r.weekdays.includes(i + 1)}">${w}</button>`).join('')}</div>
    <div class="chips" style="margin-top:8px"><button type="button" class="chip" data-wset="1,2,3,4,5,6,7">Täglich</button><button type="button" class="chip" data-wset="1,2,3,4,5">Werktags</button><button type="button" class="chip" data-wset="6,7">Wochenende</button></div>
    <label>Uhrzeit (optional)</label><input type="time" name="time" value="${fmtTime(r.time)}">
    <label>Farbe</label>
    <div class="colors"><button type="button" data-col="" aria-pressed="${!r.color}" class="nocol">${icon('x', 14)}</button>${Object.entries(PCOLORS).map(([k, c]) => `<button type="button" data-col="${k}" aria-pressed="${r.color === k}" style="background:${c}"></button>`).join('')}</div>
    <input type="hidden" name="color" value="${r.color || ''}">
    <label>Priorität</label>
    <div class="seg prioseg">${[0, 1, 2, 3].map((n) => `<button type="button" data-pr="${n}" aria-pressed="${r.priority === n}">${n ? prioSvg(n) : '–'}</button>`).join('')}</div>
    <input type="hidden" name="priority" value="${r.priority}">
    ${isNew ? '' : `<label class="check"><input type="checkbox" name="active" ${r.active ? 'checked' : ''}> Aktiv</label>`}
    <div class="row" style="margin-top:18px">${isNew ? '' : '<button type="button" class="danger" data-del>Löschen</button>'}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const weekdays = [...f.querySelectorAll('[data-wd][aria-pressed="true"]')].map((b) => +b.dataset.wd);
    if (!weekdays.length) throw new Error('Mindestens einen Tag wählen');
    const row = { title: f.title.value.trim(), weekdays, time: f.time.value || null, color: f.color.value || null, priority: +f.priority.value, active: f.active ? f.active.checked : true };
    if (isNew) await api.insert('planner_routines', [{ ...row, sort: S.d.proutines.length }]); else await api.update('planner_routines', r.id, row);
  },
  isNew ? null : async () => { await api.remove('planner_routines', r.id); },
  (f) => {
    f.querySelectorAll('[data-wd]').forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
    f.querySelectorAll('[data-wset]').forEach((b) => (b.onclick = () => { const set = b.dataset.wset.split(',').map(Number); f.querySelectorAll('[data-wd]').forEach((x) => x.setAttribute('aria-pressed', set.includes(+x.dataset.wd))); }));
    const pick = (sel, input, attr) => f.querySelectorAll(sel).forEach((b) => (b.onclick = () => { input.value = b.getAttribute(attr); f.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    pick('[data-col]', f.color, 'data-col'); pick('[data-pr]', f.priority, 'data-pr');
  });
}

// ---------- Ziele & Statistik ----------
function renderGoals(wk) {
  const d = S.d, today = TODAY();
  wk = /^\d{4}-\d\d-\d\d$/.test(wk || '') ? mondayIso(wk) : mondayIso(today);
  const goals = d.pgoals.filter((g) => g.week === wk);
  const linked = (g) => d.pitems.filter((it) => it.goal_id === g.id);
  const kw = isoWeek(new Date(wk + 'T12:00'));
  // Statistik: letzte 14 Tage
  const days = [...Array(14)].map((_, i) => isoDay(addDays(new Date(), i - 13)));
  const doneOn = (iso) => d.pitems.filter((it) => it.done && it.done_at && isoDay(new Date(it.done_at)) === iso).length
    + d.plog.filter((l) => l.day === iso).length + d.todos.filter((t) => t.done && t.done_by === d.me && t.done_at && isoDay(new Date(t.done_at)) === iso).length;
  const counts = days.map(doneOn), max = Math.max(1, ...counts);
  const weekDays = [...Array(7)].map((_, i) => isoDay(addDays(new Date(mondayIso(today) + 'T12:00'), i)));
  const weekDone = weekDays.reduce((a, iso) => a + doneOn(iso), 0);
  let streak = 0; for (let i = 13; i >= 0; i--) { if (counts[i] > 0) streak++; else if (i < 13) break; }
  const rDue = weekDays.filter((iso) => iso <= today).flatMap((iso) => d.proutines.filter((r) => r.active && r.weekdays.includes(wdOf(iso))).map((r) => [r.id, iso]));
  const rQuote = rDue.length ? Math.round((rDue.filter(([id, iso]) => d.plog.some((l) => l.routine_id === id && l.day === iso)).length / rDue.length) * 100) : null;
  const shift = (n) => isoDay(addDays(new Date(wk + 'T12:00'), n * 7));
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}${pnav('goals')}
    <div class="dayhead"><div><div class="muted small daymonth">Wochenziele</div><div class="bigday">KW ${kw}</div></div>
      <div class="row" style="gap:4px"><a class="x tool" href="#plan/goals/${shift(-1)}" aria-label="Vorherige Woche">${icon('back', 20)}</a><a class="x tool flip" href="#plan/goals/${shift(1)}" aria-label="Nächste Woche">${icon('back', 20)}</a></div></div>
    ${goals.length ? goals.map((g) => { const l = linked(g), dn = l.filter((i) => i.done).length;
      return `<div class="card goal tint-${g.color || 'violet'}" data-id="${g.id}"><div class="row spread"><b>${icon('target', 16, 'inl')} ${esc(g.title)}</b><span class="num small muted">${dn}/${l.length}</span></div>
        <div class="bar" style="height:8px"><i style="--w:${l.length ? Math.round((dn / l.length) * 100) : 0}%"></i></div>
        ${l.length ? `<div class="goalitems">${l.slice(0, 6).map((i) => `<span class="${i.done ? 'done' : ''}">${i.done ? icon('check', 12) : '○'} ${esc(i.title)}</span>`).join('')}</div>` : '<p class="muted small" style="margin:10px 0 0">Ordne Aufgaben im Bearbeiten-Fenster diesem Ziel zu.</p>'}</div>`; }).join('')
      : `<div class="empty" style="padding:24px 0 8px">${icon('target', 28)}<p>Kein Ziel für diese Woche.</p></div>`}
    <button class="secondary block" id="addgoal">${icon('plus', 17)} Wochenziel hinzufügen</button>
    <h2>Statistik</h2>
    <div class="stats" style="margin-top:0">
      <div class="card stat tint-violet"><div class="label">${icon('check', 15)} Diese Woche</div><div class="val" data-count="${weekDone}">${weekDone}</div><div class="sub">erledigt</div></div>
      <div class="card stat tint-coral"><div class="label">${icon('sparkles', 15)} Serie</div><div class="val" data-count="${streak}">${streak}</div><div class="sub">${streak === 1 ? 'Tag' : 'Tage'} am Stück</div></div>
    </div>
    <div class="card"><div class="row spread"><b>Erledigt · 14 Tage</b>${rQuote != null ? `<span class="muted small">Routinen diese Woche: <b class="num">${rQuote} %</b></span>` : ''}</div>
      <div class="cols">${days.map((iso, i) => `<div class="col ${iso === today ? 'today' : ''}"><div class="colbar"><i style="--h:${Math.round((counts[i] / max) * 100)}%"></i></div><span>${counts[i] || ''}</span><em>${WDL[wdOf(iso) - 1].slice(0, 1)}</em></div>`).join('')}</div></div>`;
  bindModeSwitch(); bindPnav();
  app.querySelectorAll('.goal').forEach((c) => (c.onclick = () => editGoal(d.pgoals.find((g) => g.id === c.dataset.id), wk)));
  $('#addgoal').onclick = () => editGoal(null, wk);
}
function editGoal(g, wk) {
  dialog(`<h2>${g ? 'Wochenziel' : 'Neues Wochenziel'}</h2>
    <label>Ziel</label><input name="title" value="${esc(g?.title || '')}" required placeholder="z. B. Portfolio fertig">
    <label>Farbe</label><div class="seg">${['violet', 'coral', 'mint', 'sky'].map((c) => `<button type="button" data-gc="${c}" aria-pressed="${(g?.color || 'violet') === c}"><span class="dot" style="background:var(--${c})"></span></button>`).join('')}</div>
    <input type="hidden" name="color" value="${g?.color || 'violet'}">
    <div class="row" style="margin-top:18px">${g ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const row = { title: f.title.value.trim(), color: f.color.value };
    if (g) await api.update('planner_goals', g.id, row); else await api.insert('planner_goals', [{ ...row, week: wk }]);
  },
  g ? async () => { await api.remove('planner_goals', g.id); } : null,
  (f) => f.querySelectorAll('[data-gc]').forEach((b) => (b.onclick = () => { f.color.value = b.dataset.gc; f.querySelectorAll('[data-gc]').forEach((x) => x.setAttribute('aria-pressed', x === b)); })));
}

// ------------------------------------------------------------
// Putzen (ehemals „Schönes Schrubben“)
// ------------------------------------------------------------
const DAY = 864e5;
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const monday = (d) => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const pctTxt = (x) => (x == null || isNaN(x) ? '–' : Math.round(x * 100) + ' %');
const fmtDM = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const thor = (s) => (s.due_count ? s.due_done / s.due_count : 1);
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const isDue = (t, last, now = new Date()) => !t.interval_days || !last || (now - new Date(last)) / DAY >= t.interval_days - 0.5;
const ROOM_IC = [['bad', 'bath'], ['küche', 'kitchen'], ['wohn', 'sofa'], ['schlaf', 'bed'], ['flur', 'door'], ['ganze', 'home']];
const roomIc = (r) => (ROOM_IC.find(([k]) => r.name.toLowerCase().includes(k)) || [, 'clean'])[1];
function ago(iso) {
  if (!iso) return 'noch nie';
  const days = Math.floor((startOfDay(new Date()) - startOfDay(new Date(iso))) / DAY);
  return days <= 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
}
function deriveClean(d) {
  d.byRoom = Object.fromEntries(d.rooms.map((r) => [r.id, r]));
  d.tasksOf = (roomId) => d.tasks.filter((t) => t.room_id === roomId && !t.archived).sort((a, b) => a.sort - b.sort || a.id - b.id);
  const sessAt = Object.fromEntries(d.sessions.map((s) => [s.id, s.done_at]));
  d.lastDone = {};
  for (const st of d.sessionTasks) {
    const at = sessAt[st.session_id];
    if (at && (!d.lastDone[st.task_id] || at > d.lastDone[st.task_id])) d.lastDone[st.task_id] = at;
  }
  d.lastSession = {};
  for (const s of d.sessions) if (!d.lastSession[s.room_id] || s.done_at > d.lastSession[s.room_id].done_at) d.lastSession[s.room_id] = s;
}
const weekPlans = (mon) => {
  const days = [...Array(7)].map((_, i) => isoDay(addDays(mon, i)));
  return S.d.plans.filter((p) => days.includes(p.day)).sort((a, b) => a.day.localeCompare(b.day));
};
const cleanNav = (cur) => `<div class="seg" style="margin:10px 0 4px">${[['', 'Räume'], ['plan', 'Planen'], ['stats', 'Statistik'], ['tasks', 'Aufgaben']]
  .map(([k, l]) => `<button data-cnav="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
const bindCleanNav = () => app.querySelectorAll('[data-cnav]').forEach((b) => (b.onclick = () => { location.hash = '#clean' + (b.dataset.cnav ? '/' + b.dataset.cnav : ''); }));

function renderClean(sub, arg) {
  if (sub === 'room') return renderCleanRoom(+arg);
  if (sub === 'plan') return renderCleanPlan();
  if (sub === 'stats') return renderCleanStats();
  if (sub === 'tasks') return renderCleanTasks();
  return renderCleanHome();
}

function renderCleanHome() {
  const d = S.d, today = TODAY();
  const plans = weekPlans(monday(new Date())).filter((p) => p.day >= today);
  const myNext = weekPlans(addDays(monday(new Date()), 7)).some((p) => p.member_id === d.me);
  const card = (r) => {
    const last = d.lastSession[r.id], tasks = d.tasksOf(r.id);
    const due = tasks.filter((t) => isDue(t, d.lastDone[t.id])), extra = due.filter((t) => t.interval_days).length;
    const days = last ? Math.floor((Date.now() - new Date(last.done_at)) / DAY) : null;
    // Frische: 0 Tage = voll, ab 14 Tagen leer
    const fresh = days == null ? 0 : Math.max(0.04, 1 - days / 14);
    const tint = days == null || days >= 10 ? 'coral' : days >= 5 ? 'sky' : 'mint';
    return `<a class="nav cleanroom tint-${tint}" href="#clean/room/${r.id}"><span class="ico">${icon(roomIc(r), 19)}</span>
      <span class="grow"><div class="name">${esc(r.name)}</div>
        <div class="meta">${last ? `${ago(last.done_at)} · ${esc(member(last.member_id)?.name || '?')} · ${pctTxt(thor(last))}` : 'noch nie geputzt'}</div>
        <div class="bar" style="height:4px;margin-top:8px"><i style="--w:${Math.round(fresh * 100)}%"></i></div></span>
      <span class="cnt"><b>${due.length}</b><span>${extra ? `<span class="warn">+${extra}</span>` : 'To-dos'}</span></span></a>`;
  };
  app.innerHTML = `
    <div class="glow"></div>
    <h1>Putzen</h1>
    ${cleanNav('')}
    ${new Date().getDay() === 0 && !myNext ? `<a class="card hint-card" href="#clean/plan" style="display:block;color:inherit;text-decoration:none;margin-top:12px"><b>${icon('cal', 16, 'inl')} Es ist Sonntag!</b><div class="muted small">Wann putzt du nächste Woche? Tippe zum Planen.</div></a>` : ''}
    <h3>Welchen Raum nimmst du dir vor?</h3>
    <div class="card list">${d.rooms.map(card).join('')}</div>
    <h2>Diese Woche geplant</h2>
    <div class="card">
      ${plans.length ? plans.map((p) => `
        <div class="row" style="padding:5px 0"><span class="dot" style="background:${esc(member(p.member_id)?.color)}"></span>
          <span style="width:70px" class="small">${p.day === today ? '<b>Heute</b>' : WD[new Date(p.day + 'T12:00').getDay()] + ' ' + fmtDM(p.day + 'T12:00')}</span>
          <span class="grow small">${esc(member(p.member_id)?.name)}: ${p.room_ids.map((id) => esc(d.byRoom[id]?.name)).join(', ')}</span></div>`).join('')
        : '<p class="muted small" style="margin:0">Noch nichts geplant.</p>'}
      <a href="#clean/plan" class="btn secondary block" style="margin-top:12px;background:var(--bg)">${icon('cal', 17)} Woche planen</a>
    </div>`;
  bindCleanNav();
}

function renderCleanRoom(roomId) {
  const d = S.d, room = d.byRoom[roomId];
  if (!room) return renderCleanHome();
  if (!S.clean || S.clean.roomId !== roomId) S.clean = { roomId, checked: new Set(), who: d.me, date: TODAY() };
  const c = S.clean, tasks = d.tasksOf(roomId);
  const due = tasks.filter((t) => isDue(t, d.lastDone[t.id])), extra = tasks.filter((t) => !due.includes(t));
  const doneDue = due.filter((t) => c.checked.has(t.id)).length;
  const sections = [...new Set(due.map((t) => t.section || ''))];
  const p = due.length ? doneDue / due.length : 1;
  const row = (t, isExtra) => `
    <div class="task ctask ${c.checked.has(t.id) ? 'done' : ''}" data-id="${t.id}" role="checkbox" aria-checked="${c.checked.has(t.id)}" tabindex="0">
      <div class="box">${c.checked.has(t.id) ? icon('check') : ''}</div>
      <div class="grow"><div class="t">${esc(t.title)}</div>${t.interval_days ? `<div class="meta"><span class="pill ${isExtra ? '' : 'due'}">${t.interval_days >= 60 ? 'selten' : 'gelegentlich'}${isExtra ? ' · ' + ago(d.lastDone[t.id]) : ' · fällig'}</span></div>` : ''}</div>
    </div>`;
  app.innerHTML = `
    <div class="glow"></div>
    <a class="backlink" href="#clean">${icon('back', 18)} Putzen</a>
    <div class="row spread" style="align-items:flex-end"><h1>${esc(room.name)}</h1><button class="secondary" id="all" style="padding:8px 14px;font-size:14px">${doneDue === due.length && due.length ? 'Keine' : 'Alle'} abhaken</button></div>
    <div class="row spread small" style="margin-top:10px"><span class="muted">${doneDue} von ${due.length} erledigt</span><b class="num">${pctTxt(p)}</b></div>
    <div class="bar progress tint-mint" style="height:8px;margin-top:6px"><i style="--w:${Math.round(p * 100)}%"></i></div>
    ${sections.map((sec) => `${sec ? `<h3>${esc(sec)}</h3>` : '<div style="height:14px"></div>'}
      <div class="card list">${due.filter((t) => (t.section || '') === sec).map((t) => row(t, false)).join('')}</div>`).join('')}
    <form id="addf" class="addbar"><input id="addt" placeholder="Neues To-do für ${esc(room.name)} …" maxlength="120"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    ${extra.length ? `<details ${extra.some((t) => c.checked.has(t.id)) ? 'open' : ''}><summary>${icon('chev', 16)} Gerade nicht fällig · ${extra.length} · zählt als Bonus</summary>
      <div class="card list">${extra.map((t) => row(t, true)).join('')}</div></details>` : ''}
    <div class="savebar">
      <div class="row">
        <div class="seg grow">${d.members.map((m) => `<button data-who="${m.id}" aria-pressed="${c.who === m.id}"><span class="dot" style="background:${esc(m.color)}"></span> ${esc(m.name)}</button>`).join('')}</div>
        <input type="date" id="date" value="${c.date}" max="${TODAY()}" aria-label="Datum">
      </div>
      <button class="block" id="save" style="margin-top:10px" ${c.checked.size ? '' : 'disabled'}>${icon('check', 18)} Fertig – speichern</button>
    </div>`;
  app.querySelectorAll('.ctask').forEach((el) => {
    const toggle = () => { const id = +el.dataset.id; c.checked.has(id) ? c.checked.delete(id) : c.checked.add(id); rerender(); };
    el.onclick = toggle;
    el.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } };
  });
  $('#all').onclick = () => { const allDone = due.every((t) => c.checked.has(t.id)); due.forEach((t) => (allDone ? c.checked.delete(t.id) : c.checked.add(t.id))); rerender(); };
  $('#addf').onsubmit = (e) => {
    e.preventDefault();
    const title = $('#addt').value.trim(); if (!title) return;
    guard(async () => {
      const row = await api.upsertTask({ room_id: roomId, section: null, title, interval_days: null, sort: Math.max(-1, ...tasks.map((t) => t.sort)) + 1, archived: false });
      if (row?.id) c.checked.add(row.id);
      await refresh(); rerender(); toast('To-do hinzugefügt');
    });
  };
  app.querySelectorAll('[data-who]').forEach((b) => (b.onclick = () => { c.who = b.dataset.who; rerender(); }));
  $('#date').onchange = (e) => { c.date = e.target.value || TODAY(); };
  $('#save').onclick = async (e) => {
    e.currentTarget.disabled = true;
    const at = c.date === TODAY() ? new Date() : new Date(c.date + 'T12:00');
    const ok = await guard(async () => {
      await api.saveSession({ room_id: roomId, member_id: c.who, done_at: at.toISOString(), due_count: due.length, due_done: doneDue,
        extra_done: extra.filter((t) => c.checked.has(t.id)).length }, [...c.checked]);
      await refresh(); return true;
    });
    if (ok) { toast(p >= 1 ? `Perfekt! ${room.name} glänzt ✨` : `${room.name} gespeichert – ${pctTxt(p)} gründlich`); S.clean = null; location.hash = '#clean'; }
    else $('#save').disabled = false;
  };
}

function renderCleanPlan() {
  const d = S.d, today = TODAY();
  if (S.planWeek == null) S.planWeek = new Date().getDay() === 0 ? 1 : 0;
  const mon = addDays(monday(new Date()), S.planWeek * 7);
  const days = [...Array(7)].map((_, i) => addDays(mon, i)).filter((dt) => isoDay(dt) >= today).map((date) => {
    const iso = isoDay(date);
    const mine = d.plans.find((p) => p.member_id === d.me && p.day === iso);
    const others = d.plans.filter((p) => p.member_id !== d.me && p.day === iso);
    return `<div class="card day ${iso === today ? 'today' : ''}">
      <div class="row spread"><b>${WD[date.getDay()]}, ${date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</b>${iso === today ? '<span class="pill due">Heute</span>' : ''}</div>
      <div class="chips" style="--mine:${esc(d.meM.color)}">${d.rooms.map((r) => `<button class="chip pchip" data-day="${iso}" data-room="${r.id}" aria-pressed="${!!mine?.room_ids.includes(r.id)}">${icon(roomIc(r))} ${esc(r.name)}</button>`).join('')}</div>
      ${others.map((p) => `<div class="muted small row" style="gap:6px;margin-top:10px"><span class="dot" style="background:${esc(member(p.member_id)?.color)}"></span>${esc(member(p.member_id)?.name)}: ${p.room_ids.map((id) => esc(d.byRoom[id]?.name)).join(', ')}</div>`).join('')}
    </div>`;
  }).join('');
  app.innerHTML = `
    <div class="glow"></div>
    <h1>Putzen</h1>
    ${cleanNav('plan')}
    <p class="muted small" style="margin:14px 4px">Tippe die Räume an, die du an einem Tag putzen willst.${d.other ? ` ${esc(d.other.name)}s Plan steht darunter.` : ''}</p>
    <div class="seg" style="margin-bottom:12px"><button data-w="0" aria-pressed="${S.planWeek === 0}">Diese Woche</button><button data-w="1" aria-pressed="${S.planWeek === 1}">Nächste Woche</button></div>
    ${days}`;
  bindCleanNav();
  app.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { S.planWeek = +b.dataset.w; rerender(); }));
  app.querySelectorAll('.pchip').forEach((b) => (b.onclick = async () => {
    const day = b.dataset.day, room = +b.dataset.room;
    let p = d.plans.find((x) => x.member_id === d.me && x.day === day);
    const ids = new Set(p?.room_ids || []);
    ids.has(room) ? ids.delete(room) : ids.add(room);
    const room_ids = [...ids].sort((a, b) => a - b);
    if (p) p.room_ids = room_ids; else d.plans.push((p = { member_id: d.me, day, room_ids }));
    if (!room_ids.length) d.plans = d.plans.filter((x) => x !== p);
    rerender();
    await guard(() => api.setPlan(d.me, day, room_ids));
  }));
}

// ---------- Statistik ----------
let chartLib; const charts = [];
const loadChart = () => window.Chart ? Promise.resolve(window.Chart) : (chartLib ||= new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.js';
  s.onload = () => res(window.Chart); s.onerror = rej; document.head.appendChild(s);
}));
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
}
function bucketsFor(range, from) {
  const monthly = range === '12m' || range === 'all', out = [];
  let cur = monthly ? new Date(from.getFullYear(), from.getMonth(), 1) : monday(from);
  while (cur <= new Date()) {
    const next = monthly ? new Date(cur.getFullYear(), cur.getMonth() + 1, 1) : addDays(cur, 7);
    out.push({ from: cur, to: next, label: monthly ? cur.toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }) : 'KW ' + isoWeek(cur) });
    cur = next;
  }
  return { monthly, buckets: out };
}
function renderCleanStats() {
  const d = S.d, M = d.members;
  S.range ||= '3m'; S.shareBy ||= 'sessions';
  const ranges = { '4w': ['4 Wo.', 28], '3m': ['3 Mon.', 91], '12m': ['12 Mon.', 365], all: ['Alles', null] };
  const oldest = d.sessions.length ? new Date(d.sessions[d.sessions.length - 1].done_at) : new Date();
  const from = ranges[S.range][1] ? startOfDay(addDays(new Date(), -ranges[S.range][1] + 1)) : startOfDay(oldest);
  const ses = d.sessions.filter((s) => new Date(s.done_at) >= from);
  const per = Object.fromEntries(M.map((m) => {
    const mine = ses.filter((s) => s.member_id === m.id);
    return [m.id, { n: mine.length, tasks: mine.reduce((a, s) => a + s.due_done + s.extra_done, 0), thor: avg(mine.map(thor)), perfect: mine.filter((s) => thor(s) >= 1).length, extra: mine.reduce((a, s) => a + s.extra_done, 0) }];
  }));
  const key = S.shareBy === 'sessions' ? 'n' : 'tasks', total = M.reduce((a, m) => a + per[m.id][key], 0);
  const share = (m) => (total ? Math.round((per[m.id][key] / total) * 100) : 0);
  const legend = `<div class="legend">${M.map((m) => `<span><span class="dot" style="background:${esc(m.color)}"></span>${esc(m.name)}</span>`).join('')}</div>`;
  app.innerHTML = `
    <div class="glow"></div>
    <h1>Putzen</h1>
    ${cleanNav('stats')}
    <div class="seg" style="margin:12px 0 14px">${Object.entries(ranges).map(([k, [l]]) => `<button data-r="${k}" aria-pressed="${S.range === k}">${l}</button>`).join('')}</div>
    ${!ses.length ? '<div class="card muted">In diesem Zeitraum wurde noch nichts geputzt.</div>' : `
    <div class="card">
      <div class="row spread"><b>Wer putzt wie viel?</b>
        <div class="seg" style="width:160px;padding:3px"><button data-share="sessions" aria-pressed="${S.shareBy === 'sessions'}" style="padding:6px">Räume</button><button data-share="tasks" aria-pressed="${S.shareBy === 'tasks'}" style="padding:6px">To-dos</button></div>
      </div>
      <div class="split">${M.map((m) => `<div class="bar" style="--tc:${esc(m.color)};flex:${Math.max(share(m), 0.5)};height:14px;margin:0"><i style="--w:100%"></i></div>`).join('')}</div>
      <div class="row spread">${M.map((m) => `<div><div class="row small" style="gap:6px"><span class="dot" style="background:${esc(m.color)}"></span><b>${esc(m.name)}</b></div>
        <div class="bignum"><span data-count="${share(m)}">${share(m)}</span> %</div><div class="muted small">${per[m.id][key]} ${key === 'n' ? 'Räume' : 'To-dos'}</div></div>`).join('')}</div>
    </div>
    <div class="stats" style="margin-top:0">${M.map((m) => `<div class="card stat" style="--tc:${esc(m.color)};--ts:color-mix(in srgb, ${esc(m.color)} 14%, transparent)">
      <div class="label"><span class="dot" style="background:${esc(m.color)}"></span> Gründlichkeit ${esc(m.name)}</div>
      <div class="val"><span data-count="${per[m.id].thor == null ? 0 : Math.round(per[m.id].thor * 100)}">${pctTxt(per[m.id].thor).replace(' %', '')}</span><small> %</small></div>
      <div class="sub">${per[m.id].perfect}× alles erledigt${per[m.id].extra ? ` · ${per[m.id].extra} Extras` : ''}</div></div>`).join('')}</div>
    <h2>Geputzte Räume im Verlauf</h2><div class="card">${legend}<div class="chart-box"><canvas id="c1"></canvas></div></div>
    <h2>Gründlichkeit im Verlauf</h2><div class="card">${legend}<div class="chart-box"><canvas id="c2"></canvas></div></div>
    <h2>Nach Raum</h2><div class="card">${legend}<div class="chart-box tall"><canvas id="c3"></canvas></div></div>`}
    <h2>Letzte Einträge</h2>
    <div class="card list">${d.sessions.slice(0, 25).map((s) => `
      <div class="task-edit"><span class="dot" style="background:${esc(member(s.member_id)?.color)}"></span>
        <span class="grow">${esc(d.byRoom[s.room_id]?.name)} <span class="muted small">· ${esc(member(s.member_id)?.name)} · ${fmtDM(s.done_at)}</span></span>
        <b class="num small">${pctTxt(thor(s))}</b><button class="x" data-del="${s.id}" aria-label="Eintrag löschen">${icon('x', 16)}</button></div>`).join('') || '<p class="muted small" style="margin:10px 16px">Noch keine Einträge.</p>'}</div>`;
  bindCleanNav();
  app.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { S.range = b.dataset.r; rerender(); }));
  app.querySelectorAll('[data-share]').forEach((b) => (b.onclick = () => { S.shareBy = b.dataset.share; rerender(); }));
  app.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    if (!confirm('Diesen Eintrag wirklich löschen?')) return;
    guard(async () => { await api.deleteSession(b.dataset.del); await refresh(); rerender(); toast('Gelöscht'); });
  }));
  if (ses.length) drawCleanCharts(ses, from, M);
}
async function drawCleanCharts(ses, from, M) {
  const Chart = await guard(loadChart);
  if (!Chart || !$('#c1')) return;
  charts.splice(0).forEach((c) => c.destroy());
  const css = getComputedStyle(document.documentElement);
  const text = css.getPropertyValue('--muted').trim(), grid = css.getPropertyValue('--line').trim(), surface = css.getPropertyValue('--surface').trim();
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.color = text;
  const d = S.d, { monthly, buckets } = bucketsFor(S.range, from);
  const inB = (s, b) => { const t = new Date(s.done_at); return t >= b.from && t < b.to; };
  const labels = buckets.map((b) => b.label);
  const anim = REDUCED ? false : { duration: 900, easing: 'easeOutQuart' };
  const base = {
    responsive: true, maintainAspectRatio: false, animation: anim, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false }, tooltip: { padding: 10, boxPadding: 4, usePointStyle: true } },
    scales: { x: { grid: { display: false }, border: { color: grid }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: monthly ? 12 : 7 } },
      y: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { precision: 0, maxTicksLimit: 5 } } },
  };
  const counts = M.map((m) => buckets.map((b) => ses.filter((s) => s.member_id === m.id && inB(s, b)).length));
  const make = (id, cfg) => {
    // Diagramme erst zeichnen, wenn sie ins Bild scrollen → sie wachsen sichtbar auf
    const el = $('#' + id); if (!el) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); charts.push(new Chart(el, cfg)); } }, { threshold: 0.2 });
    io.observe(el);
  };
  make('c1', { type: 'bar', data: { labels, datasets: M.map((m, i) => ({ label: m.name, data: counts[i], backgroundColor: m.color, borderColor: surface, borderWidth: { top: 2 }, borderRadius: 5, borderSkipped: false, maxBarThickness: 26 })) },
    options: { ...base, scales: { x: { ...base.scales.x, stacked: true }, y: { ...base.scales.y, stacked: true } } } });
  const th = M.map((m) => buckets.map((b) => { const a = avg(ses.filter((s) => s.member_id === m.id && inB(s, b)).map(thor)); return a == null ? null : Math.round(a * 100); }));
  make('c2', { type: 'line', data: { labels, datasets: M.map((m, i) => ({ label: m.name, data: th[i], borderColor: m.color, backgroundColor: m.color, borderWidth: 2.5, pointRadius: 3.5, pointBorderColor: surface, pointBorderWidth: 2, spanGaps: true, tension: 0.35 })) },
    options: { ...base, scales: { ...base.scales, y: { ...base.scales.y, beginAtZero: false, suggestedMin: 50, max: 100, ticks: { callback: (v) => v + ' %', maxTicksLimit: 5 } } } } });
  make('c3', { type: 'bar', data: { labels: d.rooms.map((r) => r.name), datasets: M.map((m) => ({ label: m.name, data: d.rooms.map((r) => ses.filter((s) => s.room_id === r.id && s.member_id === m.id).length), backgroundColor: m.color, borderRadius: 5, borderSkipped: 'start', maxBarThickness: 14, categoryPercentage: 0.7, barPercentage: 0.9 })) },
    options: { ...base, indexAxis: 'y', interaction: { mode: 'index', intersect: false, axis: 'y' }, scales: { y: { grid: { display: false }, border: { color: grid } }, x: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { precision: 0, maxTicksLimit: 5 } } } } });
}

// ---------- Aufgaben verwalten ----------
function renderCleanTasks() {
  const d = S.d;
  if (!d.byRoom[S.editRoom]) S.editRoom = d.rooms[0]?.id;
  const tasks = d.tasksOf(S.editRoom);
  const sections = [...new Set(tasks.map((t) => t.section || ''))];
  app.innerHTML = `
    <div class="glow"></div>
    <h1>Putzen</h1>
    ${cleanNav('tasks')}
    <div class="chips scroll" style="margin-top:14px">${d.rooms.map((r) => `<button class="chip" data-er="${r.id}" aria-pressed="${S.editRoom === r.id}">${icon(roomIc(r))} ${esc(r.name)}</button>`).join('')}</div>
    ${sections.map((sec) => `${sec ? `<h3>${esc(sec)}</h3>` : '<div style="height:14px"></div>'}<div class="card list">${tasks.filter((t) => (t.section || '') === sec).map((t) => `
      <div class="task-edit" data-edit="${t.id}" style="cursor:pointer"><span class="grow">${esc(t.title)}${t.interval_days ? ` <span class="pill">${t.interval_days >= 60 ? 'selten' : 'gelegentlich'}</span>` : ''}</span>${icon('pencil', 16, 'chev')}</div>`).join('')}</div>`).join('')
      || '<p class="muted small">Keine To-dos.</p>'}
    <button class="secondary block" id="add" style="margin-top:12px">${icon('plus', 17)} To-do hinzufügen</button>`;
  bindCleanNav();
  app.querySelectorAll('[data-er]').forEach((b) => (b.onclick = () => { S.editRoom = +b.dataset.er; rerender(); }));
  app.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => editCleanTask(d.tasks.find((t) => t.id === +b.dataset.edit))));
  $('#add').onclick = () => editCleanTask({ room_id: S.editRoom, section: null, title: '', interval_days: null, sort: (tasks.at(-1)?.sort ?? -1) + 1 });
}
function editCleanTask(t) {
  const d = S.d, sections = [...new Set(d.tasksOf(t.room_id).map((x) => x.section).filter(Boolean))];
  dialog(`
    <h2>${t.id ? 'To-do ändern' : 'Neues To-do'}</h2>
    <p class="muted small" style="margin:0">${esc(d.byRoom[t.room_id]?.name)}</p>
    <label>Aufgabe</label><input name="title" value="${esc(t.title)}" required>
    <label>Bereich (optional)</label><input name="section" list="secs" value="${esc(t.section || '')}" placeholder="z. B. Dusche">
    <datalist id="secs">${sections.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <label>Wie oft?</label><select name="iv">
      <option value="" ${!t.interval_days ? 'selected' : ''}>Jedes Mal</option>
      <option value="21" ${t.interval_days && t.interval_days < 60 ? 'selected' : ''}>Gelegentlich (alle ~3 Wochen)</option>
      <option value="90" ${t.interval_days >= 60 ? 'selected' : ''}>Selten (alle ~3 Monate)</option></select>
    <div class="row" style="margin-top:18px">${t.id ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    await api.upsertTask({ ...(t.id ? { id: t.id } : {}), room_id: t.room_id, title: f.title.value.trim(), section: f.section.value.trim() || null, interval_days: f.iv.value ? +f.iv.value : null, sort: t.sort, archived: false });
  },
  t.id ? async () => { if (!confirm('To-do löschen? Die Statistik bleibt erhalten.')) throw new Error('Abgebrochen'); await api.upsertTask({ id: t.id, archived: true }); } : null);
}

// ---------- Push-Benachrichtigungen ----------
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && (await reg.pushManager.getSubscription());
  return sub ? 'on' : Notification.permission === 'denied' ? 'denied' : 'off';
}
function urlB64ToUint8Array(b64) {
  const raw = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
async function togglePush() {
  await guard(async () => {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await api.deletePushSub(sub.endpoint); await sub.unsubscribe(); toast('Benachrichtigungen aus'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Benachrichtigungen nicht erlaubt');
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(CONFIG.VAPID_PUBLIC_KEY) });
    await api.savePushSub(s); toast('Benachrichtigungen aktiv 🔔');
  });
  rerender();
}
async function pushBlock() {
  const ps = await pushState();
  return DEMO ? '<p class="muted small">Im Demo-Modus nicht verfügbar.</p>'
    : isIOS && !standalone ? '<div class="banner">Auf dem iPhone gehen Benachrichtigungen nur, wenn die App auf dem Home-Bildschirm liegt: Safari → Teilen → „Zum Home-Bildschirm“, dann von dort öffnen.</div>'
    : ps === 'unsupported' ? '<p class="muted small">Dieser Browser unterstützt keine Push-Benachrichtigungen.</p>'
    : ps === 'denied' ? '<p class="muted small">Benachrichtigungen sind blockiert. Erlaube sie in den iPhone-Einstellungen unter Mitteilungen → Schlieplich.</p>'
    : `<div class="row"><button id="push" class="${ps === 'on' ? 'secondary' : ''} grow">${ps === 'on' ? 'Aktiv – ausschalten' : 'Benachrichtigungen aktivieren'}</button>${ps === 'on' ? '<button id="ptest" class="secondary">Test</button>' : ''}</div>`;
}

// ------------------------------------------------------------
// Inventar (Wohnungsbibliothek): Grundriss › Möbel (Frontansicht) › Fach/Schublade › Gegenstände
// ------------------------------------------------------------
const KINDS = { room: ['Raum', 'home'], furniture: ['Möbel', 'archive'], shelf: ['Fach', 'layers'], drawer: ['Schublade', 'archive'], box: ['Kiste', 'box'] };
const STYLE_LABEL = { rod: 'Kleiderstange', top: 'Ablage oben', drawer: 'Schublade', shelf: 'Fach' };
const CHILD_KIND = { room: 'furniture', furniture: 'shelf', shelf: 'box', drawer: 'box', box: 'box' };
const ROOM_ICONS = [['bad', 'bath'], ['küche', 'kitchen'], ['schlaf', 'bed'], ['wohn', 'sofa'], ['flur', 'door'], ['arbeit', 'lamp'], ['ankleide', 'shirt']];
const TINTS = ['violet', 'coral', 'mint', 'sky'];
const placeIcon = (p) => (p.kind === 'room' ? (ROOM_ICONS.find(([k]) => p.name.toLowerCase().includes(k)) || [, 'home'])[1] : KINDS[p.kind]?.[1] || 'box');
const kindLabel = (p) => STYLE_LABEL[p.plan?.style] && p.kind !== 'drawer' && p.plan?.style !== 'shelf' ? STYLE_LABEL[p.plan.style] : KINDS[p.kind]?.[0] || '';
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const stem = (w) => (w.length > 4 ? w.replace(/(en|er|n|e|s)$/, '') : w);

function inv() {
  const d = S.d;
  const byId = Object.fromEntries(d.places.map((p) => [p.id, p]));
  const kids = {}, itemsOf = {};
  for (const p of d.places) (kids[p.parent_id || 'root'] ||= []).push(p);
  for (const k in kids) kids[k].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'de', { numeric: true }));
  for (const i of d.items) (itemsOf[i.place_id] ||= []).push(i);
  for (const k in itemsOf) itemsOf[k].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const path = (id) => { const out = []; let p = byId[id]; while (p && out.length < 12) { out.unshift(p); p = byId[p.parent_id]; } return out; };
  const memo = {};
  const count = (id) => (memo[id] ??= (itemsOf[id]?.length || 0) + (kids[id] || []).reduce((s, c) => s + count(c.id), 0));
  const label = (id) => path(id).map((p) => p.name).join(' › ');
  const furnitureOf = (id) => path(id).find((p) => p.kind === 'furniture');
  return { byId, kids, itemsOf, path, count, label, furnitureOf };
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
  if (!id) return renderInvHome();
  const p = inv().byId[id];
  return p.kind === 'furniture' ? renderFurniture(p) : renderPlace(id);
}

// ---------- Grundriss ----------
function floorPlan(I, opts = {}) {
  const rooms = (I.kids.root || []).filter((r) => r.plan?.rects);
  if (!rooms.length) return '';
  const all = rooms.flatMap((r) => r.plan.rects);
  const pad = 8;
  const x0 = Math.min(...all.map((r) => r[0])) - pad, y0 = Math.min(...all.map((r) => r[1])) - pad;
  const x1 = Math.max(...all.map((r) => r[0] + r[2])) + pad, y1 = Math.max(...all.map((r) => r[1] + r[3])) + pad;
  const hit = opts.hit || new Set();
  let n = 0;
  const roomSvg = rooms.map((r, k) => {
    const t = TINTS[k % 4];
    // Label in eine Ecke setzen, die nicht von Möbeln verdeckt ist
    const furnRects = (I.kids[r.id] || []).filter((f) => f.plan?.rect).map((f) => f.plan.rect);
    const lw = r.name.length * 25 + 20, lh = 56;
    const free = (x, y) => !furnRects.some(([fx, fy, fw, fh]) => x < fx + fw && x + lw > fx && y < fy + fh && y + lh > fy);
    let pos = null;
    for (const q of [...r.plan.rects].sort((a, b) => b[2] * b[3] - a[2] * a[3])) {
      for (const [x, y, anchor] of [[q[0] + q[2] - 24 - lw, q[1] + q[3] - 20 - lh, 'end'], [q[0] + 24, q[1] + 20, 'start'], [q[0] + q[2] - 24 - lw, q[1] + 20, 'end'], [q[0] + 24, q[1] + q[3] - 20 - lh, 'start']]) {
        if (lw < q[2] - 40 && free(x, y)) { pos = [x, y, anchor]; break; }
      }
      if (pos) break;
    }
    const big = r.plan.rects[0];
    const [lx, ly, anchor] = pos || [big[0] + 24, big[1] + 20, 'start'];
    return `<a href="#inv/${r.id}" class="room tint-${t}">${r.plan.rects.map((q) => `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" />`).join('')}
      <text x="${anchor === 'end' ? lx + lw : lx}" y="${ly + 42}" text-anchor="${anchor}" class="rlabel">${esc(r.name)}</text></a>`;
  }).join('');
  const furn = rooms.flatMap((r) => (I.kids[r.id] || []).filter((f) => f.plan?.rect).map((f) => {
    const [x, y, w, h] = f.plan.rect, c = I.count(f.id), vertical = h > w * 1.5;
    const cx = x + w / 2, cy = y + h / 2, fs = Math.min(32, (vertical ? h : w) / Math.max(4, f.name.length * 0.66));
    return `<a href="#inv/${f.id}" class="furn ${hit.has(f.id) ? 'hit' : ''}" style="--i:${n++}">
      <rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="16" />
      <text x="${cx}" y="${cy}" font-size="${fs}" ${vertical ? `transform="rotate(-90 ${cx} ${cy})"` : ''} dominant-baseline="central" text-anchor="middle">${esc(f.name)}</text>
      ${c ? `<g class="badge"><circle cx="${x + w - 26}" cy="${y + 26}" r="22" /><text x="${x + w - 26}" y="${y + 27}" dominant-baseline="central" text-anchor="middle">${c}</text></g>` : ''}
    </a>`;
  })).join('');
  return `<svg class="plan" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img" aria-label="Grundriss">
    <g class="rooms">${roomSvg}</g><g class="furns">${furn}</g></svg>`;
}

function renderInvHome() {
  const I = inv(), rooms = I.kids.root || [];
  const unplanned = rooms.filter((r) => !r.plan?.rects);
  app.innerHTML = `
    <div class="glow"></div>
    <div class="invhead"><h1>Inventar</h1><span class="muted small">${pl(S.d.items.length, 'Ding', 'Dinge')} erfasst</span></div>
    <div class="searchbar">${icon('search', 19)}<input id="iq" type="search" placeholder="Wo ist …? z. B. Lichterkette" autocomplete="off" value="${esc(S.invQ || '')}"></div>
    <div id="ires"></div>
    <div id="planbox">${floorPlan(I)}</div>
    <h2>Räume</h2>
    <div class="card list">${rooms.map((r, k) => `
      <a class="nav tint-${TINTS[k % 4]}" href="#inv/${r.id}"><span class="ico">${icon(placeIcon(r), 19)}</span>
        <span class="grow"><div class="name">${esc(r.name)}</div><div class="meta">${pl((I.kids[r.id] || []).length, 'Möbel', 'Möbel')} · ${pl(I.count(r.id), 'Ding', 'Dinge')}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>
    <button class="secondary block" id="addroom">${icon('plus', 17)} Raum hinzufügen</button>
    ${unplanned.length ? `<p class="muted small" style="margin:8px 4px">${unplanned.map((r) => esc(r.name)).join(', ')} ${unplanned.length === 1 ? 'ist' : 'sind'} noch nicht im Grundriss eingezeichnet.</p>` : ''}`;
  const q = $('#iq'), res = $('#ires'), box = $('#planbox');
  const show = () => {
    S.invQ = q.value;
    const hits = invSearch(q.value);
    const hitFurn = new Set(hits.map((h) => I.furnitureOf(h.it ? h.it.place_id : h.p.id)?.id).filter(Boolean));
    box.innerHTML = floorPlan(I, { hit: hitFurn });
    box.classList.toggle('searching', !!q.value.trim());
    res.innerHTML = !q.value.trim() ? '' : hits.length ? `<div class="card list" style="margin-top:12px">${hits.slice(0, 8).map((h) => h.it ? `
      <a class="nav" href="#inv/${h.it.place_id}"><span class="ico-s">${icon('tag', 15)}</span>
        <span class="grow"><div class="name">${esc(h.it.name)}</div><div class="meta">${esc(I.label(h.it.place_id))}</div></span>${icon('chev', 18, 'chev')}</a>` : `
      <a class="nav" href="#inv/${h.p.id}">${thumb(h.p)}
        <span class="grow"><div class="name">${esc(h.p.name)}</div><div class="meta">${esc(kindLabel(h.p))}${h.p.parent_id ? ' · ' + esc(I.label(h.p.parent_id)) : ''}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>`
      : `<div class="empty" style="padding:24px 0 4px">${icon('search', 26)}<p>Nichts gefunden für „${esc(q.value)}“.</p></div>`;
    loadPhotos();
  };
  q.oninput = show;
  if (S.invQ) show();
  $('#addroom').onclick = () => editPlace(null, null);
}

// ---------- Möbel: Frontansicht ----------
function renderFurniture(p) {
  const I = inv(), room = I.byId[p.parent_id], kids = I.kids[p.id] || [];
  const front = p.plan?.front, inGrid = front ? kids.filter((c) => c.plan?.cell) : [];
  const rest = kids.filter((c) => !inGrid.includes(c));
  const items = I.itemsOf[p.id] || [];
  const cell = (c) => {
    const [col, row, cs, rs] = c.plan.cell, n = I.count(c.id), style = c.plan.style || (c.kind === 'drawer' ? 'drawer' : 'shelf');
    const preview = (I.itemsOf[c.id] || []).slice(0, 3).map((i) => esc(i.name)).join(', ');
    return `<a class="cell ${style} ${n ? 'filled' : ''}" href="#inv/${c.id}" style="animation-delay:${(row * 3 + col) * 35}ms;grid-column:${col + 1}/span ${cs};grid-row:${row + 1}/span ${rs}">
      ${style === 'rod' ? '<i class="rod"></i>' : ''}${style === 'drawer' ? '<i class="handle"></i>' : ''}
      <span class="cname">${esc(c.name)}</span>
      ${preview ? `<span class="cprev">${preview}${n > 3 ? ' …' : ''}</span>` : ''}
      ${n ? `<span class="cbadge">${n}</span>` : ''}</a>`;
  };
  app.innerHTML = `
    <div class="glow"></div>
    <a class="backlink" href="#inv/${room?.id || ''}">${icon('back', 18)} ${esc(room?.name || 'Inventar')}</a>
    <div class="row spread" style="align-items:flex-start"><h1>${esc(p.name)}</h1><button class="x" id="editp" aria-label="Bearbeiten">${icon('pencil', 19)}</button></div>
    <p class="muted small" style="margin:0 2px">${esc(room?.name || '')} · ${pl(kids.length, 'Fach', 'Fächer')} · ${pl(I.count(p.id), 'Ding', 'Dinge')}${p.note ? ' · ' + esc(p.note) : ''}</p>
    ${front ? `<div class="front" style="grid-template-columns:repeat(${front.cols},1fr);grid-template-rows:repeat(${front.rows},minmax(${front.rows > 8 ? 34 : 46}px,auto))">${inGrid.map(cell).join('')}</div>
      <p class="muted small" style="text-align:center;margin:8px 0 0">Tippe auf ein Fach oder eine Schublade</p>` : ''}
    ${rest.length || !front ? `<h2>${front ? 'Außerdem' : 'Darin'}</h2>${rest.length ? `<div class="card list">${rest.map((c) => `
      <a class="nav" href="#inv/${c.id}">${thumb(c)}<span class="grow"><div class="name">${esc(c.name)}</div><div class="meta">${esc(kindLabel(c))} · ${pl(I.count(c.id), 'Ding', 'Dinge')}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>` : ''}` : ''}
    <button class="secondary block" id="addchild" style="margin-top:12px">${icon('plus', 17)} Fach / Schublade hinzufügen</button>
    ${photoBlock(p)}
    ${captureBlock(p, items)}`;
  $('#editp').onclick = () => editPlace(p, p.parent_id);
  $('#addchild').onclick = () => editPlace(null, p.id, 'shelf');
  bindPhoto(p); bindCapture(p);
}

// ---------- Raum / Fach / Schublade / Kiste ----------
function renderPlace(id) {
  const I = inv(), p = I.byId[id], path = I.path(id), parent = I.byId[p.parent_id];
  const kids = I.kids[id] || [], items = I.itemsOf[id] || [];
  const childKind = CHILD_KIND[p.kind];
  const roomPlan = p.kind === 'room' && p.plan?.rects ? roomMini(I, p) : '';
  app.innerHTML = `
    <div class="glow"></div>
    <a class="backlink" href="${parent ? '#inv/' + parent.id : '#inv'}">${icon('back', 18)} ${esc(parent ? parent.name : 'Grundriss')}</a>
    ${path.length > 2 ? `<div class="crumbs">${path.slice(0, -1).map((x) => `<a href="#inv/${x.id}">${esc(x.name)}</a>`).join(' › ')}</div>` : ''}
    <div class="row spread" style="align-items:flex-start"><h1>${esc(p.name)}</h1><button class="x" id="editp" aria-label="Bearbeiten">${icon('pencil', 19)}</button></div>
    <p class="muted small" style="margin:0 2px">${esc(kindLabel(p))} · ${pl(I.count(id), 'Ding', 'Dinge')}${p.note ? ' · ' + esc(p.note) : ''}</p>
    ${roomPlan}
    ${p.kind === 'room' ? '' : captureBlock(p, items)}
    ${kids.length ? `<h2>${p.kind === 'room' ? 'Möbel' : 'Darin'}</h2><div class="card list">${kids.map((c) => `
      <a class="nav" href="#inv/${c.id}">${thumb(c)}
        <span class="grow"><div class="name">${esc(c.name)}</div><div class="meta">${esc(kindLabel(c))} · ${pl(I.count(c.id), 'Ding', 'Dinge')}</div></span>${icon('chev', 18, 'chev')}</a>`).join('')}</div>` : ''}
    <button class="secondary block" id="addchild" style="margin-top:12px">${icon('plus', 17)} ${esc(KINDS[childKind][0])} hinzufügen</button>
    ${photoBlock(p)}
    ${p.kind === 'room' ? captureBlock(p, items) : ''}`;
  $('#editp').onclick = () => editPlace(p, p.parent_id);
  $('#addchild').onclick = () => editPlace(null, id, childKind);
  bindPhoto(p); bindCapture(p);
}

// Ausschnitt des Grundrisses für einen Raum
function roomMini(I, r) {
  const rs = r.plan.rects, pad = 20;
  const x0 = Math.min(...rs.map((q) => q[0])) - pad, y0 = Math.min(...rs.map((q) => q[1])) - pad;
  const x1 = Math.max(...rs.map((q) => q[0] + q[2])) + pad, y1 = Math.max(...rs.map((q) => q[1] + q[3])) + pad;
  const k = (I.kids.root || []).indexOf(r);
  const furn = (I.kids[r.id] || []).filter((f) => f.plan?.rect).map((f, n) => {
    const [x, y, w, h] = f.plan.rect, vertical = h > w * 1.5, cx = x + w / 2, cy = y + h / 2;
    const fs = Math.min(32, (vertical ? h : w) / Math.max(4, f.name.length * 0.66));
    return `<a href="#inv/${f.id}" class="furn" style="--i:${n}"><rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="16" />
      <text x="${cx}" y="${cy}" font-size="${fs}" ${vertical ? `transform="rotate(-90 ${cx} ${cy})"` : ''} dominant-baseline="central" text-anchor="middle">${esc(f.name)}</text></a>`;
  }).join('');
  return `<svg class="plan mini" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" style="max-height:${Math.min(420, (y1 - y0) / (x1 - x0) * 360)}px">
    <g class="rooms"><g class="room tint-${TINTS[k % 4]}">${rs.map((q) => `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" />`).join('')}</g></g><g class="furns">${furn}</g></svg>`;
}

// ---------- Foto ----------
function photoBlock(p) {
  return `${p.photo_path ? `<div class="photo" data-photo="${esc(p.photo_path)}"><button class="secondary photo-btn" id="photo">${icon('camera', 16)} Neues Foto</button></div>`
    : `<button class="card photo-add" id="photo">${icon('camera', 22)}<span>Foto von ${esc(p.name)}</span></button>`}
    <input type="file" id="file" accept="image/*" hidden>`;
}
function bindPhoto(p) {
  $('#photo').onclick = () => $('#file').click();
  $('#file').onchange = (e) => e.target.files[0] && uploadPlacePhoto(p, e.target.files[0]);
}

// ---------- Schnell erfassen: tippen oder sprechen ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const NUMS = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, paar: 'ein paar', viele: 'viele' };
function parseThings(text) {
  return text.split(/\s*(?:,|;|\n|\.\s| und | sowie | plus | außerdem )\s*/i).map((s) => s.trim().replace(/\.$/, '')).filter(Boolean).map((s) => {
    let note = null, m;
    if ((m = s.match(/^(\d+)\s*x?\s+(.+)$/i))) { note = m[1] + '×'; s = m[2]; }
    else if ((m = s.match(/^(ein|eine|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|ein paar|paar|viele)\s+(.+)$/i))) {
      const n = NUMS[m[1].toLowerCase().replace('ein paar', 'paar')]; if (n !== 1) note = typeof n === 'number' ? n + '×' : n; s = m[2];
    }
    s = s.replace(/^(die|der|das|den|mein|meine|unsere?|noch)\s+/i, '');
    return { name: s.charAt(0).toUpperCase() + s.slice(1), note };
  });
}
function captureBlock(p, items) {
  return `
    <h2>Was liegt hier? <span class="muted" style="font-weight:500">${items.length || ''}</span></h2>
    <form id="capture" class="capture">
      <textarea id="iname" rows="2" placeholder="Tippen oder sprechen: „Lichterketten, zwei Kerzen und Geschenkpapier“"></textarea>
      <div class="row">
        ${SR ? `<button type="button" class="secondary mic" id="mic">${icon('mic', 18)} Sprechen</button>` : `<span class="muted small grow">Tipp: Diktier-Mikro der Tastatur nutzen</span>`}
        <span class="grow"></span><button class="icon" aria-label="Eintragen">${icon('plus', 22)}</button>
      </div>
      <div id="preview" class="chips"></div>
    </form>
    ${items.length ? `<div class="card list" style="margin-top:12px">${items.map((i) => `
      <div class="task item" data-id="${i.id}"><span class="ico-s">${icon('tag', 15)}</span>
        <div class="grow"><div class="t">${esc(i.name)}</div>${i.note || i.tags?.length ? `<div class="meta">${esc([i.note, ...(i.tags || [])].filter(Boolean).join(' · '))}</div>` : ''}</div>
        ${icon('chev', 16, 'chev')}</div>`).join('')}</div>` : ''}`;
}
function bindCapture(p) {
  const f = $('#capture'); if (!f) return;
  const ta = $('#iname'), prev = $('#preview');
  const update = () => { prev.innerHTML = parseThings(ta.value).map((t) => `<span class="chip">${esc(t.name)}${t.note ? ` <span class="muted">${esc(t.note)}</span>` : ''}</span>`).join(''); };
  ta.oninput = update;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = (e) => {
    e.preventDefault();
    const things = parseThings(ta.value); if (!things.length) return;
    guard(async () => {
      await api.insert('inv_items', things.map((t) => ({ place_id: p.id, name: t.name, note: t.note })));
      await refresh(); rerender();
      toast(things.length === 1 ? `${things[0].name} eingetragen` : `${things.length} Dinge eingetragen`);
    });
  };
  const mic = $('#mic');
  if (mic) {
    let rec = null;
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = true;
      const base = ta.value ? ta.value.replace(/\s*$/, ', ') : '';
      rec.onresult = (e) => { ta.value = base + [...e.results].map((r) => r[0].transcript).join(' '); update(); };
      rec.onerror = (e) => { toast(e.error === 'not-allowed' ? 'Mikrofon nicht erlaubt – nutze das Diktier-Mikro der Tastatur' : 'Spracherkennung: ' + e.error); };
      rec.onend = () => { rec = null; mic.classList.remove('rec'); mic.innerHTML = `${icon('mic', 18)} Sprechen`; };
      rec.start(); mic.classList.add('rec'); mic.innerHTML = `${icon('mic', 18)} Fertig`;
    };
  }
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
