// Envoie les notifications de la famille. Lancé toutes les 5 minutes par GitHub Actions
// (.github/workflows/notifs.yml), à l'heure de Paris (TZ=Europe/Paris).
// Le tirage et le calendrier des corvées sont lus directement dans index.html (blocs « logique »),
// donc ils sont toujours identiques à ce que montre le site.
//
// Secrets GitHub : FAMILY_CODE, VAPID_PRIVATE_KEY.
// Tests en local : DATA_FILE=fichier.json (au lieu de Firebase) · NOW=2026-12-21T18:05 · DRY=1 (n'envoie rien)
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const env = process.env;
const DRY = !!env.DRY;
const TEST = env.TEST === 'true' || env.TEST === '1';

/* ---------- la logique du site ---------- */
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const blocks = [...html.matchAll(/\/\/ <logique>([\s\S]*?)\/\/ <\/logique>/g)].map(m => m[1]);
if (blocks.length < 2) throw new Error('Blocs « logique » introuvables dans index.html');
const sandbox = { state: { checks: {} } };
vm.createContext(sandbox);
vm.runInContext(blocks.join('\n') + `
this.L = { CONFIG, assignment, occurrences, isWeekly, task, title, needsDone, weekIndex, mondayOf, startOfDay, addDays, key };`, sandbox);
const L = sandbox.L, CONFIG = L.CONFIG;

/* ---------- Firebase (API REST ; les règles autorisent l'accès avec le code famille) ---------- */
const CODE = (env.FAMILY_CODE || '').trim();
if (!env.DATA_FILE && !/^[a-z0-9-]{10,40}$/.test(CODE)) throw new Error('Secret FAMILY_CODE manquant ou invalide');
const BASE = `${CONFIG.firebase.databaseURL}/familles/${CODE}`;
const fb = async (method, p, body) => {
  if (DRY) { console.log('[DRY]', method, p); return null; }
  const r = await fetch(`${BASE}/${p}.json`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`Firebase ${method} ${p} : ${r.status}`);
  return r.json();
};

(async () => {
  const fam = env.DATA_FILE ? JSON.parse(fs.readFileSync(env.DATA_FILE, 'utf8').replace(/^\uFEFF/, ''))
                            : (await (await fetch(`${BASE}.json`)).json()) || {};
  const checks = fam.checks || {}, abos = fam.abos || {}, sent = fam.envois || {};
  sandbox.state.checks = Object.fromEntries(Object.entries(checks).map(([id, v]) => [id, (v && v.t) || 1]));

  const now = env.NOW ? new Date(env.NOW) : new Date();
  const h = now.getHours() + now.getMinutes() / 60, dow = now.getDay();
  const today = L.startOfDay(now), mon = L.mondayOf(now), monK = L.key(mon);
  const a = L.assignment(L.weekIndex(now));
  const people = CONFIG.people.map(p => p.id);
  const mine = pid => CONFIG.tasks.filter(t => a[t.id] === pid);
  const done = id => !!checks[id];
  const msgs = [];   // { pid, key, title, body }

  if (TEST) {
    for (const pid of people) msgs.push({ pid, key: null, title: '🔔 Corvées', body: 'Test : les notifications de la famille marchent.' });
  } else {
    // 1) lundi matin : les corvées de la semaine
    if (dow === 1 && h >= CONFIG.notif.monday && h < 12) for (const pid of people) {
      const ts = mine(pid);
      if (ts.length) msgs.push({ pid, key: `lundi|${monK}|${pid}`, title: '🎲 Nouvelles corvées de la semaine',
                                 body: ts.map(t => `${t.icon} ${L.title(t)}`).join(' · ') });
    }
    // 2) le soir : ce qu'il reste à faire aujourd'hui (lave-vaisselle, lessive, sacs, bac…)
    if (h >= CONFIG.notif.evening && h < 22) for (const pid of people) {
      const left = [];
      for (const t of mine(pid)) if (!L.isWeekly(t)) {
        const todo = L.occurrences(t, today).filter(o => !done(o.id));
        if (!todo.length) continue;
        if (t.steps) left.push(`${t.name} (${todo.map(o => t.steps[o.step - 1].toLowerCase()).join(' puis ')})`);
        else todo.forEach(o => left.push(o.label));
      }
      if (left.length) msgs.push({ pid, key: `soir|${L.key(today)}|${pid}`, title: "🏠 Ce soir, c'est pour toi",
                                   body: [...new Set(left)].join(' · ') });
    }
    // 3) « tu peux commencer » : la corvée d'avant est faite (sèche-linge → repassage, aspirateur → serpillière)
    if (h >= 7 && h < 22.5) for (const t of CONFIG.tasks.filter(t => t.ready)) {
      const pid = a[t.id], before = L.task(t.ready.after);
      if (done(`${t.id}|${monK}`)) continue;
      let by = null, ok = false;
      if (L.isWeekly(before)) { ok = done(`${before.id}|${monK}`); by = ok && checks[`${before.id}|${monK}`].by; }
      else for (let d = mon, i = 0; i < 7 && !ok; i++, d = L.addDays(d, 1)) {
        const occ = L.occurrences(before, d);
        if (occ.length && occ.every(o => done(o.id))) { ok = true; by = checks[occ[occ.length - 1].id].by; }
      }
      if (ok && by !== pid) msgs.push({ pid, key: `suite|${t.id}|${monK}`, title: `${t.icon} ${L.title(t)}`, body: t.ready.msg });
    }
  }

  /* ---------- envoi ---------- */
  let webpush = null;
  if (!DRY) {
    webpush = require('web-push');
    webpush.setVapidDetails('https://ilyandinally.github.io/corvees/', CONFIG.vapidPublicKey, env.VAPID_PRIVATE_KEY);
  }
  let count = 0;
  for (const m of msgs) {
    if (m.key && sent[m.key]) continue;
    const subs = Object.entries(abos[m.pid] || {});
    if (!subs.length) continue;
    for (const [sid, s] of subs) {
      if (DRY) { console.log(`→ ${m.pid} : ${m.title} — ${m.body}`); continue; }
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: m.title, body: m.body, tag: m.key || 'test' }), { TTL: 6 * 3600 });
        count++;
      } catch (e) {
        console.log(`échec ${m.pid}/${sid} : ${e.statusCode || e.message}`);
        if (e.statusCode === 404 || e.statusCode === 410) await fb('DELETE', `abos/${m.pid}/${sid}`);   // abonnement expiré
      }
    }
    if (m.key) await fb('PUT', `envois/${encodeURIComponent(m.key)}`, Date.now());
  }
  // ménage : oublie les envois de plus de 21 jours
  const limit = Date.now() - 21 * 864e5;
  for (const k in sent) if (sent[k] < limit) await fb('DELETE', `envois/${encodeURIComponent(k)}`);
  console.log(`${now.toString()} · ${msgs.length} message(s) prévu(s), ${count} notification(s) envoyée(s)`);
})().catch(e => { console.error(e); process.exit(1); });
