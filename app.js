import { api, DEMO } from './api.js';
import { icon } from './icons.js';
import { PACK_ICON, PACK_ORDER, PACK_EMOJI, PACK_CAT_EMOJI } from './pack-catalog.js';
import { CONFIG } from './config.js';

const app = document.getElementById('app');
const VERSION='33';
// Persönliche Farben: frisch, pastellig, aber gut sichtbar
const SWATCHES = ['#257de0', '#f47230', '#7c9cff', '#b69cff', '#ff8fab', '#ff7a6b', '#ffb37a', '#f2c14e', '#9ccc65', '#5fcf9e', '#4fb3a9', '#6cc4f0'];
// Farbschemata der App
const THEMES = [
  ['standard', 'Standard', ['#6b5cff', '#ff7246', '#10b981']],
  ['pfirsich', 'Pfirsich', ['#f08a6c', '#f6b38f', '#86c5a4']],
  ['lavendel', 'Lavendel', ['#9b87f5', '#f29bb8', '#7fcfb2']],
  ['salbei', 'Salbei', ['#5daf8c', '#f2a679', '#8fb7e8']],
  ['himmel', 'Himmel', ['#5b9cf0', '#ff9f8f', '#6cc8a8']],
  ['sonne', 'Sonne', ['#eb9a3c', '#f37e6b', '#79c495']],
  ['rose', 'Rosé', ['#e57fa3', '#f4a988', '#8cc7c0']],
];
// Farbwelten: [Schlüssel, Name, [Grund, Karte, Akzent]]
const WORLDS = [
  ['wolke', 'Lavendelwolke', ['#ebe6ff', '#f8f6ff', '#7b61ff']],
  ['sorbet', 'Pfirsichsorbet', ['#ffe4d8', '#fff5ef', '#e9785a']],
  ['garten', 'Minzgarten', ['#daf2e6', '#f2fbf6', '#2f9e75']],
  ['ozean', 'Ozean', ['#d9e9fb', '#f3f8ff', '#3b7fe0']],
  ['zitrone', 'Zitronenbaiser', ['#fbf1c7', '#fffbea', '#d29a00']],
  ['beere', 'Beerentraum', ['#f8dbe7', '#fff2f7', '#d64f86']],
];
const applyTheme = (t) => {
  document.documentElement.dataset.theme = t || 'standard';
  try { localStorage.setItem('theme', t || 'standard'); } catch {}
  // Statusleiste am iPhone an den Hintergrund anpassen
  requestAnimationFrame(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
  });
};
try { applyTheme(localStorage.getItem('theme')); } catch {}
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
async function refresh() { S.d = derive(await api.loadAll()); if (S.d.meM?.theme) applyTheme(S.d.meM.theme); }

