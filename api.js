import { CONFIG } from './config.js';
import { SEED_ROOMS, seedTasks } from './seed.js';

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
      // Supabase liefert max. 1000 Zeilen pro Abfrage → seitenweise laden
      const all = async (make) => {
        const out = [];
        for (let from = 0; ; from += 1000) {
          const page = must(await make().range(from, from + 999));
          out.push(...page);
          if (page.length < 1000) return out;
        }
      };
      const since200 = new Date(Date.now() - 200 * 864e5).toISOString();
      const planSince = new Date(Date.now() - 14 * 864e5).toLocaleDateString('sv-SE');
      const [rooms, tasks, sessions, recent, plans] = await Promise.all([
        all(() => sb.from('rooms').select('*').order('sort')),
        all(() => sb.from('tasks').select('*').order('sort')),
        all(() => sb.from('sessions').select('*').order('done_at', { ascending: false })),
        all(() => sb.from('session_tasks').select('session_id, task_id, sessions!inner(done_at)').gte('sessions.done_at', since200).order('session_id').order('task_id')),
        all(() => sb.from('plans').select('*').gte('day', planSince).order('day')),
      ]);
      const sessionTasks = recent.map(({ session_id, task_id }) => ({ session_id, task_id }));
      const since60 = new Date(Date.now() - 60 * 864e5);
      const [pitems, plists, proutines, plog, pgoals] = await Promise.all([
        all(() => sb.from('planner_items').select('*').or(`done.eq.false,done_at.gte.${since60.toISOString()},list_id.not.is.null`).order('sort')),
        sb.from('planner_lists').select('*').order('sort').then(must),
        sb.from('planner_routines').select('*').order('sort').then(must),
        all(() => sb.from('planner_routine_log').select('*').gte('day', since60.toLocaleDateString('sv-SE'))),
        sb.from('planner_goals').select('*').gte('week', new Date(Date.now() - 90 * 864e5).toLocaleDateString('sv-SE')).order('created_at').then(must),
      ]);
      const [members, shop, staples, catalog, todos, places, items] = await Promise.all([
        sb.from('members').select('*').order('created_at').then(must),
        // offene + in den letzten 30 Tagen abgehakte Artikel
        sb.from('shop_items').select('*').or(`checked.eq.false,checked_at.gte.${since}`).order('created_at').then(must),
        sb.from('shop_staples').select('*').order('sort').order('created_at').then(must),
        sb.from('shop_catalog').select('*').order('use_count', { ascending: false }).limit(500).then(must),
        sb.from('todos').select('*').or(`done.eq.false,done_at.gte.${since}`).order('created_at').then(must),
        sb.from('inv_places').select('*').order('sort').range(0, 4999).then(must),
        sb.from('inv_items').select('*').range(0, 9999).then(must),
      ]);
      return { me, members, shop, staples, catalog, todos, places, items, rooms, tasks, sessions, sessionTasks, plans, pitems, plists, proutines, plog, pgoals };
    },

    insert: async (table, rows) => must(await sb.from(table).insert(rows).select()),
    update: async (table, id, patch) => must(await sb.from(table).update(patch).eq('id', id).select().single()),
    remove: async (table, ids) => must(await sb.from(table).delete().in('id', [].concat(ids))),
    async updateMe(patch) { must(await sb.from('members').update(patch).eq('id', me)); },
    // ----- Putzen -----
    async saveSession(s, taskIds) {
      const row = must(await sb.from('sessions').insert(s).select().single());
      if (taskIds.length) must(await sb.from('session_tasks').insert(taskIds.map((task_id) => ({ session_id: row.id, task_id }))));
      return row;
    },
    async deleteSession(id) { must(await sb.from('sessions').delete().eq('id', id)); },
    async setPlan(member_id, day, room_ids) {
      if (!room_ids.length) must(await sb.from('plans').delete().eq('member_id', member_id).eq('day', day));
      else must(await sb.from('plans').upsert({ member_id, day, room_ids }, { onConflict: 'member_id,day' }));
    },
    async upsertTask(t) {
      const { id, ...rest } = t;
      if (id) return must(await sb.from('tasks').update(rest).eq('id', id).select().single());
      return must(await sb.from('tasks').insert(rest).select().single());
    },
    async logRoutine(routine_id, day, done) {
      if (done) must(await sb.from('planner_routine_log').upsert({ routine_id, day }));
      else must(await sb.from('planner_routine_log').delete().eq('routine_id', routine_id).eq('day', day));
    },
    async savePushSub(sub) {
      const j = sub.toJSON();
      must(await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, member_id: me }));
    },
    async deletePushSub(endpoint) { must(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint)); },
    async testPush() { const { data, error } = await sb.functions.invoke('push', { body: { test: true } }); if (error) throw error; return data; },
    async uploadPhoto(path, blob) { must(await sb.storage.from('inventar').upload(path, blob, { contentType: 'image/jpeg', upsert: true })); return path; },
    async removePhoto(path) { must(await sb.storage.from('inventar').remove([path])); },
    async photoUrls(paths) {
      const data = must(await sb.storage.from('inventar').createSignedUrls(paths, 60 * 60 * 12));
      return Object.fromEntries(data.filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
    },

    // Live-Sync: bei jeder Änderung von Lilly/dir → onChange(table)
    subscribe(onChange) {
      const ch = sb.channel('hub');
      for (const t of ['shop_items', 'shop_staples', 'todos', 'inv_places', 'inv_items', 'sessions', 'plans', 'tasks', 'planner_items', 'planner_lists', 'planner_routines', 'planner_routine_log', 'planner_goals']) {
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
    ...demoInv(),
  });
  function demoClean() {
    const rooms = SEED_ROOMS.map((r, i) => ({ id: r.id, name: r.name, icon: r.icon, sort: i }));
    const tasks = seedTasks(), sessions = [], sessionTasks = [], lastDone = {};
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const due = (t, at) => !t.interval_days || !lastDone[t.id] || (at - new Date(lastDone[t.id])) / 864e5 >= t.interval_days - 0.5;
    for (let d = 120; d >= 1; d--) for (const r of rooms) {
      if (rnd() > 0.2) continue;
      const who = rnd() < 0.56 ? ME : OTHER, at = new Date(Date.now() - d * 864e5); at.setHours(10 + Math.floor(rnd() * 9), 0, 0, 0);
      const rt = tasks.filter((t) => t.room_id === r.id), dueT = rt.filter((t) => due(t, at));
      const done = dueT.filter(() => rnd() < (who === ME ? 0.78 : 0.88)), extras = rt.filter((t) => !dueT.includes(t) && rnd() < 0.05);
      const id = 's' + sessions.length;
      [...done, ...extras].forEach((t) => { sessionTasks.push({ session_id: id, task_id: t.id }); lastDone[t.id] = at.toISOString(); });
      sessions.push({ id, room_id: r.id, member_id: who, done_at: at.toISOString(), due_count: dueT.length, due_done: done.length, extra_done: extras.length });
    }
    sessions.reverse();
    return { rooms, tasks, sessions, sessionTasks, plans: [] };
  }
  function demoPlanner() {
    const now = new Date().toISOString(), d = (o) => today(o);
    const it = (title, day, extra = {}) => ({ id: uuid(), owner: ME, title, day, time: null, remind_min: null, priority: 0, color: null, sort: Math.random(), done: false, done_at: null, list_id: null, goal_id: null, created_at: now, ...extra });
    const list = { id: uuid(), owner: ME, name: 'Projekt Da Vinci', sort: 0 };
    const mon = (() => { const x = new Date(); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString('sv-SE'); })();
    const goal = { id: uuid(), owner: ME, title: 'Portfolio fertig', week: mon, color: 'violet' };
    return {
      pitems: [
        it('Loveable kündigen', d(0), { priority: 3, color: 'red', sort: 1 }), it('Film wegbringen', d(0), { sort: 2, time: '16:00:00' }),
        it('Website machen', d(0), { sort: 3, goal_id: goal.id }), it('Elba App', d(0), { sort: 4 }), it('Lumix Kamera', d(0), { sort: 5, done: true, done_at: now }),
        it('Fahrrad-Versicherung kündigen', d(1), { priority: 3, color: 'red' }), it('Weiterbildungsplan', d(1), { priority: 3, color: 'red' }), it('WhatsApp antworten', d(1), { priority: 2 }),
        it('Steuer-Unterlagen sortieren', d(-2), { priority: 1 }),
        it('Matratze desinfizieren', null, { created_at: new Date(Date.now() - 40 * 864e5).toISOString() }), it('Laptop verkaufen', null, { priority: 1 }), it('Sauerteig', null),
        ...['Portfolio erstellen', 'Portfolio an Websites schicken', 'Instagram machen', 'Pinterest'].map((t, i) => it(t, null, { list_id: list.id, sort: i, goal_id: i < 2 ? goal.id : null })),
      ],
      plists: [list, { id: uuid(), owner: ME, name: 'Packliste Urlaub', sort: 1 }],
      proutines: [{ id: uuid(), owner: ME, title: 'Blumen gießen', weekdays: [1, 4], time: null, color: 'green', priority: 0, active: true, sort: 0 },
        { id: uuid(), owner: ME, title: 'Sport', weekdays: [1, 3, 5], time: '07:00:00', color: 'blue', priority: 2, active: true, sort: 1 },
        { id: uuid(), owner: ME, title: 'Vitamine nehmen', weekdays: [1, 2, 3, 4, 5, 6, 7], time: null, color: null, priority: 0, active: true, sort: 2 }],
      plog: [], pgoals: [goal],
    };
  }
  function demoInv() {
    const places = [], items = [];
    const P = (name, kind, parent_id = null, note = null) => { const p = { id: uuid(), name, kind, parent_id, note, photo_path: null, sort: places.length }; places.push(p); return p.id; };
    const I = (place_id, names) => names.forEach((name) => items.push({ id: uuid(), place_id, name, note: null, tags: [] }));
    const flur = P('Flur', 'room'), wohn = P('Wohnzimmer', 'room'), schlaf = P('Schlafzimmer', 'room'); P('Küche', 'room'); P('Bad', 'room');
    const schrank = P('Hochschrank', 'furniture', flur), oben = P('Oberstes Fach', 'shelf', schrank);
    I(P('Kiste Weihnachten', 'box', oben, 'rote Kiste'), ['Lichterketten', 'Christbaumkugeln', 'Adventskranz-Kerzen', 'Geschenkpapier']);
    I(P('Werkzeugkiste', 'box', schrank), ['Akkuschrauber', 'Bohrer-Set', 'Wasserwaage', 'Dübel']);
    I(P('Sideboard', 'furniture', wohn), ['Brettspiele', 'Ersatzbatterien', 'HDMI-Kabel']);
    I(P('Unterm Bett', 'furniture', schlaf), ['Sommerkleidung', 'Koffer klein']);
    return { places, items };
  }
  let db;
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const tbl = (t) => ({ shop_items: 'shop', shop_staples: 'staples', shop_catalog: 'catalog', todos: 'todos', inv_places: 'places', inv_items: 'items',
    planner_items: 'pitems', planner_lists: 'plists', planner_routines: 'proutines', planner_goals: 'pgoals' })[t];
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
      if (!db.places) Object.assign(db, { places: [], items: [] });
      if (!db.rooms) { Object.assign(db, demoClean()); save(); }
      if (!db.pitems) { Object.assign(db, demoPlanner()); save(); }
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
    async uploadPhoto(path, blob) { return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); },
    async removePhoto() {},
    async saveSession(s, taskIds) { const row = { id: 's' + Date.now(), ...s }; db.sessions.unshift(row); taskIds.forEach((task_id) => db.sessionTasks.push({ session_id: row.id, task_id })); save(); return row; },
    async deleteSession(id) { db.sessions = db.sessions.filter((s) => s.id !== id); save(); },
    async setPlan(member_id, day, room_ids) { db.plans = db.plans.filter((p) => !(p.member_id === member_id && p.day === day)); if (room_ids.length) db.plans.push({ id: member_id + day, member_id, day, room_ids }); save(); },
    async upsertTask(t) { let row; if (t.id) row = Object.assign(db.tasks.find((x) => x.id === t.id), t); else db.tasks.push((row = { ...t, id: Math.max(0, ...db.tasks.map((x) => x.id)) + 1 })); save(); return row; },
    async logRoutine(routine_id, day, done) { db.plog = db.plog.filter((l) => !(l.routine_id === routine_id && l.day === day)); if (done) db.plog.push({ routine_id, day, done_at: new Date().toISOString() }); save(); },
    async savePushSub() {}, async deletePushSub() {}, async testPush() { throw new Error('Im Demo-Modus gibt es keine Push-Benachrichtigungen.'); },
    async photoUrls(paths) { return Object.fromEntries(paths.map((p) => [p, p])); },
    subscribe() {},
  };
}

export const api = DEMO ? demoApi() : supabaseApi();
