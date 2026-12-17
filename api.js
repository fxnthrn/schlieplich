import { CONFIG } from './config.js';

// ?demo in der URL oder leere Config = Demo-Modus (Daten nur im Browser)
export const DEMO = !CONFIG.SUPABASE_URL || new URLSearchParams(location.search).has('demo');


// ------------------------------------------------------------
// Supabase
// ------------------------------------------------------------
function supabaseApi() {
  let sb, me;
  const must = ({ data, error }) => { if (error) throw error; return data; };

  return {
    demo: false,
    async init() {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true },
      });
      const { data } = await sb.auth.getSession();
      me = data.session?.user.id || null;
      return me;
    },
    async signIn(email, password) { must(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async email() { return (await sb.auth.getUser()).data.user?.email || ''; },
    async setPassword(password) { must(await sb.auth.updateUser({ password })); },

    async loadAll() {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const [members, shop, staples, catalog, todos] = await Promise.all([
        sb.from('members').select('*').order('created_at').then(must),
        // offene + in den letzten 30 Tagen abgehakte Artikel
        sb.from('shop_items').select('*').or(`checked.eq.false,checked_at.gte.${since}`).order('created_at').then(must),
        sb.from('shop_staples').select('*').order('sort').order('created_at').then(must),
        sb.from('shop_catalog').select('*').order('use_count', { ascending: false }).limit(500).then(must),
        sb.from('todos').select('*').or(`done.eq.false,done_at.gte.${since}`).order('created_at').then(must),
      ]);
      return { me, members, shop, staples, catalog, todos };
    },

    insert: async (table, rows) => must(await sb.from(table).insert(rows).select()),
    update: async (table, id, patch) => must(await sb.from(table).update(patch).eq('id', id).select().single()),
    remove: async (table, ids) => must(await sb.from(table).delete().in('id', [].concat(ids))),
    async updateMe(patch) { must(await sb.from('members').update(patch).eq('id', me)); },

    // Live-Sync: bei jeder Änderung von Lilly/dir → onChange(table)
    subscribe(onChange) {
      const ch = sb.channel('hub');
      for (const t of ['shop_items', 'shop_staples', 'todos']) {
        ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => onChange(t));
      }
      ch.subscribe();
      // nach Rückkehr aus dem Hintergrund (iOS trennt Verbindungen) neu laden
      document.addEventListener('visibilitychange', () => { if (!document.hidden) onChange('*'); });
    },
  };
}

// ------------------------------------------------------------
// Demo (localStorage)
// ------------------------------------------------------------
function demoApi() {
  const KEY = 'schlieplich-demo';
  const ME = 'demo-me', OTHER = 'demo-other';
  const uuid = () => crypto.randomUUID();
  const today = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toLocaleDateString('sv-SE'); };
  const fresh = () => ({
    members: [
      { id: ME, name: 'Ich', color: '#257de0' },
      { id: OTHER, name: 'Lilly', color: '#f47230' },
    ],
    shop: [
      ['Milch', '2', 'Kühlregal'], ['Bananen', null, 'Obst & Gemüse'], ['Haferflocken', null, 'Vorrat'],
      ['Spülmittel', null, 'Haushalt'], ['Brot', null, 'Brot & Backwaren'], ['Paprika', '3', 'Obst & Gemüse'],
    ].map(([name, qty, category], i) => ({ id: uuid(), name, qty, category, checked: false, added_by: i % 2 ? OTHER : ME, created_at: new Date().toISOString() })),
    staples: [['Milch', '2', 'Kühlregal'], ['Eier', '10', 'Kühlregal'], ['Bananen', null, 'Obst & Gemüse'], ['Brot', null, 'Brot & Backwaren'], ['Joghurt', null, 'Kühlregal']]
      .map(([name, qty, category], i) => ({ id: uuid(), name, qty, category, sort: i })),
    catalog: [],
    todos: [
      { title: 'Zahnarzt Kontrolle', category: 'Gesundheit', assignee: ME, due_date: today(0), due_time: '15:30' },
      { title: 'Lampe im Flur aufhängen', category: 'Wohnung', assignee: null, due_date: today(-2) },
      { title: 'Geschenk für Mama', category: 'Freunde & Familie', assignee: OTHER, due_date: today(3) },
      { title: 'Sommerurlaub planen', category: 'Reisen', assignee: null, due_date: null },
      { title: 'Ummeldung Bürgeramt', category: 'Erledigungen', assignee: ME, due_date: today(9) },
    ].map((t) => ({ id: uuid(), note: null, due_time: null, done: false, created_by: ME, created_at: new Date().toISOString(), ...t })),
  });
  let db;
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const tbl = (t) => ({ shop_items: 'shop', shop_staples: 'staples', shop_catalog: 'catalog', todos: 'todos' })[t];
  const learn = (r) => {
    const key = r.name.trim().toLowerCase();
    const c = db.catalog.find((x) => x.key === key);
    if (c) { c.use_count++; c.category = r.category; } else db.catalog.push({ key, name: r.name.trim(), category: r.category, use_count: 1 });
  };
  return {
    demo: true,
    async init() {
      try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
      if (!db) { db = fresh(); db.shop.forEach(learn); save(); }
      return ME;
    },
    async signIn() {}, async signOut() { localStorage.removeItem(KEY); },
    async email() { return 'demo@example.com'; }, async setPassword() {},
    async loadAll() { return structuredClone({ me: ME, ...db }); },
    async insert(table, rows) {
      const out = rows.map((r) => ({ id: uuid(), created_at: new Date().toISOString(), added_by: ME, created_by: ME, ...r }));
      db[tbl(table)].push(...out);
      if (table === 'shop_items') out.forEach(learn);
      save(); return out;
    },
    async update(table, id, patch) {
      const r = db[tbl(table)].find((x) => x.id === id); Object.assign(r, patch);
      if (table === 'shop_items' && patch.category) learn(r);
      save(); return r;
    },
    async remove(table, ids) { ids = [].concat(ids); db[tbl(table)] = db[tbl(table)].filter((x) => !ids.includes(x.id)); save(); },
    async updateMe(patch) { Object.assign(db.members[0], patch); save(); },
    subscribe() {},
  };
}

export const api = DEMO ? demoApi() : supabaseApi();
