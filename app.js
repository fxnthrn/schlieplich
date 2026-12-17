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
  try { return await fn(); } catch (e) { console.error(e); toast('Fehler: ' + (e.message || e)); }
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
  for (const a of tabs.querySelectorAll('a')) a.insertAdjacentHTML('afterbegin', icon({ home: 'home', shop: 'cart', todos: 'todo', more: 'more' }[a.dataset.tab], 23));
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
  const view = location.hash.slice(1) || 'home';
  if (!route.keep) $('#toast').classList.remove('show');
  for (const a of tabs.querySelectorAll('a')) a.classList.toggle('active', a.dataset.tab === view);
  ({ home: renderHome, shop: renderShop, todos: renderTodos, more: renderMore }[view] || renderHome)();
  if (!route.keep) scrollTo(0, 0);
  route.keep = false;
}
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
  const shopOpen = d.shop.filter((i) => !i.checked).length;
  const open = openTodos();
  const byDue = (a, b) => (a.due_date + (a.due_time || '')).localeCompare(b.due_date + (b.due_time || ''));
  const due = open.filter((t) => t.due_date && t.due_date <= TODAY() && isMine(t)).sort(byDue);
  const week = open.filter((t) => t.due_date && t.due_date > TODAY() && t.due_date <= isoDay(addDays(new Date(), 7))).sort(byDue);
  const nav = (href, ic, name, meta, extra = '') => `
    <a class="nav ${extra}" ${href ? `href="${href}"` : ''}><span class="ico">${icon(ic, 19)}</span>
      <span class="grow"><div class="name">${name}</div><div class="meta">${meta}</div></span>
      ${href ? icon(href.startsWith('..') ? 'ext' : 'chev', 18, 'chev') : ''}</a>`;
  app.innerHTML = `
    ${DEMO ? '<div class="banner">Demo-Modus · Daten bleiben nur in diesem Browser</div>' : ''}
    <div class="topbar">${wordmark()}<a class="avatar" href="#more" style="background:${esc(d.meM.color)}">${esc(d.meM.name.slice(0, 1).toUpperCase())}</a></div>
    <p class="muted small" style="margin:22px 0 0">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>${hi}, ${esc(d.meM.name)}</h1>
    <div class="stats">
      <a class="card stat" href="#shop"><div class="label">${icon('cart', 15)} Einkauf</div><div class="val">${shopOpen}</div><div class="sub">auf der Liste</div></a>
      <a class="card stat" href="#todos"><div class="label">${icon('todo', 15)} To-Dos</div><div class="val">${open.length}</div><div class="sub">offen${due.length ? ` · <span class="warn">${due.length} fällig</span>` : ''}</div></a>
    </div>
    ${due.length ? `<h2>Heute</h2><div class="card list">${due.slice(0, 6).map(todoRow).join('')}</div>` : ''}
    ${week.length ? `<h2>Nächste 7 Tage</h2><div class="card list">${week.slice(0, 5).map(todoRow).join('')}</div>` : ''}
    <h2>Bereiche</h2>
    <div class="card list">
      ${nav('#shop', 'cart', 'Einkauf', 'Liste und Stammartikel')}
      ${nav('#todos', 'todo', 'To-Dos', 'Termine, Wohnung, Reisen …')}
      ${nav('../putzplan/', 'clean', 'Putzen', 'Schönes Schrubben')}
      ${nav('', 'box', 'Inventar', 'Kommt bald', 'soon')}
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
      toggleItem(item);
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

async function toggleItem(item) {
  const checked = !item.checked;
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
        <div class="meta">${icon(TODO_ICON[t.category] || 'pin')}${t.due_date ? `<span class="${overdue ? 'warn' : ''}">${esc(fmtDue(t))}</span><span>·</span>` : ''}${t.private ? `${icon('lock')}Privat` : who ? `<span class="dot" style="background:${esc(who.color)}"></span>${esc(nameOf(t.assignee))}` : 'Zusammen'}${t.note ? `<span>·</span>${icon('note')}` : ''}</div>
      </div>
    </div>`;
}
function bindTodoRows() {
  for (const row of app.querySelectorAll('.task.todo')) {
    row.onclick = (e) => {
      const t = S.d.todos.find((x) => x.id === row.dataset.id);
      if (e.target.closest('.box')) return toggleTodo(t);
      editTodo(t);
    };
  }
}
async function toggleTodo(t) {
  const done = !t.done;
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