// Neue Version automatisch laden (z. B. nach Updates, sonst bleibt eine alte App im Cache)
async function checkVersion() {
  if (DEMO) return;
  try {
    const v = (await (await fetch('version.txt?' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (v && v !== VERSION) { toast('Neue Version wird geladen …'); setTimeout(() => location.reload(), 600); }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });

// ------------------------------------------------------------
// Start & Routing
// ------------------------------------------------------------
async function boot() {
  if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  checkVersion();
  const h0 = location.hash;
  const uid = await guard(() => api.init());
  const rec = h0.match(/^#recover=([\w-]+)/);
  if (rec) return renderRecover(rec[1]);
  if (/type=recovery/.test(h0) && uid) return renderRecover(null);
  if (/error_code=/.test(h0)) { history.replaceState(null, '', location.pathname); renderLogin('Der Link ist abgelaufen oder wurde schon benutzt. Fordere unten einen neuen an.'); return; }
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
  for (const a of tabs.querySelectorAll('a')) a.insertAdjacentHTML('afterbegin', icon({ home: 'home', shop: 'cart', todos: 'todo', clean: 'clean', save: 'piggy' }[a.dataset.tab], 23));
  // Desktop-Seitenleiste: Marke oben, Lebensplanung + Einstellungen unten (am Handy ausgeblendet)
  tabs.insertAdjacentHTML('afterbegin', `<a class="side-brand" href="#home" aria-label="Schlieplich">${wordmark()}</a>`);
  tabs.insertAdjacentHTML('beforeend', `<a class="side-only" href="#pack" data-tab="pack">${icon('luggage', 23)}Packen</a><a class="side-only" href="#inv" data-tab="inv">${icon('box', 23)}Inventar</a><a class="side-only" href="leben/" data-tab="leben">${icon('route', 23)}Lebensplanung</a>
    <a class="side-only side-me" href="#more" data-tab="more"><span class="avatar" style="background:${esc(S.d.meM.color)}">${esc(S.d.meM.name.slice(0, 1).toUpperCase())}</span>${esc(S.d.meM.name)}<small>Einstellungen</small></a>`);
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
  app.dataset.view = view;
    if (view !== 'clean' || sub !== 'room') S.clean = S.clean && view === 'clean' ? S.clean : null;
  ({ home: renderHome, shop: renderShop, todos: renderTodos, clean: () => renderClean(arg, arg2), plan: () => renderPlanner(arg, arg2), inv: () => renderInv(arg), pack: () => renderPack(arg), save: renderSave, more: renderMore }[view] || renderHome)();
  animate(full);
  loadPhotos();
  if (full) { scrollTo(0, 0); app.scrollTo(0, 0); }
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
  for (const el of app.querySelectorAll('h1, h2, h3, .stat, .card.list > *, .card.people, .card.goal, .card:has(.cols), .card.myplan, .btile, .empty, .tile, .addbar, .seg, .chips, .photo, .photo-add, .searchbar, button.block, .hint-card')) { el.classList.add('reveal'); io.observe(el); }
  for (const el of app.querySelectorAll('.bar, [data-count]')) io.observe(el);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rerender = () => { route.keep = true; route(); };

// ------------------------------------------------------------
// Login
// ------------------------------------------------------------
async function renderRecover(token) {
  tabs.hidden = true;
  app.innerHTML = `<div style="margin:14vh 0 8px">${wordmark('big')}</div><p class="muted">Link wird geprüft …</p>`;
  const ok = token ? await guard(async () => { await api.recover(token); return true; }) : true;
  history.replaceState(null, '', location.pathname);
  if (!ok) { app.innerHTML = `<div style="margin:14vh 0 8px">${wordmark('big')}</div><div class="card"><h2>Link ungültig</h2><p class="muted">Der Link ist abgelaufen oder wurde schon benutzt. Lass dir einen neuen geben.</p></div>`; return; }
  const email = await api.email();
  app.innerHTML = `
    <div style="margin:12vh 0 8px">${wordmark('big')}</div>
    <h2>Neues Passwort festlegen</h2>
    <p class="muted" style="margin-bottom:18px">Lass 1Password ein Passwort erzeugen und speichere den Login dort, bevor du auf „Speichern“ tippst.</p>
    <form id="recform">
      <label for="ru">Konto</label><input id="ru" type="email" name="username" autocomplete="username" value="${esc(email)}" readonly>
      <label for="rp">Neues Passwort</label><input id="rp" type="password" name="pw" autocomplete="new-password" minlength="10" required>
      <label for="rp2">Passwort wiederholen</label><input id="rp2" type="password" name="pw2" autocomplete="new-password" minlength="10" required>
      <p class="small" id="rerr" style="color:var(--danger,#d33);min-height:1.2em;margin:8px 0 0"></p>
      <button class="block" style="margin-top:12px">Speichern und anmelden</button>
    </form>`;
  $('#recform').oninput = () => ($('#rerr').textContent = '');
  $('#recform').onsubmit = (e) => {
    e.preventDefault();
    if (e.target.pw.value !== e.target.pw2.value) { $('#rerr').textContent = 'Die beiden Passwörter sind nicht gleich.'; return; }
    guard(async () => { await api.setPassword(e.target.pw.value); toast('Passwort gespeichert'); setTimeout(() => location.replace(location.pathname + '#home'), 900); });
  };
}

function renderLogin(note) {
  tabs.hidden = true;
  app.innerHTML = `
    <div style="margin:18vh 0 8px">${wordmark('big')}</div>
    <p class="muted" style="margin-bottom:28px">Melde dich mit deinem Schlieplich-Konto an.</p>
    <form id="login">
      <label for="em">E-Mail</label><input id="em" type="email" autocomplete="username" required>
      <label for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password" required>
      <button class="block" style="margin-top:22px">Anmelden</button>
    </form>
    <button class="ghost block" id="forgot" style="margin-top:10px">Passwort vergessen?</button>
    <p class="muted small" id="lnote" style="margin-top:10px">${note ? esc(note) : ''}</p>`;
  $('#forgot').onclick = () => {
    const em = $('#em').value.trim();
    if (!em) { $('#lnote').textContent = 'Trag oben zuerst deine E-Mail-Adresse ein.'; $('#em').focus(); return; }
    guard(async () => { await api.sendReset(em); $('#lnote').textContent = 'Mail ist unterwegs. Öffne den Link darin auf diesem Gerät, dann kannst du ein neues Passwort festlegen.'; });
  };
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

function lifeMeta() {
  const lp = S.d.life;
  if (!lp?.st) return 'Facharzt, Umzug, Familie, Finanzen';
  const r = (lp.results || []).find((x) => x.s === lp.st.sc && String(x.f) === String(lp.st.f === 'x' ? lp.st.fx : lp.st.f));
  const fmt = (iso) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  return r?.exam ? `Szenario ${lp.st.sc} · Prüfung ca. ${fmt(r.exam)}` : `Szenario ${lp.st.sc} · ${lp.st.f === 'x' ? lp.st.fx : lp.st.f} %`;
}
function cleanMeta() {
  const d = S.d, today = TODAY();
  const mine = d.plans.find((p) => p.member_id === d.me && p.day === today);
  if (mine?.room_ids.length) return 'Heute geplant: ' + mine.room_ids.map((id) => d.byRoom[id]?.name).filter(Boolean).join(', ');
  const stale = d.rooms.map((r) => [r, d.lastSession[r.id]]).sort((a, b) => (a[1]?.done_at || '').localeCompare(b[1]?.done_at || ''))[0];
  return stale ? `Am längsten her: ${stale[0].name} (${ago(stale[1]?.done_at)})` : 'Schönes Schrubben';
}
function myDayCard() {
  const tiles = BUCKETS.map((b) => {
    const open = bucketItems(b.k).filter((i) => !i.done);
    return `<a class="mini tint-${b.tint}" href="#plan/b/${b.k}"><span class="bic">${icon(b.ic, 15)}</span><b class="num" data-count="${open.length}">${open.length}</b><span>${b.name}</span></a>`;
  }).join('');
  const easy = bucketItems('easy').filter((i) => !i.done);
  return `<h2>Mein Planer</h2><div class="card myplan"><div class="minis">${tiles}</div>
    ${easy.length ? `<a class="easyhint" href="#plan/b/easy">${icon('sofa', 15)} Keine Energie? ${pl(easy.length, 'leichte Sache wartet', 'leichte Sachen warten')} auf dich ${icon('chev', 14)}</a>` : ''}</div>`;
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
  const next = open.filter((t) => t.due_date && t.due_date <= isoDay(addDays(new Date(), 7)) && isMine(t)).sort(byDue);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const goals = d.saveGoals.filter((g) => !g.archived), g = goals.find((x) => x.id === ls('saveGoal')) || goals[0];
  const gs = g ? goalSum(g) : 0;
  app.innerHTML = `
    <div class="glow"></div>
    ${DEMO ? '<div class="banner">Demo-Modus · Daten bleiben nur in diesem Browser</div>' : ''}
    <div class="topbar">${wordmark()}<span class="row" style="gap:10px"><button class="areasbtn" id="areas" aria-label="Alle Bereiche">${icon('grid', 21)}</button>
      <a class="avatar" href="#more" style="background:${esc(d.meM.color)}">${esc(d.meM.name.slice(0, 1).toUpperCase())}</a></span></div>
    <p class="muted small" style="margin:16px 0 0">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 class="hi">${hi}, <span class="accent">${esc(d.meM.name)}</span></h1>
    <div class="stats">
      <a class="card stat tint-violet" href="#shop"><div class="label">${icon('cart', 15)} Einkauf</div>
        <div class="val" data-count="${shopOpen}">${shopOpen}</div><div class="sub">${inCart ? `${inCart} schon im Wagen` : 'auf der Liste'}</div>
        <div class="bar"><i style="--w:${pct(inCart, inCart + shopOpen)}%"></i></div></a>
      <a class="card stat tint-coral" href="#todos"><div class="label">${icon('todo', 15)} To-Dos</div>
        <div class="val" data-count="${open.length}">${open.length}</div><div class="sub">${due.length ? `<span class="warn">${due.length} fällig</span>` : 'offen'} · ${doneWeek.length} erledigt</div>
        <div class="bar"><i style="--w:${pct(doneWeek.length, doneWeek.length + open.length)}%"></i></div></a>
    </div>
    <div class="dcols"><div class="dmain">
    <a class="card myplan homeplan" href="#plan"><div class="minis">${BUCKETS.map((b) => `<span class="mini tint-${b.tint}"><span class="bic">${icon(b.ic, 15)}</span><b class="num">${bucketItems(b.k).filter((i) => !i.done).length}</b></span>`).join('')}</div><span class="hp-l">Mein Planer ${icon('chev', 14)}</span></a>
    ${g ? `<a class="card homesave" href="#save">${ring(gs / g.target, 46, 6, 'var(--mint)', `<span>${esc(g.emoji || '🎯')}</span>`)}
      <span class="grow"><b>${esc(g.title)}</b><small>${euro(gs)} von ${euro(g.target)} gespart</small></span>${icon('chev', 16, 'chev')}</a>` : ''}
    </div><div class="dside">
    <div class="row spread" style="margin-top:18px"><h2 style="margin:0">Als Nächstes</h2>${next.length > 3 ? `<a class="muted small" href="#todos">+${next.length - 3} weitere</a>` : ''}</div>
    ${next.length ? `<div class="card list homenext">${next.slice(0, 3).map(todoRow).join('')}</div>` : `<p class="muted" style="margin:8px 4px">Diese Woche ist nichts fällig. 🎉</p>`}
    </div></div>`;
  $('#areas').onclick = openAreas;
  bindTodoRows(); animRings();
}

function openAreas() {
  const d = S.d;
  const tile = (href, ic, name, meta, tint) => `<a class="atile tint-${tint}" href="${href}"><span class="ico">${icon(ic, 20)}</span><b>${name}</b><small>${meta}</small></a>`;
  const dlg = document.createElement('dialog');
  dlg.className = 'areas';
  dlg.innerHTML = `<div class="row spread"><h2 style="margin:0">Bereiche</h2><button class="secondary" data-x aria-label="Schließen" style="padding:8px 10px">${icon('x', 18)}</button></div>
    <div class="agrid">
      ${tile('#shop', 'cart', 'Einkauf', `${d.shop.filter((i) => !i.checked).length} auf der Liste`, 'violet')}
      ${tile('#todos', 'todo', 'To-Dos', `${openTodos().length} offen`, 'coral')}
      ${tile('#plan', 'listcheck', 'Mein Planer', 'nur für dich', 'violet')}
      ${tile('#clean', 'clean', 'Putzen', cleanMeta(), 'mint')}
      ${tile('#save', 'piggy', 'Sparen', saveMeta(), 'mint')}
      ${tile('#pack', 'luggage', 'Packen', packMeta(), 'coral')}
      ${tile('#inv', 'box', 'Inventar', d.places.length ? `${d.places.length} Orte · ${d.items.length} Dinge` : 'Wo ist was?', 'sky')}
      ${tile('leben/', 'route', 'Lebens&shy;planung', lifeMeta(), 'violet')}
      ${tile('#more', 'settings', 'Einstel&shy;lungen', 'Farben, Passwort', 'sky')}
    </div>`;
  document.body.append(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]') || e.target.closest('a')) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

// ------------------------------------------------------------
// Einkauf
// ------------------------------------------------------------
function renderShop() {
  const d = S.d;
  const open = d.shop.filter((i) => !i.checked).sort(bySort);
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
    ${open.length ? '<div class="dgrid">' + groups.map(([c, l]) => `<section class="grp">
      <h3>${esc(c)}</h3>
      <div class="card list">${l.map((i) => `
        <div class="task shop" data-id="${i.id}">
          <div class="box"></div>
          <div class="grow"><div class="t">${esc(i.name)}${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div>${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</div>
          ${i.added_by && i.added_by !== d.me ? `<span class="dot" style="background:${esc(member(i.added_by)?.color)}" title="von ${esc(nameOf(i.added_by))}"></span>` : ''}
          <button class="x edit" aria-label="Bearbeiten">${icon('dots', 18)}</button>
        </div>`).join('')}
      </div></section>`).join('') + '</div>' : `<div class="empty">${icon('cart', 32)}<p>Die Liste ist leer.</p></div>`}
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
  app.querySelectorAll('.dgrid .card.list').forEach((c) => longPress(c, (ids) => saveSort('shop_items', S.d.shop, ids)));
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
  const overdue = !t.done && t.due_date && t.due_date < TODAY();
  return `
    <div class="task todo ${t.done ? 'done' : ''}" data-id="${t.id}">
      <div class="box">${t.done ? icon('check') : ''}</div>
      <div class="grow">
        <div class="t">${esc(t.title)}</div>
        ${(() => { const m = [todoRow.bk ? `<span class="bkt tint-${BK[t.bucket || 'soon'].tint}" title="${BK[t.bucket || 'soon'].name}">${icon(BK[t.bucket || 'soon'].ic, 13)}</span>` : '', t.due_date ? `<span class="${overdue ? 'warn' : ''}">${esc(fmtDue(t))}</span>` : '', t.private ? icon('lock', 13) : '', t.note ? icon('note', 13) : ''].filter(Boolean);
          return m.length ? `<div class="meta">${m.join('')}</div>` : ''; })()}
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
    ;
  const grp = ls('todoGroup') || 'weight', bk = S.todoBk;
  const base = openTodos().filter(match);
  const open = base.filter((t) => !bk || (t.bucket || 'soon') === bk).sort((a, b) => ((a.due_date || '9') + (a.due_time || '')).localeCompare((b.due_date || '9') + (b.due_time || '')) || a.created_at.localeCompare(b.created_at));
  const done = d.todos.filter((t) => t.done && match(t)).sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''));
  // Event-Listen (z. B. „Silvesterparty“) stehen ganz oben, bis alles erledigt ist
  const evNames = [...new Set(open.filter((t) => t.list_title).map((t) => t.list_title))];
  const events = evNames.map((n) => { const all = d.todos.filter((t) => t.list_title === n && match(t)), op = open.filter((t) => t.list_title === n).sort(bySort);
    return { n, op, done: all.filter((t) => t.done).length, total: all.length, due: op.map((t) => t.due_date).filter(Boolean).sort()[0] }; })
    .sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const rest = open.filter((t) => !t.list_title).sort(bySort);
  const byDate = [
    ['Überfällig', rest.filter((t) => t.due_date && t.due_date < today)],
    ['Heute', rest.filter((t) => t.due_date === today)],
    ['Morgen', rest.filter((t) => t.due_date === tomorrow)],
    ['Nächste 7 Tage', rest.filter((t) => t.due_date > tomorrow && t.due_date <= in7)],
    ['Später', rest.filter((t) => t.due_date > in7)],
    ['Ohne Datum', rest.filter((t) => !t.due_date)],
  ].filter(([, l]) => l.length);
  const byWeight = BUCKETS.map((b) => [b.name, rest.filter((t) => (t.bucket || 'soon') === b.k), b]).filter(([, l]) => l.length);
  const buckets = grp === 'date' ? byDate : byWeight;
  todoRow.bk = grp === 'date';
  const tiles = `<div class="btiles tb">${BUCKETS.map((b) => { const n = base.filter((t) => (t.bucket || 'soon') === b.k).length;
    return `<button class="btile tint-${b.tint} ${bk === b.k ? 'sel' : ''}" data-tb="${b.k}" aria-pressed="${bk === b.k}" aria-label="${b.name}: ${n}" title="${b.name}"><span class="bic">${icon(b.ic, 18)}</span><span class="bn num">${n}</span></button>`; }).join('')}</div>`;
  const seg = [['all', 'Alle'], ['me', esc(d.meM.name)], ['other', esc(d.other?.name || 'Partner')], ['both', 'Zusammen'], ['private', icon('lock', 16)]];

  app.innerHTML = `
    ${modeSwitch('shared')}
    <div class="row spread"><h1>To-Dos</h1><span class="row" style="gap:8px"><button class="x tool evbtn" id="evt" aria-label="Event-Liste anlegen" title="Event-Liste">${icon('party', 19)}</button><button class="secondary" id="new" style="padding:9px 14px">${icon('plus', 17)} Neu</button></span></div>
    <form id="quick" class="addbar"><input id="tq" placeholder="Schnell notieren …" autocomplete="off" enterkeyhint="done"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    <div class="seg" style="margin-top:12px">${seg.map(([k, l]) => `<button data-f="${k}" aria-pressed="${f === k}" ${k === 'private' ? 'aria-label="Privat" style="flex:.55"' : ''}>${l}</button>`).join('')}</div>
    ${events.map((e) => { const p = e.total ? Math.round((e.done / e.total) * 100) : 0;
      return `<section class="evsec"><div class="evhead"><span class="evic">${icon('party', 18)}</span><div class="grow"><b>${esc(e.n)}</b><small>${e.due ? `bis ${esc(fmtDue({ due_date: e.due }))} · ` : ''}${e.done} von ${e.total} erledigt</small></div>
        <button class="x" data-evadd="${esc(e.n)}" data-evdue="${e.due || ''}" aria-label="Mehr To-Dos für ${esc(e.n)}">${icon('plus', 18)}</button></div>
        <div class="bar"><i style="width:${p}%"></i></div><div class="card list">${e.op.map(todoRow).join('')}</div></section>`; }).join('')}
    ${tiles}
    ${f === 'private' ? `<p class="muted small" style="margin:14px 4px 0">${icon('lock', 13, 'inl')} Nur du siehst diese To-Dos.</p>` : ''}
    <div class="row spread grpbar"><span class="muted small">${bk ? `Nur ${BK[bk].name} · <button class="linkbtn" data-tb="${bk}">alle zeigen</button>` : `${open.length} offen`}</span>
      <div class="seg mini2">${[['weight', 'Gewicht'], ['date', 'Datum']].map(([k, l]) => `<button data-g="${k}" aria-pressed="${grp === k}">${l}</button>`).join('')}</div></div>
    ${buckets.length ? '<div class="dgrid">' + buckets.map(([h, l, b]) => `<section class="grp">${b ? `<h3 class="bh tint-${b.tint}">${icon(b.ic, 14, 'inl')} ${h}</h3>` : `<h3 class="${h === 'Überfällig' ? 'warn' : ''}">${h}</h3>`}<div class="card list">${l.map(todoRow).join('')}</div></section>`).join('') + '</div>'
      : `<div class="empty">${icon('check', 32)}<p>Nichts offen${f !== 'all' || bk ? ' in diesem Filter' : ''}.</p></div>`}
    ${done.length ? `<details><summary>${icon('chev', 16)} Erledigt · ${done.length}</summary><div class="card list">${done.slice(0, 30).map(todoRow).join('')}</div></details>` : ''}`;

  bindModeSwitch();
  $('#new').onclick = () => editTodo(null);
  $('#evt').onclick = () => eventList();
  app.querySelectorAll('.card.list').forEach((c) => { if (!c.closest('details')) longPress(c, (ids) => saveSort('todos', S.d.todos, ids)); });
  for (const b of app.querySelectorAll('[data-evadd]')) b.onclick = () => eventList(b.dataset.evadd, b.dataset.evdue);
  $('#quick').onsubmit = (e) => {
    e.preventDefault();
    const title = $('#tq').value.trim(); if (!title) return;
    const priv = f === 'private';
    const assignee = f === 'me' || priv ? d.me : f === 'other' ? d.other?.id : null;
    guard(async () => {
      const [row] = await api.insert('todos', [{ title, category: 'Sonstiges', assignee, private: priv, bucket: bk || 'soon' }]);
      S.d.todos.push(row); rerender(); $('#tq').focus();
      toast('Notiert', { label: 'Details', fn: () => editTodo(row) });
    });
  };
  for (const b of app.querySelectorAll('[data-f]')) b.onclick = () => { S.todoFilter = b.dataset.f; rerender(); };
  for (const b of app.querySelectorAll('[data-tb]')) b.onclick = () => { S.todoBk = S.todoBk === b.dataset.tb ? null : b.dataset.tb; rerender(); };
  for (const b of app.querySelectorAll('[data-g]')) b.onclick = () => { ls('todoGroup', b.dataset.g); rerender(); };
  bindTodoRows();
}

// Event-Liste: Name + Termin, dann viele To-Dos auf einmal (gern per Sprache)
const TODO_STOP = new Set(['einen', 'den', 'dem', 'denen', 'allen', 'seinen', 'meinen', 'deinen', 'unseren', 'euren', 'ihren', 'diesen', 'jenen', 'welchen', 'keinen', 'vielen', 'wenigen', 'anderen', 'beiden', 'eben', 'oben', 'unten', 'neben', 'zwischen', 'wegen', 'gegen', 'trocken', 'morgen', 'zusammen', 'draußen', 'drinnen', 'außen', 'innen', 'hinten', 'vorn', 'ganzen', 'kleinen', 'großen', 'neuen', 'alten', 'guten', 'leeren', 'vollen', 'frischen', 'warmen', 'kalten', 'roten', 'grünen', 'weißen', 'schwarzen', 'letzten', 'nächsten', 'ersten']);
const ADJ_END = /(ischen|igen|lichen|baren|losen|sten|eten)$/;
const FILLER = /^(und|dann|noch|mal|auch|bitte|außerdem|also|ähm|äh)\s+/i;
// Zerlegt diktierten Text in einzelne To-Dos: an Satzzeichen, Zeilen, „und dann“ usw.
// und – wenn nichts davon gesagt wurde – hinter Verben am Ende einer Phrase („Soundanlage abholen“).
const splitTodos = (txt) => {
  const out = [];
  for (const part of txt.split(/\n|[.;!?]+(?:\s|$)|,\s*|\s+(?:und dann|dann noch|danach|außerdem|und noch|als nächstes|nächstes)\s+/i)) {
    let cur = [];
    for (const w of part.trim().split(/\s+/).filter(Boolean)) {
      cur.push(w);
      const bare = w.replace(/[^a-zäöüß-]/gi, '');
      const isVerb = /^[a-zäöüß][a-zäöüß-]{2,}(en|ern|eln)$/.test(bare) && !TODO_STOP.has(bare.toLowerCase()) && (!ADJ_END.test(bare) || /(w|m|f|z|t)ischen$/.test(bare));
      if (isVerb && cur.slice(0, -1).some((x) => /^[A-ZÄÖÜ0-9]/.test(x))) { out.push(cur.join(' ')); cur = []; }
    }
    if (cur.length) out.push(cur.join(' '));
  }
  return out.map((x) => { let y = x.trim(); while (FILLER.test(y)) y = y.replace(FILLER, ''); return y.replace(/^./, (c) => c.toUpperCase()); }).filter((x) => x.length > 1);
};
function eventList(name = '', due = '') {
  const d = S.d, f0 = S.todoFilter;
  const tomorrow = isoDay(addDays(new Date(), 1));
  dialog(`
    <h2>${name ? esc(name) : 'Event-Liste'}</h2>
    ${name ? `<input type="hidden" name="title" value="${esc(name)}">` : `<label>Wofür?</label><input name="title" required placeholder="z. B. Silvesterparty">`}
    <label>Bis wann?</label>
    <div class="row" style="gap:8px"><div class="chips" style="margin:0">${[[TODAY(), 'Heute'], [tomorrow, 'Morgen']].map(([v, l]) => `<button type="button" class="chip" data-d="${v}" aria-pressed="${(due || TODAY()) === v}">${l}</button>`).join('')}</div>
      <input type="date" name="due" value="${due || TODAY()}" style="flex:1"></div>
    <label>Was ist zu tun?</label>
    <textarea name="txt" rows="6" class="evtxt" placeholder="Einfach drauflos sprechen oder tippen: Getränke kaufen, Wohnung putzen, Playlist machen …"></textarea>
    ${SR ? `<div class="row" style="gap:10px;margin-top:10px"><button type="button" class="secondary evmic" id="evmic">${icon('mic', 18)} Sprechen</button></div>`
      : `<p class="dictate-hint">${icon('mic', 16)} <span>Ins Feld tippen, auf der Tastatur das <b>Mikrofon</b> antippen und lossprechen. Am sichersten: nach jedem To-do <b>„Punkt“</b> sagen.</span></p>`}
    <ol class="evprev" id="evprev"></ol>
    ${name ? '' : `<label>Für wen?</label><div class="seg">${[['', 'Zusammen'], [d.me, d.meM.name], [d.other?.id, d.other?.name]].filter(([k]) => k !== undefined).map(([k, n]) => `<button type="button" data-ew="${k}" aria-pressed="${(f0 === 'me' ? d.me : f0 === 'other' ? d.other?.id : '') === k}">${esc(n)}</button>`).join('')}</div>`}
    <input type="hidden" name="who" value="${f0 === 'me' ? d.me : f0 === 'other' ? d.other?.id || '' : ''}">
    <div class="row" style="margin-top:18px"><span class="grow"></span><button value="ok" id="evok">Anlegen</button></div>`,
  async (f) => {
    const items = splitTodos(f.txt.value); if (!items.length) throw new Error('Bitte mindestens ein To-Do eintragen');
    const title = f.title.value.trim(), assignee = name ? (d.todos.find((t) => t.list_title === name)?.assignee ?? null) : f.who.value || null;
    const priv = name ? !!d.todos.find((t) => t.list_title === name && t.private) : f0 === 'private';
    await api.insert('todos', items.map((t) => ({ title: t, list_title: title, due_date: f.due.value || null, bucket: 'urgent', category: 'Sonstiges', assignee: priv ? d.me : assignee, private: priv })));
    setTimeout(() => toast(`${items.length} To-Dos für ${title}`), 300);
  }, null,
  (f) => {
    const ta = f.txt, ok = $('#evok', f);
    const prev = $('#evprev', f);
    const upd = () => {
      const it = splitTodos(ta.value), n = it.length;
      ok.textContent = n ? `${n} To-Do${n === 1 ? '' : 's'} anlegen` : 'Anlegen';
      prev.innerHTML = n ? `<li class="evp-h">So wird aufgeteilt. Falsch getrennt? Setz im Text ein Komma oder einen Punkt.</li>${it.map((x) => `<li>${esc(x)}</li>`).join('')}` : '';
      ta.style.height = 'auto'; ta.style.height = Math.max(120, Math.min(260, ta.scrollHeight)) + 'px';
    };
    ta.oninput = upd;
    for (const b of f.querySelectorAll('[data-d]')) b.onclick = () => { f.due.value = b.dataset.d; f.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    f.due.oninput = () => f.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.d === f.due.value));
    for (const b of f.querySelectorAll('[data-ew]')) b.onclick = () => { f.who.value = b.dataset.ew; f.querySelectorAll('[data-ew]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    const mic = $('#evmic', f);
    if (mic) {
      let rec = null, base = '';
      mic.onclick = () => {
        const reset = () => { rec = null; mic.classList.remove('rec'); mic.innerHTML = `${icon('mic', 18)} Sprechen`; };
        if (rec) { try { rec.abort(); } catch {} return reset(); }
        rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = true;
        let got = false; setTimeout(() => { if (rec && !got) { try { rec.abort(); } catch {} reset(); toast('Keine Sprache erkannt. Nutze das Mikrofon der Tastatur.'); } }, 8000);
        base = ta.value.trim() ? ta.value.trim() + '\n' : '';
        rec.onresult = (e) => { got = true; ta.value = base + [...e.results].map((r) => r[0].transcript.trim()).join('\n'); upd(); };
        rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Mikrofon nicht erlaubt – nutze das Mikrofon der Tastatur' : 'Spracherkennung: ' + e.error);
        rec.onend = reset;
        rec.start(); mic.classList.add('rec'); mic.innerHTML = `${icon('mic', 18)} Stopp`;
      };
      f.closest('dialog').addEventListener('close', () => rec?.stop());
    }
    setTimeout(() => (name ? ta : f.title).focus(), 50);
  });
}

function editTodo(t) {
  const d = S.d, isNew = !t;
  t = t || { title: '', bucket: S.todoBk || 'soon', category: 'Sonstiges', private: S.todoFilter === 'private', assignee: ['me', 'private'].includes(S.todoFilter) ? d.me : S.todoFilter === 'other' ? d.other?.id : null };
  const mayPrivate = isNew || t.created_by === d.me;
  const who = [[d.me, d.meM.name], [d.other?.id, d.other?.name], ['', 'Zusammen']].filter(([id]) => id !== undefined);
  dialog(`
    <h2>${isNew ? 'Neues To-Do' : 'To-Do'}</h2>
    <label>Was?</label><input name="title" value="${esc(t.title)}" required placeholder="z. B. Hautarzt anrufen">
    ${mayPrivate ? `<label class="check" style="margin-top:14px"><input type="checkbox" name="priv" ${t.private ? 'checked' : ''}> ${icon('lock', 16)} Privat – nur ich sehe das</label>` : ''}
    <div id="whobox" ${t.private ? 'hidden' : ''}><label>Wer?</label><div class="seg">${who.map(([id, n]) => `<button type="button" data-who="${id}" aria-pressed="${(t.assignee || '') === id}">${esc(n)}</button>`).join('')}</div>
    </div><input type="hidden" name="assignee" value="${t.assignee || ''}">
    <label>Wie dringend?</label>
    <div class="bpick">${BUCKETS.map((b) => `<button type="button" class="tint-${b.tint}" data-bk="${b.k}" aria-pressed="${(t.bucket || 'soon') === b.k}">
      <span class="bic">${icon(b.ic, 17)}</span><span><b>${b.name}</b></span></button>`).join('')}</div>
    <input type="hidden" name="bucket" value="${t.bucket || 'soon'}">
    <input type="hidden" name="category" value="${esc(t.category || 'Sonstiges')}">
    <div class="row"><div class="grow"><label>Datum</label><input type="date" name="due_date" value="${t.due_date || ''}"></div>
      <div style="width:40%"><label>Uhrzeit</label><input type="time" name="due_time" value="${t.due_time?.slice(0, 5) || ''}"></div></div>
    <div class="chips" id="dq"><button type="button" class="chip" data-d="0">Heute</button><button type="button" class="chip" data-d="1">Morgen</button><button type="button" class="chip" data-d="7">In 1 Woche</button><button type="button" class="chip" data-d="">Kein Datum</button></div>
    <label>Notiz</label><textarea name="note" rows="3" placeholder="Adresse, Telefonnummer, Details …">${esc(t.note || '')}</textarea>
    ${!isNew && t.due_date ? `<a class="btn secondary block" style="margin-top:14px" target="_blank" rel="noopener" href="${esc(calendarLink(t))}">${icon('cal', 17)} In Google Kalender eintragen</a>` : ''}
    <div class="row" style="margin-top:18px">${isNew ? '' : '<button type="button" class="danger" data-del>Löschen</button>'}<span class="grow"></span><button value="ok">${isNew ? 'Hinzufügen' : 'Speichern'}</button></div>`,
  async (f) => {
    const priv = !!f.priv?.checked;
    const row = { title: f.title.value.trim(), bucket: f.bucket.value, assignee: priv ? d.me : f.assignee.value || null, category: f.category.value, ...(f.priv && { private: priv }),
      due_date: f.due_date.value || null, due_time: f.due_date.value && f.due_time.value ? f.due_time.value : null, note: f.note.value.trim() || null };
    if (isNew) await api.insert('todos', [row]); else await api.update('todos', t.id, row);
  },
  isNew ? null : async () => { await api.remove('todos', t.id); },
  (f) => {
    if (f.priv) f.priv.onchange = () => { $('#whobox', f).hidden = f.priv.checked; };
    for (const b of f.querySelectorAll('[data-who]')) b.onclick = () => { f.assignee.value = b.dataset.who; f.querySelectorAll('[data-who]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    for (const b of f.querySelectorAll('[data-bk]')) b.onclick = () => { f.bucket.value = b.dataset.bk; f.querySelectorAll('[data-bk]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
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
      <label>Deine Farbe</label>
      <div class="colors" id="mycolors">${SWATCHES.map((c) => `<button type="button" data-c="${c}" aria-pressed="${d.meM.color === c}" style="background:${c}"></button>`).join('')}</div>
      <button class="secondary block" id="saveme" style="margin-top:14px">Speichern</button>
    </div>
    <h2>Farbschema</h2>
    <p class="muted small" style="margin:-4px 4px 10px">Gilt für dich auf allen Geräten. Hell und dunkel richten sich nach dem iPhone.</p>
    <h3 style="margin-top:4px">Weiß & Schwarz mit Farbakzenten</h3>
    <div class="themes">${THEMES.map(([k, n, cs]) => `<button type="button" class="theme ${(d.meM.theme || 'standard') === k ? 'sel' : ''}" data-theme="${k}">
      <span class="tsw">${cs.map((c) => `<i style="background:${c}"></i>`).join('')}</span><b>${n}</b></button>`).join('')}</div>
    <h3>Farbwelten · ganz in Farbe</h3>
    <div class="themes">${WORLDS.map(([k, n, [bg, card, acc]]) => `<button type="button" class="theme world ${(d.meM.theme || 'standard') === k ? 'sel' : ''}" data-theme="${k}" style="background:${bg};color:#222">
      <span class="wprev" style="background:${card}"><i style="background:${acc}"></i><em style="background:${acc}55"></em></span><b>${n}</b></button>`).join('')}</div>
    <h2>Benachrichtigungen</h2>
    <p class="muted small" style="margin:-4px 4px 10px">Sonntags um 18 Uhr: Wann putzt du diese Woche? An geplanten Tagen um 9 Uhr eine Erinnerung.</p>
    <div id="pushbox"></div>
    <h2>Passwort ändern</h2>
    <form id="pwform">
      <label style="margin-top:0" for="pwuser">Konto</label>
      <input id="pwuser" type="email" name="username" autocomplete="username" value="" readonly>
      <label for="pwnew">Neues Passwort</label>
      <input id="pwnew" type="password" name="pw" autocomplete="new-password" minlength="10" required placeholder="mind. 10 Zeichen">
      <label for="pwnew2">Passwort wiederholen</label>
      <input id="pwnew2" type="password" name="pw2" autocomplete="new-password" minlength="10" required>
      <button class="secondary block" style="margin-top:12px">Passwort speichern</button>
    </form>
    <p class="muted small">Gilt für ganz Schlieplich, auch für Putzen und Lebensplanung. 1Password bietet beim Speichern an, ein neues Passwort zu erzeugen und zu sichern.</p>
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
  let myColor = d.meM.color;
  app.querySelectorAll('#mycolors [data-c]').forEach((b) => (b.onclick = () => { myColor = b.dataset.c; app.querySelectorAll('#mycolors [data-c]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
  $('#saveme').onclick = () => guard(async () => { await api.updateMe({ name: $('#myname').value.trim() || d.meM.name, color: myColor }); await refresh(); rerender(); toast('Gespeichert'); });
  app.querySelectorAll('.theme').forEach((b) => (b.onclick = () => guard(async () => {
    applyTheme(b.dataset.theme); d.meM.theme = b.dataset.theme;
    app.querySelectorAll('.theme').forEach((x) => x.classList.toggle('sel', x === b));
    await api.updateMe({ theme: b.dataset.theme });
  })));
  pushBlock().then((h) => { const b = $('#pushbox'); if (!b) return; b.innerHTML = h; $('#push')?.addEventListener('click', togglePush);
    $('#ptest')?.addEventListener('click', () => guard(async () => { await api.testPush(); toast('Test gesendet – kommt gleich an'); })); });
  api.email().then((e) => { const u = $('#pwform [name=username]'); if (u) u.value = e; });
  $('#pwform').onsubmit = (e) => {
    e.preventDefault();
    if (e.target.pw.value !== e.target.pw2.value) { toast('Die beiden Passwörter sind nicht gleich.'); return; }
    guard(async () => { await api.setPassword(e.target.pw.value); e.target.pw.value = e.target.pw2.value = ''; toast('Passwort geändert'); });
  };
  $('#logout').onclick = async () => { await api.signOut(); location.reload(); };
}

// ------------------------------------------------------------
// Mein Planer – privat pro Person. Fächer nach Gewicht statt Tage:
// Drängt · Demnächst · Leicht · Irgendwann (+ Checklisten)
// ------------------------------------------------------------
const BUCKETS = [
  { k: 'urgent', name: 'Drängt', ic: 'flame', tint: 'coral', sub: 'Brennt oder schiebst du schon ewig vor dir her' },
  { k: 'soon', name: 'Demnächst', ic: 'arrow', tint: 'violet', sub: 'Nicht akut, aber bald mal angehen' },
  { k: 'easy', name: 'Leicht', ic: 'sofa', tint: 'mint', sub: 'Wenig Grips – geht auch abends beim Film' },
  { k: 'someday', name: 'Irgendwann', ic: 'cloud', tint: 'sky', sub: 'Nicht wichtig, nur nicht vergessen' },
];
const BK = Object.fromEntries(BUCKETS.map((b) => [b.k, b]));
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} };
const daysListed = (it) => Math.max(0, Math.floor((Date.now() - new Date(it.created_at)) / DAY));
const byOrder = (a, b) => a.sort - b.sort || a.created_at.localeCompare(b.created_at);
const bucketItems = (k) => S.d.pitems.filter((it) => !it.list_id && it.bucket === k);
const nextSort = (list) => (list.length ? Math.max(...list.map((x) => x.sort)) + 1 : 0);

const modeSwitch = (cur) => `<div class="seg modeswitch"><button data-mode="plan" aria-pressed="${cur === 'plan'}">${icon('user', 15)} Mein Planer</button><button data-mode="shared" aria-pressed="${cur === 'shared'}">${icon('users', 15)} Gemeinsam</button></div>`;
const bindModeSwitch = () => app.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { ls('todoMode', b.dataset.mode); location.hash = b.dataset.mode === 'plan' ? '#plan' : '#todos'; }));

function renderPlanner(sub, arg) {
  if (sub === 'lists') return renderLists(arg);
  const saved = ls('pbucket');
  const k = sub === 'b' && (BK[arg] || arg === 'all') ? arg : saved && (BK[saved] || saved === 'all') ? saved : 'urgent';
  return k === 'all' ? renderAllBuckets() : renderBucket(k);
}

function bucketTiles(cur) {
  return `<div class="btiles">${BUCKETS.map((b) => {
    const n = bucketItems(b.k).filter((i) => !i.done).length;
    return `<a class="btile tint-${b.tint} ${cur === b.k ? 'sel' : ''}" href="#plan/b/${b.k}"><span class="bic">${icon(b.ic, 18)}</span>
      <span class="grow"><b>${b.name}</b></span><span class="bn num" data-count="${n}">${n}</span></a>`; }).join('')}
    <a class="btile alltile ${cur === 'all' ? 'sel' : ''}" href="#plan/b/all"><span class="bic">${icon('layers', 18)}</span><span class="grow"><b>Alle</b></span><span class="bn num">${S.d.pitems.filter((i) => !i.list_id && !i.done).length}</span></a>
    <a class="btile listtile ${cur === 'lists' ? 'sel' : ''}" href="#plan/lists"><span class="bic">${icon('todo', 18)}</span><span class="grow"><b>Listen</b></span><span class="bn num">${S.d.plists.length}</span></a></div>`;
}

function pRow(it, drag) {
  const b = BK[it.bucket], dl = daysListed(it);
  const old = !it.done && it.bucket === 'urgent' && dl >= 30;
  return `<div class="task prow ${it.done ? 'done' : ''}" data-id="${it.id}" style="--pc:var(--${it.list_id ? 'violet' : b.tint})">
    <div class="box sq">${it.done ? icon('check') : ''}</div>
    <div class="grow"><div class="t">${esc(it.title)}</div>
      <div class="meta">${it.done ? '' : `<span class="${old ? 'warn' : ''}">${dl === 0 ? 'heute notiert' : `seit ${pl(dl, 'Tag', 'Tagen')}`}</span>`}${it.note ? `<span>·</span>${icon('note', 12)}` : ''}</div></div>
    ${drag ? `<span class="handle" aria-label="Verschieben">${icon('grip', 18)}</span>` : ''}</div>`;
}
function bindPRows() {
  for (const row of app.querySelectorAll('.prow')) {
    row.onclick = (e) => {
      if (e.target.closest('.handle')) return;
      const it = S.d.pitems.find((x) => x.id === row.dataset.id); if (!it) return;
      if (e.target.closest('.box')) return togglePItem(it, row);
      editPItem(it);
    };
  }
}
async function togglePItem(it, row) {
  const done = !it.done;
  if (row && done && !REDUCED) { row.classList.add('checking', 'leaving'); row.querySelector('.box').innerHTML = icon('check'); await sleep(480); }
  const patch = { done, done_at: done ? new Date().toISOString() : null };
  Object.assign(it, patch); rerender();
  await guard(() => api.update('planner_items', it.id, patch));
  if (done) toast(it.bucket === 'urgent' ? 'Geschafft! Eins weniger, das drückt 💪' : 'Erledigt', { label: 'Rückgängig', fn: () => togglePItem(it) });
}
// Ziehen zum Sortieren (Griff rechts)
// Lange drücken: Kachel löst sich und lässt sich nach oben/unten schieben (Touch und Maus)
const bySort = (a, b) => (a.sort ?? 1e12) - (b.sort ?? 1e12);
function longPress(container, onDrop) {
  if (!container) return;
  const rowsOf = () => [...container.querySelectorAll(':scope > .task')];
  for (const row of rowsOf()) {
    row.classList.add('lp');
    let timer = null, sx = 0, sy = 0, active = false, st = null, scr = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    const lift = (y) => {
      timer = null; const rs = rowsOf(); if (rs.length < 2) return;
      active = true; const from = rs.indexOf(row);
      st = { rs, from, to: from, rects: rs.map((r) => r.getBoundingClientRect()), y0: y, y };
      row.classList.add('lifted'); container.classList.add('sorting'); navigator.vibrate?.(12);
      scr = setInterval(() => { // am Rand automatisch weiterscrollen
        const sc = app.scrollHeight > app.clientHeight ? app : document.scrollingElement, H = innerHeight, edge = 90;
        const v = st.y < edge ? -8 : st.y > H - edge - 70 ? 8 : 0;
        if (v) { sc.scrollTop += v; st.y0 -= v; move(st.y); }
      }, 16);
    };
    const move = (y) => {
      st.y = y; const { rs, from, rects } = st, h = rects[from].height, dy = y - st.y0, mid = rects[from].top + h / 2 + dy;
      row.style.transform = `translateY(${dy}px) scale(1.02)`;
      st.to = rects.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length;
      rs.forEach((r, i) => { if (i === from) return; const s_ = from < st.to && i > from && i <= st.to ? -h : from > st.to && i < from && i >= st.to ? h : 0; r.style.transform = s_ ? `translateY(${s_}px)` : ''; });
    };
    const end = () => {
      cancel(); clearInterval(scr); if (!active) return; active = false;
      const { rs, from, to } = st; rs.forEach((r) => (r.style.transform = ''));
      row.classList.remove('lifted'); container.classList.remove('sorting');
      row.dataset.noclick = '1'; setTimeout(() => delete row.dataset.noclick, 400);
      if (to !== from) { const ids = rs.map((r) => r.dataset.id); const [m] = ids.splice(from, 1); ids.splice(to, 0, m); onDrop(ids); }
    };
    row.addEventListener('touchstart', (e) => { if (e.touches.length > 1) return cancel(); sx = e.touches[0].clientX; sy = e.touches[0].clientY; timer = setTimeout(() => lift(sy), 380); }, { passive: true });
    row.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (active) { e.preventDefault(); move(t.clientY); } else if (timer && Math.hypot(t.clientX - sx, t.clientY - sy) > 8) cancel(); }, { passive: false });
    row.addEventListener('touchend', end); row.addEventListener('touchcancel', end);
    row.addEventListener('contextmenu', (e) => e.preventDefault());
    row.addEventListener('mousedown', (e) => {
      if (e.button || e.target.closest('input,textarea,select')) return; sx = e.clientX; sy = e.clientY; timer = setTimeout(() => lift(sy), 380);
      const mm = (ev) => { if (active) move(ev.clientY); else if (timer && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) cancel(); };
      const mu = () => { end(); removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); };
      addEventListener('mousemove', mm); addEventListener('mouseup', mu);
    });
    row.addEventListener('click', (e) => { if (row.dataset.noclick) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
}
// Neue Reihenfolge speichern: vorhandene Sortwerte werden neu verteilt (bleibt stabil gegenüber anderen Gruppen)
async function saveSort(table, list, ids) {
  const items = ids.map((id) => list.find((x) => String(x.id) === id)).filter(Boolean);
  let vals = items.map((i) => i.sort).filter((v) => v != null).sort((a, b) => a - b);
  if (vals.length !== items.length || new Set(vals).size !== vals.length) vals = items.map((_, i) => i);
  const ch = []; items.forEach((it, i) => { if (it.sort !== vals[i]) { it.sort = vals[i]; ch.push(it); } });
  rerender();
  await guard(() => Promise.all(ch.map((it) => api.update(table, it.id, { sort: it.sort }))));
}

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

// Eingabefeld (Tippen oder Sprechen, eine Zeile = eine Aufgabe)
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
    guard(async () => { const rows = await api.insert('planner_items', makeRows(titles)); S.d.pitems.push(...rows); S.focusAdd = true; rerender(); });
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

// ---------- Ein Fach ----------
function renderBucket(k) {
  ls('pbucket', k);
  const b = BK[k], items = bucketItems(k);
  const open = items.filter((i) => !i.done).sort(byOrder), done = items.filter((i) => i.done).sort((x, y) => (y.done_at || '').localeCompare(x.done_at || ''));
  const drag = !!S.preorder;
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}
    ${bucketTiles(k)}
    <div class="bhead tint-${b.tint}"><div class="grow"><h2 style="margin:0">${b.name}</h2><div class="muted small">${b.sub}</div></div>
      ${k === 'easy' && open.length > 1 ? `<button class="secondary" id="pick" style="padding:9px 13px;font-size:14px">${icon('sparkles', 15)} Such mir eins aus</button>` : ''}
      <button class="x tool ${drag ? 'on' : ''}" id="preorder" aria-label="Reihenfolge ändern">${icon('grip', 20)}</button></div>
    ${open.length ? `<div class="card list" id="plist">${open.map((it) => pRow(it, drag)).join('')}</div>`
      : `<div class="empty" style="padding:26px 0 6px">${icon(b.ic, 28)}<p>${k === 'urgent' ? 'Nichts drängt gerade. 🌿' : 'Hier ist noch nichts.'}</p></div>`}
    ${addBox(k === 'easy' ? 'Etwas Leichtes …' : k === 'urgent' ? 'Was drängt? …' : k === 'someday' ? 'Irgendwann mal …' : 'Was steht demnächst an? …')}
    ${done.length ? `<details><summary>${icon('chev', 16)} Erledigt · ${done.length}</summary><div class="card list">${done.slice(0, 30).map((it) => pRow(it)).join('')}</div></details>` : ''}`;
  bindModeSwitch(); bindPRows();
  $('#preorder').onclick = () => { S.preorder = !S.preorder; rerender(); };
  if (drag && $('#plist')) dragSort($('#plist'), saveOrder); else longPress($('#plist'), saveOrder);
  if ($('#pick')) $('#pick').onclick = () => {
    const rows = [...app.querySelectorAll('#plist .prow')];
    rows.forEach((r) => r.classList.remove('picked'));
    const r = rows[Math.floor(Math.random() * rows.length)];
    r.classList.add('picked'); r.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
  };
  bindAddBox((titles) => titles.map((title, i) => ({ title, bucket: k, sort: nextSort(items) + i })));
}

// ---------- Alle auf einmal ----------
function renderAllBuckets() {
  ls('pbucket', 'all');
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}
    ${bucketTiles('all')}
    <div class="bhead"><div class="grow"><h2 style="margin:0">Alle To-Dos</h2><div class="muted small">Nach Gewicht sortiert · zum Verschieben antippen</div></div></div>
    ${BUCKETS.map((b) => {
      const open = bucketItems(b.k).filter((i) => !i.done).sort(byOrder);
      return `<h3 class="tint-${b.tint}" style="color:var(--tc)">${icon(b.ic, 14)} ${b.name} <span class="count">${open.length}</span></h3>
        ${open.length ? `<div class="card list">${open.map((it) => pRow(it)).join('')}</div>` : `<p class="muted small" style="margin:0 4px 8px">Nichts drin.</p>`}`;
    }).join('')}`;
  bindModeSwitch(); bindPRows();
}

// ---------- Checklisten ----------
function renderLists(id) {
  const d = S.d, lists = [...d.plists].sort((a, b) => a.sort - b.sort);
  const cur = lists.find((l) => l.id === (id || S.plist)) || lists[0];
  if (cur) S.plist = cur.id;
  const items = cur ? d.pitems.filter((it) => it.list_id === cur.id) : [];
  const open = items.filter((i) => !i.done).sort(byOrder), done = items.filter((i) => i.done);
  const drag = !!S.preorder;
  app.innerHTML = `
    <div class="glow"></div>
    ${modeSwitch('plan')}
    ${bucketTiles('lists')}
    <div class="chips scroll" style="margin-top:14px">${lists.map((l) => `<button class="chip" data-list="${l.id}" aria-pressed="${l.id === cur?.id}">${esc(l.name)} <span class="muted">${d.pitems.filter((it) => it.list_id === l.id && !it.done).length}</span></button>`).join('')}
      <button class="chip" id="newlist">${icon('plus', 14)} Neue Liste</button></div>
    ${cur ? `
      <div class="bhead"><div class="grow"><h2 style="margin:0">${esc(cur.name)}</h2><div class="muted small">${done.length} von ${items.length} erledigt</div></div>
        <button class="x tool ${drag ? 'on' : ''}" id="preorder" aria-label="Sortieren">${icon('grip', 20)}</button><button class="x tool" id="editlist" aria-label="Liste bearbeiten">${icon('pencil', 19)}</button></div>
      <div class="bar tint-mint" style="margin:10px 0 12px"><i style="--w:${items.length ? Math.round((done.length / items.length) * 100) : 0}%"></i></div>
      ${items.length ? `<div class="card list" id="plist">${open.map((it) => pRow(it, drag)).join('')}${done.map((it) => pRow(it)).join('')}</div>` : ''}
      ${addBox('Punkt hinzufügen …')}`
      : `<div class="empty">${icon('todo', 28)}<p>Noch keine Checkliste – z. B. „Projekt Da Vinci“ oder eine Packliste.</p></div>`}`;
  bindModeSwitch(); bindPRows();
  app.querySelectorAll('[data-list]').forEach((b) => (b.onclick = () => { location.hash = '#plan/lists/' + b.dataset.list; }));
  $('#newlist').onclick = () => editList(null);
  if (!cur) return;
  $('#editlist').onclick = () => editList(cur);
  $('#preorder').onclick = () => { S.preorder = !S.preorder; rerender(); };
  if (drag && $('#plist')) dragSort($('#plist'), saveOrder); else longPress($('#plist'), saveOrder);
  bindAddBox((titles) => titles.map((title, i) => ({ title, list_id: cur.id, sort: nextSort(items) + i })));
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
  const d = S.d;
  dialog(`
    <h2>Bearbeiten</h2>
    <textarea name="title" rows="2" required>${esc(it.title)}</textarea>
    <label>Wohin gehört das?</label>
    <div class="bpick">${BUCKETS.map((b) => `<button type="button" class="tint-${b.tint}" data-bk="${b.k}" aria-pressed="${!it.list_id && it.bucket === b.k}">
      <span class="bic">${icon(b.ic, 17)}</span><span><b>${b.name}</b><small>${b.sub}</small></span></button>`).join('')}</div>
    <input type="hidden" name="bucket" value="${it.list_id ? '' : it.bucket}">
    ${d.plists.length ? `<label>… oder in eine Checkliste</label><select name="list"><option value="">— keine —</option>${d.plists.map((l) => `<option value="${l.id}" ${l.id === it.list_id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` : ''}
    <label>Notiz</label><textarea name="note" rows="3" placeholder="Details, Telefonnummer, nächster Schritt …">${esc(it.note || '')}</textarea>
    <p class="muted small" style="margin:10px 2px 0">Notiert ${daysListed(it) === 0 ? 'heute' : `vor ${pl(daysListed(it), 'Tag', 'Tagen')}`}</p>
    <div class="row" style="margin-top:14px"><button type="button" class="danger" data-del>Löschen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const list = f.list ? f.list.value || null : null;
    const patch = { title: f.title.value.trim(), note: f.note.value.trim() || null, list_id: list, bucket: f.bucket.value || it.bucket };
    await api.update('planner_items', it.id, patch);
  },
  async () => { await api.remove('planner_items', it.id); },
  (f) => {
    f.querySelectorAll('[data-bk]').forEach((b) => (b.onclick = () => {
      f.bucket.value = b.dataset.bk; if (f.list) f.list.value = '';
      f.querySelectorAll('[data-bk]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
    if (f.list) f.list.onchange = () => { if (f.list.value) f.querySelectorAll('[data-bk]').forEach((x) => x.setAttribute('aria-pressed', false)); };
  });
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
  app.querySelectorAll('.card.list').forEach((c) => { if (c.querySelector('.ctask')) longPress(c, (ids) => saveSort('tasks', S.d.tasks, ids)); });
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
// iOS liefert in Web-Apps keine Ergebnisse (Mikrofon-Abfrage kommt, aber kein Text, Stopp hängt).
// Dort deshalb das Diktier-Mikrofon der Tastatur nutzen.
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SR = IS_IOS ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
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
// ------------------------------------------------------------
// Sparen: Ziele mit Fortschrittsring, Spar-Einträge (Betrag, Datum, Foto)
// ------------------------------------------------------------
const euro = (n) => (+n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: (+n || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const parseEuro = (s) => { const v = parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(v) ? Math.round(v * 100) / 100 : NaN; };
const goalSum = (g) => S.d.saveEntries.filter((e) => e.goal_id === g.id).reduce((s, e) => s + +e.amount, 0);
const dayLabel = (d) => { const t = TODAY(), y = isoDay(addDays(new Date(), -1)); return d === t ? 'heute' : d === y ? 'gestern' : new Date(d + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); };
function ring(pct, size, stroke, color, inner = '', cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<div class="ring ${cls}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface)" stroke-width="${stroke}"/>
    <circle class="rg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="ring-in">${inner}</div></div>`;
}
function animRings() { requestAnimationFrame(() => requestAnimationFrame(() => app.querySelectorAll('.rg[data-off]').forEach((c) => { c.style.strokeDashoffset = c.dataset.off; }))); }
const GOAL_COLORS = ['var(--violet)', 'var(--coral)', 'var(--mint)', 'var(--sky)', 'var(--amber, #f5a524)'];
function saveMeta() {
  const g = S.d.saveGoals.filter((x) => !x.archived);
  if (!g.length) return 'Ziel setzen und kleine Ersparnisse sammeln';
  const x = g.find((y) => y.id === ls('saveGoal')) || g[0];
  return `${x.emoji || '🎯'} ${x.title}: ${euro(goalSum(x))} von ${euro(x.target)}`;
}

function renderSave() {
  const d = S.d, goals = d.saveGoals.filter((g) => !g.archived);
  if (!goals.length) {
    app.innerHTML = `<h1>Sparen</h1>
      <div class="empty" style="padding-top:30px">${ring(0.12, 160, 14, 'var(--violet)', '<span style="font-size:46px">🎯</span>')}
      <p style="max-width:300px;margin:18px auto 0">Setzt euch ein Ziel, z. B. einen neuen Staubsauger. Jedes Mal, wenn ihr euch etwas teilt statt doppelt zu kaufen, tragt ihr den gesparten Betrag ein, und der Kreis füllt sich.</p>
      <button id="newgoal" style="margin-top:18px">${icon('plus', 17)} Erstes Ziel anlegen</button></div>`;
    $('#newgoal').onclick = () => editGoal(null);
    animRings(); return;
  }
  let cur = goals.find((g) => g.id === ls('saveGoal')) || goals[0];
  const ci = goals.indexOf(cur), col = GOAL_COLORS[ci % GOAL_COLORS.length];
  const sum = goalSum(cur), pct = sum / cur.target, done = sum >= cur.target;
  const ents = d.saveEntries.filter((e) => e.goal_id === cur.id).sort((a, b) => b.day.localeCompare(a.day) || (b.created_at || '').localeCompare(a.created_at || ''));
  const last = ents[0];
  app.innerHTML = `
    <div class="row spread"><h1>Sparen</h1><button class="secondary" id="newgoal" style="padding:9px 14px">${icon('plus', 17)} Ziel</button></div>
    <div class="hero-ring" style="--gc:${col}">
      ${ring(pct, 236, 20, col, `<span class="hr-em">${esc(cur.emoji || '🎯')}</span><b class="hr-sum">${euro(sum)}</b><small>von ${euro(cur.target)}</small>`, done ? 'done' : '')}
      <button class="hr-title" id="editgoal">${esc(cur.title)} ${icon('edit', 14)}</button>
      <div class="muted small">${done ? '🎉 Geschafft!' : `${Math.round(pct * 100)} % · noch ${euro(cur.target - sum)}`}</div>
    </div>
    ${goals.length > 1 ? `<div class="goalrow">${goals.map((g, i) => { const s_ = goalSum(g);
      return `<button class="gchip ${g.id === cur.id ? 'sel' : ''}" data-g="${g.id}">${ring(s_ / g.target, 54, 6, GOAL_COLORS[i % GOAL_COLORS.length], `<span>${esc(g.emoji || '🎯')}</span>`)}<small>${esc(g.title)}</small></button>`; }).join('')}</div>` : ''}
    <button class="block savebtn" id="saved">${icon('piggy', 19)} Gespart!</button>
    ${ents.length ? `<details class="savelog"><summary><span class="grow">${ents.length} ${ents.length === 1 ? 'Eintrag' : 'Einträge'} · zuletzt <b>+${euro(last.amount)}</b> ${dayLabel(last.day)}</span>${icon('chev', 16)}</summary>
      <div class="card list">${ents.map((e) => `<div class="task sv" data-e="${e.id}">${e.photo_path ? `<span class="thumb" data-photo="${esc(e.photo_path)}"></span>` : ''}<div class="grow"><div class="t">${esc(e.note || 'Gespart')}</div><div class="meta">${dayLabel(e.day)}${e.created_by ? ` · ${esc(nameOf(e.created_by))}` : ''}</div></div><b class="amt">+${euro(e.amount)}</b></div>`).join('')}</div></details>`
      : `<p class="muted small" style="text-align:center;margin-top:12px">Noch nichts eingetragen. Tippt auf „Gespart!“, wenn ihr euch etwas teilt.</p>`}`;
  $('#newgoal').onclick = () => editGoal(null);
  $('#editgoal').onclick = () => editGoal(cur);
  $('#saved').onclick = () => addSaving(cur);
  for (const b of app.querySelectorAll('[data-g]')) b.onclick = () => { ls('saveGoal', b.dataset.g); rerender(); };
  for (const r of app.querySelectorAll('[data-e]')) r.onclick = () => addSaving(cur, d.saveEntries.find((e) => e.id === r.dataset.e));
  $('.savelog')?.addEventListener('toggle', () => loadPhotos());
  animRings();
}

function editGoal(g) {
  dialog(`
    <h2>${g ? 'Ziel bearbeiten' : 'Neues Sparziel'}</h2>
    <div class="row"><div style="width:74px"><label>Emoji</label><input name="emoji" class="emojiin" value="${esc(g?.emoji || '')}" placeholder="🎯" maxlength="8"></div>
      <div class="grow"><label>Wofür?</label><input name="title" required value="${esc(g?.title || '')}" placeholder="z. B. Neuer Staubsauger"></div></div>
    <label>Wie viel?</label><input name="target" required inputmode="decimal" value="${g ? String(+g.target).replace('.', ',') : ''}" placeholder="z. B. 250">
    ${g ? `<label class="chkline"><input type="checkbox" name="arch" ${g.archived ? 'checked' : ''}> Ziel abschließen und ausblenden</label>` : ''}
    <div class="row" style="margin-top:18px">${g ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const target = parseEuro(f.target.value); if (!(target > 0)) throw new Error('Bitte einen Betrag eingeben, z. B. 250');
    const row = { title: f.title.value.trim(), emoji: f.emoji.value.trim() || null, target };
    if (g) await api.update('save_goals', g.id, { ...row, archived: !!f.arch?.checked });
    else { const [n] = await api.insert('save_goals', [{ ...row, archived: false, sort: S.d.saveGoals.length }]); ls('saveGoal', n.id); }
  },
  g ? async () => { const n = S.d.saveEntries.filter((e) => e.goal_id === g.id).length; if (n && !confirm(`„${g.title}“ mit ${n} Einträgen löschen?`)) throw new Error('Abgebrochen'); await api.remove('save_goals', g.id); } : null);
}

function addSaving(goal, e) {
  const d = S.d, goals = d.saveGoals.filter((g) => !g.archived || g.id === e?.goal_id);
  const notes = [...new Set(d.saveEntries.map((x) => x.note).filter(Boolean))].slice(0, 20);
  let photo = null;
  dialog(`
    <h2>${e ? 'Eintrag' : 'Gespart! 💛'}</h2>
    <label>Betrag</label><input name="amount" required inputmode="decimal" class="bigamt" value="${e ? String(+e.amount).replace('.', ',') : ''}" placeholder="0,00 €" ${e ? '' : 'autofocus'}>
    <div class="chips">${['2', '3,50', '5', '10'].map((v) => `<button type="button" class="chip" data-amt="${v}">${v} €</button>`).join('')}</div>
    <label>Wofür?</label><input name="note" list="svnotes" value="${esc(e?.note || '')}" placeholder="z. B. Kaffee geteilt statt zwei">
    <datalist id="svnotes">${notes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    ${goals.length > 1 ? `<label>Für welches Ziel?</label><div class="seg wrap">${goals.map((g) => `<button type="button" data-gl="${g.id}" aria-pressed="${(e?.goal_id || goal.id) === g.id}">${esc(g.emoji || '🎯')} ${esc(g.title)}</button>`).join('')}</div>` : ''}
    <input type="hidden" name="goal" value="${e?.goal_id || goal.id}">
    <div class="row"><div class="grow"><label>Datum</label><input type="date" name="day" value="${e?.day || TODAY()}"></div>
      <div><label>Foto</label><label class="photobtn">${e?.photo_path ? `<span class="thumb big" data-photo="${esc(e.photo_path)}"></span>` : icon('camera2', 20)}<input type="file" name="photo" accept="image/*" hidden></label></div></div>
    <div class="row" style="margin-top:18px">${e ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">${e ? 'Speichern' : 'Eintragen'}</button></div>`,
  async (f) => {
    const amount = parseEuro(f.amount.value); if (!(amount > 0)) throw new Error('Bitte einen Betrag eingeben');
    const g = d.saveGoals.find((x) => x.id === f.goal.value) || goal, before = goalSum(g);
    const row = { amount, note: f.note.value.trim() || null, day: f.day.value || TODAY(), goal_id: g.id };
    let id = e?.id;
    if (e) await api.update('save_entries', e.id, row);
    else { const [n] = await api.insert('save_entries', [row]); id = n.id; S.d.saveEntries.push(n); }
    if (photo) {
      const path = await api.uploadPhoto(`sparen/${id}-${Date.now()}.jpg`, await resizeImage(photo, 1400));
      await api.update('save_entries', id, { photo_path: path });
      if (e?.photo_path) api.removePhoto(e.photo_path).catch(() => {});
    }
    ls('saveGoal', g.id);
    if (!e) { const after = before + amount; setTimeout(() => toast(after >= g.target && before < g.target ? `🎉 Ziel „${g.title}“ erreicht!` : `+${euro(amount)} für ${g.emoji || ''} ${g.title}`), 300); }
  },
  e ? async () => { await api.remove('save_entries', e.id); if (e.photo_path) api.removePhoto(e.photo_path).catch(() => {}); } : null,
  (f) => {
    for (const b of f.querySelectorAll('[data-amt]')) b.onclick = () => { f.amount.value = b.dataset.amt; };
    for (const b of f.querySelectorAll('[data-gl]')) b.onclick = () => { f.goal.value = b.dataset.gl; f.querySelectorAll('[data-gl]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    f.photo.onchange = () => { photo = f.photo.files[0] || null; if (photo) $('.photobtn', f).innerHTML = `<span class="thumb big" style="background-image:url('${URL.createObjectURL(photo)}')"></span>`; };
    if (e?.photo_path) setTimeout(() => { const el = $('.photobtn .thumb', f); api.photoUrls([e.photo_path]).then((u) => { if (u[e.photo_path] && el) el.style.backgroundImage = `url("${u[e.photo_path]}")`; }).catch(() => {}); }, 0);
  });
}

// ------------------------------------------------------------
// Packen: Bibliothek A–Z, Packlisten (gemeinsam / privat), Vorlagen
// ------------------------------------------------------------
const packIcon = (c) => PACK_ICON[c] || 'package';
const packCats = () => {
  const extra = [...new Set(S.d.packCat.map((c) => c.category))].filter((c) => !PACK_ORDER.includes(c)).sort((a, b) => a.localeCompare(b, 'de'));
  return [...PACK_ORDER, ...extra];
};
const packOrder = (c) => { const i = packCats().indexOf(c); return i < 0 ? 999 : i; };
const packItemsOf = (id) => S.d.packItems.filter((i) => i.list_id === id);
const packKey = (n) => n.trim().toLowerCase();
const deSort = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' });
const letterOf = (n) => { const c = n.trim().charAt(0).toUpperCase().normalize('NFD').charAt(0); return /[A-Z]/.test(c) ? c : '#'; };
// Bibliothek: jedes Ding nur einmal (der Katalog kann dasselbe Ding in mehreren Kategorien führen)
function packLib() {
  const m = new Map();
  for (const c of [...S.d.packCat].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))) {
    const k = packKey(c.name), e = m.get(k);
    if (e) { e.ids.push(c.id); e.emoji ||= c.emoji; } else m.set(k, { key: k, name: c.name, emoji: c.emoji, category: c.category, ids: [c.id] });
  }
  return [...m.values()].sort((a, b) => deSort(a.name, b.name));
}
const packEmoji = (name, cat) => S.d.packCat.find((c) => packKey(c.name) === packKey(name) && c.emoji)?.emoji || PACK_EMOJI[name] || PACK_CAT_EMOJI[cat] || '📦';
const fmtRange = (l) => {
  if (!l.start_date) return '';
  const f = (x, y) => new Date(x + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short', ...(y && { year: 'numeric' }) });
  return l.end_date && l.end_date !== l.start_date ? `${f(l.start_date)} – ${f(l.end_date, true)}` : f(l.start_date, true);
};
function packMeta() {
  const act = S.d.packLists.filter((l) => !l.archived && !l.is_template);
  const open = act.reduce((n, l) => n + packItemsOf(l.id).filter((i) => !i.packed).length, 0);
  return act.length ? `${act.length} ${act.length === 1 ? 'Liste' : 'Listen'} · ${open} noch einzupacken` : `Bibliothek mit ${packLib().length} Dingen`;
}
const azGroups = (items, row) => {
  const g = new Map(); for (const it of items) { const L = letterOf(it.name); if (!g.has(L)) g.set(L, []); g.get(L).push(it); }
  return [...g].map(([L, li]) => `<section class="az" data-l="${L}"><h4 class="azh">${L}</h4><div class="card list">${li.map(row).join('')}</div></section>`).join('');
};
const azJump = (items) => { const ls_ = [...new Set(items.map((i) => letterOf(i.name)))]; return `<div class="azjump">${ls_.map((L) => `<button type="button" data-j="${L}">${L}</button>`).join('')}</div>`; };
function wireJump(root) {
  for (const b of root.querySelectorAll('[data-j]')) b.onclick = () => root.querySelector(`.az[data-l="${b.dataset.j}"]:not([hidden])`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPack(arg) {
  if (arg === 'katalog') { location.replace('#pack'); return; }
  if (arg) return renderPackList(arg);
  const d = S.d, mode = ls('packMode') || 'shared', qv = S.packQ || '';
  const mine = (l) => (mode === 'mine' ? l.owner === d.me : !l.owner);
  const lists = d.packLists.filter(mine);
  const trips = lists.filter((l) => !l.is_template && !l.archived).sort((a, b) => (a.start_date || '9').localeCompare(b.start_date || '9'));
  const tpls = lists.filter((l) => l.is_template).sort((a, b) => deSort(a.title, b.title));
  const arch = lists.filter((l) => !l.is_template && l.archived);
  const lib = packLib();
  const card = (l) => {
    const it = packItemsOf(l.id), done = it.filter((i) => i.packed).length, p = it.length ? Math.round((done / it.length) * 100) : 0;
    const em = [...new Set(it.slice(0, 40).map((i) => packEmoji(i.name, i.category)))].slice(0, 5).join('');
    return `<a class="lcard ${l.is_template ? 'tpl' : ''}" href="#pack/${l.id}">
      <div class="lc-em">${em || (l.is_template ? '📋' : '🧳')}</div>
      <b>${esc(l.title)}</b>
      <small>${l.is_template ? `Vorlage · ${it.length} Dinge` : `${l.start_date ? esc(fmtRange(l)) + ' · ' : ''}${done}/${it.length}`}</small>
      ${l.is_template ? '' : `<div class="bar"><i style="width:${p}%"></i></div>`}</a>`;
  };
  const libRow = (x) => `<div class="task lib" data-lk="${esc(x.key)}"><span class="em">${x.emoji || PACK_EMOJI[x.name] || PACK_CAT_EMOJI[x.category] || '📦'}</span><div class="grow"><div class="t">${esc(x.name)}</div><div class="meta">${esc(x.category)}</div></div></div>`;
  app.innerHTML = `
    <div class="seg" style="margin-bottom:8px">${[['shared', icon('users', 16) + ' Gemeinsam'], ['mine', icon('lock', 15) + ' Nur ich']].map(([k, l]) => `<button data-pm="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div>
    <div class="row spread"><h1>Packen</h1><button class="fabplus" id="newpack" aria-label="Neue Packliste">${icon('plus', 26)}</button></div>
    ${mode === 'mine' ? `<p class="muted small" style="margin:0 4px 6px">${icon('lock', 13, 'inl')} Nur du siehst diese Listen.</p>` : ''}
    <h3>Eure Listen</h3>
    <div class="lrow">
      <button class="lcard new" id="newpack2"><div class="lc-em">${icon('plus', 26)}</div><b>Neue Liste</b><small>aus der Bibliothek oder einer alten Liste</small></button>
      ${[...trips, ...tpls].map(card).join('')}
    </div>
    ${arch.length ? `<details><summary>${icon('chev', 16)} Vergangene Reisen · ${arch.length}</summary><div class="lrow">${arch.map(card).join('')}</div></details>` : ''}
    <div class="row spread" style="margin-top:22px"><h2 style="margin:0">Bibliothek <span class="muted" style="font-weight:600;font-size:16px">${lib.length}</span></h2>
      <button class="secondary" id="libadd" style="padding:8px 13px">${icon('plus', 16)} Neues Ding</button></div>
    <p class="muted small" style="margin:4px 4px 0">Alles, was ihr je einpackt, von A bis Z. Antippen zum Ändern oder Löschen.</p>
    <div class="searchbar"><span>${icon('search', 18)}</span><input id="kq" placeholder="In der Bibliothek suchen …" value="${esc(qv)}" autocomplete="off"></div>
    ${azJump(lib)}
    <div id="lib">${azGroups(lib, libRow)}</div>`;
  for (const b of app.querySelectorAll('[data-pm]')) b.onclick = () => { ls('packMode', b.dataset.pm); rerender(); };
  $('#newpack').onclick = $('#newpack2').onclick = () => newPackList();
  $('#libadd').onclick = () => editLib(null);
  const filter = () => {
    const v = packKey($('#kq').value); S.packQ = $('#kq').value;
    for (const sec of app.querySelectorAll('#lib .az')) { let any = false; for (const r of sec.querySelectorAll('.lib')) { const m = !v || r.dataset.lk.includes(v); r.hidden = !m; any ||= m; } sec.hidden = !any; }
  };
  $('#kq').oninput = filter; if (qv) filter();
  wireJump(app);
  for (const r of app.querySelectorAll('[data-lk]')) r.onclick = () => editLib(lib.find((x) => x.key === r.dataset.lk));
}

function editLib(x) {
  const cats = packCats();
  dialog(`
    <h2>${x ? 'Ding bearbeiten' : 'Neues Ding'}</h2>
    <div class="row"><div style="width:74px"><label>Emoji</label><input name="emoji" class="emojiin" value="${x ? esc(x.emoji || PACK_EMOJI[x.name] || '') : ''}" placeholder="🧳" maxlength="8"></div>
      <div class="grow"><label>Name</label><input name="name" required value="${x ? esc(x.name) : ''}" placeholder="z. B. Diffusor"></div></div>
    <label>Kategorie</label><select name="cat">${cats.map((c) => `<option ${c === (x?.category || 'Sonstiges') ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <p class="muted small">Die Kategorie sortiert das Ding in euren Listen, z. B. in den Kulturbeutel.</p>
    <div class="row" style="margin-top:14px">${x ? '<button type="button" class="danger" data-del>Löschen</button>' : ''}<span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => {
    const row = { name: f.name.value.trim().replace(/^./, (c) => c.toUpperCase()), emoji: f.emoji.value.trim() || null, category: f.cat.value };
    if (!x) { await api.insert('pack_catalog', [{ ...row, sort: 9999 }]); return; }
    for (const id of x.ids.slice(1)) await api.remove('pack_catalog', id);
    await api.update('pack_catalog', x.ids[0], row);
  },
  x ? async () => { for (const id of x.ids) await api.remove('pack_catalog', id); } : null);
}

function newPackList(from) {
  const d = S.d, mode = ls('packMode') || 'shared';
  const prev = d.packLists.filter((l) => !l.owner || l.owner === d.me).sort((a, b) => (b.is_template - a.is_template) || (b.created_at || '').localeCompare(a.created_at || ''));
  dialog(`
    <h2>Neue Packliste</h2>
    <label>Name</label><input name="title" required placeholder="z. B. Hamburg Januar" value="">
    <label>Für wen?</label><div class="seg">${[['shared', 'Gemeinsam'], ['mine', 'Nur ich']].map(([k, l]) => `<button type="button" data-o="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div>
    <input type="hidden" name="own" value="${mode}">
    <div class="row datesrow"><div class="grow"><label>Von</label><input type="date" name="start"></div><div class="grow"><label>Bis</label><input type="date" name="end"></div></div>
    <label class="chkline"><input type="checkbox" name="tpl"> Als Vorlage speichern, z. B. „Hamburg“ zum Wiederverwenden</label>
    <label>Wie willst du starten?</label>
    <div class="startopts">
      <button type="button" class="sopt" data-s="" aria-pressed="${!from}"><span class="em">🔤</span><span><b>Aus der Bibliothek</b><small>Alles von A bis Z durchgehen und auswählen</small></span></button>
      ${prev.length ? `<div class="muted small" style="margin:8px 2px 2px">Oder eine bisherige Liste übernehmen:</div>` : ''}
      ${prev.map((l) => { const it = packItemsOf(l.id); return `<button type="button" class="sopt" data-s="${l.id}" aria-pressed="${from?.id === l.id}"><span class="em">${[...new Set(it.map((i) => packEmoji(i.name, i.category)))].slice(0, 2).join('') || '🧳'}</span><span><b>${esc(l.title)}</b><small>${l.is_template ? 'Vorlage · ' : ''}${it.length} Dinge${l.owner ? ' · privat' : ''}</small></span></button>`; }).join('')}
    </div>
    <input type="hidden" name="src" value="${from?.id || ''}">
    <div class="row" style="margin-top:18px"><span class="grow"></span><button value="ok">Liste anlegen</button></div>`,
  async (f) => {
    const owner = f.own.value === 'mine' ? d.me : null, isTpl = f.tpl.checked;
    const [l] = await api.insert('pack_lists', [{ title: f.title.value.trim(), owner, is_template: isTpl, archived: false, start_date: isTpl ? null : f.start.value || null, end_date: isTpl ? null : f.end.value || f.start.value || null }]);
    const src = f.src.value ? packItemsOf(f.src.value) : [];
    if (src.length) await api.insert('pack_items', src.map((i, k) => ({ list_id: l.id, name: i.name, category: i.category, qty: i.qty, who: owner ? null : i.who, packed: false, sort: k })));
    S.packNew = !src.length ? l.id : null;
    location.hash = '#pack/' + l.id;
  }, null,
  (f) => {
    for (const b of f.querySelectorAll('[data-o]')) b.onclick = () => { f.own.value = b.dataset.o; f.querySelectorAll('[data-o]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    for (const b of f.querySelectorAll('[data-s]')) b.onclick = () => { f.src.value = b.dataset.s; f.querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
    f.tpl.onchange = () => { $('.datesrow', f).hidden = f.tpl.checked; };
    if (from) f.title.value = from.title;
  });
}

function renderPackList(id) {
  const d = S.d, l = d.packLists.find((x) => x.id === id);
  if (!l) { app.innerHTML = `<a class="backlink" href="#pack">${icon('back', 18)} Packen</a><div class="empty"><p>Liste nicht gefunden.</p></div>`; return; }
  const all = packItemsOf(id), tpl = l.is_template, f = S.packFilter || 'all', srt = ls('packSort') || 'az';
  const done = all.filter((i) => i.packed).length, p = all.length ? Math.round((done / all.length) * 100) : 0;
  const vis = all.filter((i) => tpl || f === 'all' || (f === 'open' && !i.packed) || (f === 'me' && i.who === d.me) || (f === 'other' && i.who === d.other?.id)).sort((a, b) => deSort(a.name, b.name));
  const row = (i) => `<div class="task pack ${i.packed && !tpl ? 'done' : ''}" data-pid="${i.id}">
      ${tpl ? '' : `<div class="box">${i.packed ? icon('check') : ''}</div>`}<span class="em">${packEmoji(i.name, i.category)}</span>
      <div class="grow"><div class="t">${esc(i.name)}${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div></div>
      ${i.who ? `<span class="dot" style="background:${esc(member(i.who)?.color)}" title="${esc(nameOf(i.who))}"></span>` : ''}
      <button class="x edit" aria-label="Bearbeiten">${icon('dots', 18)}</button></div>`;
  let body;
  if (!vis.length) body = `<div class="empty">${icon('luggage', 32)}<p>${all.length ? 'Alles eingepackt. Gute Reise!' : 'Noch leer. Tippe auf „Aus der Bibliothek“ und wähle von A bis Z aus.'}</p></div>`;
  else if (srt === 'az') body = azGroups(vis, row);
  else { const cats = [...new Set(vis.map((i) => i.category))].sort((a, b) => packOrder(a) - packOrder(b));
    body = '<div class="dgrid">' + cats.map((c) => { const li = vis.filter((i) => i.category === c), dn = li.filter((i) => i.packed).length;
      return `<section class="grp"><h3 class="pch">${PACK_CAT_EMOJI[c] || '📦'} ${esc(c)}${tpl ? '' : `<small>${dn}/${li.length}</small>`}</h3><div class="card list">${li.map(row).join('')}</div></section>`; }).join('') + '</div>'; }
  app.innerHTML = `
    <a class="backlink" href="#pack">${icon('back', 18)} Packen</a>
    <div class="row spread" style="align-items:flex-start"><div><h1 style="margin-bottom:2px">${esc(l.title)}</h1>
      <div class="muted small">${tpl ? '📋 Vorlage · ' : l.start_date ? icon('cal', 13, 'inl') + ' ' + esc(fmtRange(l)) + ' · ' : ''}${l.owner ? icon('lock', 13, 'inl') + ' Nur ich' : icon('users', 13, 'inl') + ' Gemeinsam'}</div></div>
      <button class="secondary" id="pmenu" aria-label="Mehr" style="padding:9px 11px">${icon('dots', 18)}</button></div>
    ${tpl ? `<button class="secondary block" id="starttrip" style="margin-top:14px">🧳 Reise mit dieser Vorlage starten</button>`
      : `<div class="card packhead"><div class="row spread"><b>${done} von ${all.length} eingepackt</b><span class="muted">${p} %</span></div><div class="bar"><i style="width:${p}%"></i></div></div>`}
    <button class="block" id="pcat" style="margin-top:12px">${icon('plus', 18)} Aus der Bibliothek</button>
    <form id="padd" class="addbar" style="margin-top:10px"><input id="pq" placeholder="Oder direkt eintippen, z. B. 3 T-Shirts" autocomplete="off" enterkeyhint="done"><button class="icon" aria-label="Hinzufügen">${icon('plus', 22)}</button></form>
    <div id="psugg" class="chips"></div>
    ${all.length ? `<div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
      ${!tpl ? `<div class="seg mini2">${[['all', 'Alle'], ['open', 'Offen'], ...(l.owner ? [] : [['me', esc(d.meM.name)], ['other', esc(d.other?.name || 'Partner')]])].map(([k, t]) => `<button data-pf="${k}" aria-pressed="${f === k}">${t}</button>`).join('')}</div>` : ''}
      <span class="grow"></span><div class="seg mini2">${[['az', 'A–Z'], ['cat', 'Kategorien']].map(([k, t]) => `<button data-ps2="${k}" aria-pressed="${srt === k}">${t}</button>`).join('')}</div></div>` : ''}
    ${body}`;

  const q = $('#pq'), sugg = $('#psugg');
  q.oninput = () => {
    const v = packKey(parseItem(q.value || ' ').name || '');
    if (!v.trim()) { sugg.innerHTML = ''; return; }
    const have = new Set(all.map((i) => packKey(i.name)));
    const hits = packLib().filter((c) => (c.key.startsWith(v) || (v.length > 2 && c.key.includes(v))) && !have.has(c.key)).slice(0, 6);
    sugg.innerHTML = hits.map((c) => `<button type="button" class="chip" data-ps="${esc(c.name)}" data-pc="${esc(c.category)}">${c.emoji || PACK_EMOJI[c.name] || ''} ${esc(c.name)}</button>`).join('');
  };
  const addOne = (name, qty, category) => guard(async () => {
    const known = packLib().find((c) => c.key === packKey(name));
    const cat = category || known?.category || 'Sonstiges';
    const [row] = await api.insert('pack_items', [{ list_id: id, name, qty, category: cat, packed: false, sort: all.length }]);
    S.d.packItems.push(row);
    if (!known) { const [c] = await api.insert('pack_catalog', [{ category: cat, name, sort: 9999 }]).catch(() => [null]); if (c) S.d.packCat.push(c); }
    q.value = ''; sugg.innerHTML = ''; rerender(); $('#pq')?.focus();
  });
  sugg.onclick = (e) => { const b = e.target.closest('[data-ps]'); if (b) addOne(b.dataset.ps, parseItem(q.value).qty, b.dataset.pc); };
  $('#padd').onsubmit = (e) => { e.preventDefault(); const { name, qty } = parseItem(q.value || ''); if (name.trim()) addOne(name, qty); };
  $('#pcat').onclick = () => packPicker(l);
  if ($('#starttrip')) $('#starttrip').onclick = () => newPackList(l);
  for (const b of app.querySelectorAll('[data-pf]')) b.onclick = () => { S.packFilter = b.dataset.pf; rerender(); };
  for (const b of app.querySelectorAll('[data-ps2]')) b.onclick = () => { ls('packSort', b.dataset.ps2); rerender(); };
  $('#pmenu').onclick = () => packMenu(l);
  for (const r of app.querySelectorAll('[data-pid]')) {
    const it = all.find((x) => x.id === r.dataset.pid);
    $('.edit', r).onclick = (e) => { e.stopPropagation(); editPackItem(it, l); };
    if (!tpl) r.onclick = () => guard(async () => {
      it.packed = !it.packed; rerender();
      await api.update('pack_items', it.id, { packed: it.packed, packed_by: it.packed ? d.me : null });
      if (it.packed && packItemsOf(id).every((i) => i.packed)) toast('Alles eingepackt. Gute Reise! 🧳');
    });
    else r.onclick = () => editPackItem(it, l);
  }
  if (S.packNew === id) { S.packNew = null; packPicker(l); }
}

function editPackItem(it, l) {
  const d = S.d, cats = packCats(); if (!cats.includes(it.category)) cats.push(it.category);
  const who = [['', 'Beide / egal'], [d.me, d.meM.name], [d.other?.id, d.other?.name]].filter(([k]) => k !== undefined);
  dialog(`
    <h2>${packEmoji(it.name, it.category)} Bearbeiten</h2>
    <div class="row"><div class="grow"><label>Was?</label><input name="name" required value="${esc(it.name)}"></div><div style="width:28%"><label>Menge</label><input name="qty" value="${esc(it.qty || '')}" placeholder="3"></div></div>
    <label>Kategorie</label><select name="cat">${cats.map((c) => `<option ${c === it.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    ${l.owner ? '' : `<label>Wer packt das ein?</label><div class="seg">${who.map(([k, n]) => `<button type="button" data-w="${k}" aria-pressed="${(it.who || '') === k}">${esc(n)}</button>`).join('')}</div><input type="hidden" name="who" value="${it.who || ''}">`}
    <div class="row" style="margin-top:18px"><button type="button" class="danger" data-del>Entfernen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => { await api.update('pack_items', it.id, { name: f.name.value.trim(), qty: f.qty.value.trim() || null, category: f.cat.value, ...(f.who && { who: f.who.value || null }) }); },
  async () => { await api.remove('pack_items', it.id); },
  (f) => { for (const b of f.querySelectorAll('[data-w]')) b.onclick = () => { f.who.value = b.dataset.w; f.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
}

function packMenu(l) {
  const items = packItemsOf(l.id);
  dialog(`
    <h2>${esc(l.title)}</h2>
    <label>Name</label><input name="title" value="${esc(l.title)}" required>
    ${l.is_template ? '' : `<div class="row"><div class="grow"><label>Von</label><input type="date" name="start" value="${l.start_date || ''}"></div><div class="grow"><label>Bis</label><input type="date" name="end" value="${l.end_date || ''}"></div></div>`}
    <div class="menu-actions">
      ${l.is_template ? '' : `<button type="button" class="secondary block" data-act="reset">${icon('reset', 16)} Alles wieder auf „nicht eingepackt“</button>
      <button type="button" class="secondary block" data-act="savetpl">${icon('copy', 16)} Als Vorlage speichern</button>
      <button type="button" class="secondary block" data-act="archive">${icon('archive', 16)} ${l.archived ? 'Wieder zu den aktuellen Listen' : 'Reise vorbei, ablegen'}</button>`}
    </div>
    <div class="row" style="margin-top:18px"><button type="button" class="danger" data-del>Löschen</button><span class="grow"></span><button value="ok">Speichern</button></div>`,
  async (f) => { await api.update('pack_lists', l.id, { title: f.title.value.trim(), ...(f.start && { start_date: f.start.value || null, end_date: f.end.value || f.start.value || null }) }); },
  async () => { if (!confirm(`„${l.title}“ mit ${items.length} Einträgen löschen?`)) throw new Error('Abgebrochen'); await api.remove('pack_lists', l.id); location.hash = '#pack'; },
  (f) => {
    for (const b of f.querySelectorAll('[data-act]')) b.onclick = () => guard(async () => {
      const a = b.dataset.act;
      if (a === 'reset') { for (const i of items.filter((x) => x.packed)) await api.update('pack_items', i.id, { packed: false, packed_by: null }); toast('Zurückgesetzt'); }
      if (a === 'archive') { await api.update('pack_lists', l.id, { archived: !l.archived }); if (!l.archived) location.hash = '#pack'; }
      if (a === 'savetpl') {
        const name = prompt('Name der Vorlage', l.title); if (!name) return;
        const [t] = await api.insert('pack_lists', [{ title: name.trim(), owner: l.owner, is_template: true, archived: false }]);
        await api.insert('pack_items', items.map((i, k) => ({ list_id: t.id, name: i.name, category: i.category, qty: i.qty, who: i.who, packed: false, sort: k })));
        toast('Vorlage gespeichert');
      }
      f.closest('dialog').close(); await guard(refresh); rerender();
    });
  });
}

function packPicker(l) {
  const have = new Set(packItemsOf(l.id).map((i) => packKey(i.name))), sel = new Map(), lib = packLib();
  const dlg = document.createElement('dialog');
  dlg.className = 'picker';
  const row = (x) => { const h = have.has(x.key);
    return `<button type="button" class="pk-it" data-k="${esc(x.key)}" aria-pressed="${h}" ${h ? 'disabled' : ''}><span class="em">${x.emoji || PACK_EMOJI[x.name] || PACK_CAT_EMOJI[x.category] || '📦'}</span><span class="grow">${esc(x.name)}</span><span class="pk-b">${icon(h ? 'check' : 'plus', 15)}</span></button>`; };
  dlg.innerHTML = `<form method="dialog">
    <div class="row spread pk-top"><h2>Bibliothek A–Z</h2><button type="button" class="secondary" data-x style="padding:8px 12px">Abbrechen</button></div>
    <input class="pk-search" placeholder="Suchen …" autocomplete="off">
    ${azJump(lib)}
    <div class="pk-list">${(() => { const g = new Map(); for (const x of lib) { const L = letterOf(x.name); if (!g.has(L)) g.set(L, []); g.get(L).push(x); }
      return [...g].map(([L, li]) => `<section class="az" data-l="${L}"><h4 class="azh">${L}</h4>${li.map(row).join('')}</section>`).join(''); })()}</div>
    <button class="block pk-ok" value="ok">Fertig</button></form>`;
  document.body.append(dlg);
  const f = $('form', dlg), ok = $('.pk-ok', dlg);
  const count = () => { ok.textContent = sel.size ? `${sel.size} ${sel.size === 1 ? 'Ding' : 'Dinge'} hinzufügen` : 'Fertig'; };
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-x]')) return dlg.close();
    const b = e.target.closest('.pk-it'); if (!b || b.disabled) return;
    const k = b.dataset.k, on = !sel.has(k);
    if (on) sel.set(k, lib.find((x) => x.key === k)); else sel.delete(k);
    b.setAttribute('aria-pressed', on); $('.pk-b', b).innerHTML = icon(on ? 'check' : 'plus', 15); count();
  });
  const jl = $('.pk-list', dlg);
  for (const b of dlg.querySelectorAll('[data-j]')) b.onclick = () => { const t = jl.querySelector(`.az[data-l="${b.dataset.j}"]:not([hidden])`); if (t) jl.scrollTo({ top: t.offsetTop - jl.offsetTop, behavior: 'smooth' }); };
  $('.pk-search', dlg).oninput = (e) => {
    const v = packKey(e.target.value);
    for (const sec of dlg.querySelectorAll('.az')) { let any = false; for (const b of sec.querySelectorAll('.pk-it')) { const m = !v || b.dataset.k.includes(v); b.hidden = !m; any ||= m; } sec.hidden = !any; }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (sel.size) await guard(async () => {
      const base = packItemsOf(l.id).length;
      await api.insert('pack_items', [...sel.values()].map((x, k) => ({ list_id: l.id, name: x.name, category: x.category, packed: false, sort: base + k })));
    });
    dlg.close(); await guard(refresh); rerender();
    if (sel.size) toast(`${sel.size} hinzugefügt`);
  };
  dlg.addEventListener('close', () => dlg.remove());
  count(); dlg.showModal();
}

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
