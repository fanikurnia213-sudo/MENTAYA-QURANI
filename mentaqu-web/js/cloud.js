// Sesi, sinkronisasi, peringkat, dan fungsi guru (port dari Cloud.kt).
import { useState, useEffect } from './vendor/preact-htm.js';
import * as fb from './fb.js';
import { DEFAULTS } from './config.js';
import { mergeRemote } from './progress.js';

const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* penuh */ } }
};
export { LS };

// ---------------- state reaktif ----------------
const listeners = new Set();
export const state = {
  session: LS.get('mq_session'),
  proxy: LS.get('mq_proxy'),
  config: { ...DEFAULTS, ...(LS.get('mq_config') || {}) },
  branding: LS.get('mq_branding') || {},
  sync: { online: navigator.onLine, pending: (LS.get('mq_outbox') || []).length, lastSync: LS.get('mq_lastSync') || 0, error: null, needRelogin: false }
};
export function emit() { listeners.forEach(f => f()); }
export function useStore() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(x => x + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  return state;
}
function setSync(p) { state.sync = { ...state.sync, ...p }; emit(); }

// ---------------- bulan ----------------
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const Months = {
  key(d = new Date()) { return `${d.getFullYear()}_${String(d.getMonth() + 1).padStart(2, '0')}`; },
  keyOf(ms) { return Months.key(new Date(ms)); },
  label(k) { const [y, m] = k.split('_').map(Number); return `${BULAN[(m - 1) || 0]} ${y}`; },
  previous(k) { const [y, m] = k.split('_').map(Number); return Months.key(new Date(y, m - 2, 1)); }
};

// ---------------- token ----------------
let tokenPromise = null;
export function token() {
  if (!tokenPromise) tokenPromise = (async () => {
    const t = LS.get('mq_tokens');
    if (t && t.idToken && Date.now() < t.expiresAt) return t.idToken;
    if (t && t.refreshToken) { const n = await fb.refresh(t.refreshToken, t.email); LS.set('mq_tokens', n); return n.idToken; }
    const n = await fb.signInAnonymously(); LS.set('mq_tokens', n); return n.idToken;
  })().finally(() => { tokenPromise = null; });
  return tokenPromise;
}
const currentUid = () => (LS.get('mq_tokens') || {}).uid || '';
function saveSession(s) { state.session = s; LS.set('mq_session', s); emit(); }

// ---------------- login ----------------
function authMessage(e) {
  const m = (e.message || '') + ' ' + e.status;
  if (e.offline) return 'Tidak ada koneksi internet.';
  if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(m)) return 'Email atau kata sandi salah.';
  if (/WEAK_PASSWORD/.test(m)) return 'Kata sandi minimal 6 karakter.';
  if (/INVALID_EMAIL/.test(m)) return 'Format email tidak valid.';
  if (/EMAIL_EXISTS/.test(m)) return 'Email ini sudah terdaftar.';
  if (/OPERATION_NOT_ALLOWED|ADMIN_ONLY_OPERATION/.test(m)) return 'Metode login belum diaktifkan di Firebase.';
  if (/TOO_MANY_ATTEMPTS/.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa saat.';
  if (/API key not valid|API_KEY_INVALID/.test(m)) return 'API key Firebase tidak valid.';
  return 'Gagal: ' + e.message;
}

export async function loginStudent(nis, pin) {
  const n = nis.trim();
  const proof = await fb.pinHash(n, pin);
  const t = LS.get('mq_tokens');
  if (t && t.email) LS.set('mq_tokens', null); // jangan memakai akun guru
  let tk;
  try { tk = await token(); } catch (e) { throw new Error(authMessage(e)); }
  try {
    await fb.set(tk, `claims/${currentUid()}`, { nis: n, proof, at: new fb.Ts(Date.now()) });
  } catch (e) {
    if (e.denied) throw new Error('NIS atau PIN salah, atau akun belum dibuat/dinonaktifkan guru.');
    if (e.unauthenticated) { LS.set('mq_tokens', null); throw new Error('Sesi kedaluwarsa, silakan coba lagi.'); }
    throw new Error(authMessage(e));
  }
  const st = await fb.get(tk, `students/${n}`);
  if (!st) throw new Error('Data siswa tidak ditemukan');
  saveSession({ role: 'student', nis: n, name: st.displayName || st.name || n, kelas: st.kelas || '', uid: currentUid() });
  state.proxy = null; LS.set('mq_proxy', null);
  setSync({ needRelogin: false, error: null });
  pullAll();
  return state.session;
}

export async function loginAdmin(email, password) {
  let t;
  try { t = await fb.signIn(email.trim(), password); } catch (e) { throw new Error(authMessage(e)); }
  let adm = null;
  try { adm = await fb.get(t.idToken, `admins/${t.uid}`); } catch (e) { if (!e.denied) throw new Error(authMessage(e)); }
  if (!adm) throw new Error('Akun ini bukan guru/admin MENTA-QU.');
  LS.set('mq_tokens', t);
  saveSession({ role: 'admin', nis: '', name: adm.name || email, kelas: '', email: email.trim(), uid: t.uid });
  pullAll();
  return state.session;
}

export async function logout() {
  const s = state.session;
  if (s && s.role === 'student') { try { await fb.del(await token(), `claims/${currentUid()}`); } catch (_) { /* abaikan */ } }
  if (s && s.role === 'admin') LS.set('mq_tokens', null);
  state.proxy = null; LS.set('mq_proxy', null);
  lbCache.clear();
  saveSession(null);
}

export async function updateMyName(display) {
  const s = state.session; if (!s || s.role !== 'student') return;
  const tk = await token();
  await fb.set(tk, `students/${s.nis}`, { displayName: display.trim() }, true);
  await fb.set(tk, `stats/${s.nis}`, { name: display.trim() }, true);
  saveSession({ ...s, name: display.trim() });
  lbCache.clear();
}

// ---------------- siapa yang sedang belajar ----------------
/** Subjek pencatatan: siswa sendiri, siswa yang disimak guru (proxy), atau guru (tidak disinkron). */
export function subject() {
  const s = state.session; if (!s) return null;
  if (s.role === 'admin' && state.proxy) return { id: state.proxy.nis, nis: state.proxy.nis, name: state.proxy.name, kelas: state.proxy.kelas, by: 'guru', sync: true, proxy: true };
  if (s.role === 'student') return { id: s.nis, nis: s.nis, name: s.name, kelas: s.kelas, by: 'siswa', sync: true, proxy: false };
  return { id: 'admin:' + s.uid, nis: '', name: s.name, kelas: '', by: 'guru', sync: false, proxy: false };
}
export async function startProxy(st) {
  state.proxy = { nis: st.nis, name: st.name, kelas: st.kelas }; LS.set('mq_proxy', state.proxy); emit();
  try { await pullProgress(st.nis); } catch (_) { /* tetap lanjut offline */ }
}
export function stopProxy() { state.proxy = null; LS.set('mq_proxy', null); emit(); }

// ---------------- antrean aktivitas (offline-first) ----------------
const outbox = () => LS.get('mq_outbox') || [];
function saveOutbox(l) { LS.set('mq_outbox', l); setSync({ pending: l.length }); }

export function enqueue(subj, p, bd, streak, prog, kn) {
  if (!subj || !subj.sync || !subj.nis) return;
  const at = p.at;
  const body = {
    id: fb.autoId(), month: Months.keyOf(at), day: new Date(at).getDate(),
    kind: p.kind, ref: p.ref, title: p.title, score: p.score ?? null, category: p.category || '',
    verses: p.verses || 0, xp: p.xp || 0, at, pts: bd.total, imp: bd.improvement, firstToday: bd.firstToday,
    mat: bd.materials, streak, by: subj.by, name: subj.name, kelas: subj.kelas, prog, kn
  };
  saveOutbox([...outbox(), { nis: subj.nis, body }]);
  flush();
}

function buildWrites(nis, b) {
  const m = b.month;
  const act = {
    kind: b.kind, ref: b.ref, title: b.title, score: fb.raw(fb.dbl(b.score)), category: b.category,
    verses: b.verses, xp: b.xp, pts: b.pts, by: b.by || 'siswa', createdAt: new fb.Ts(b.at)
  };
  const writes = [{
    update: { name: fb.docName(`students/${nis}/activities/${b.id}`), fields: fb.encodeFields(act) },
    currentDocument: { exists: false }
  }];
  const set = { nis, name: b.name, kelas: b.kelas, lastAt: new fb.Ts(b.at), lastTitle: b.title, lastScore: fb.raw(fb.dbl(b.score)) };
  const fields = fb.encodeFields(set);
  const mask = Object.keys(set);
  if (b.prog && Object.keys(b.prog).length) {
    const pf = {};
    for (const k in b.prog) {
      const sk = k.replace(/:/g, '_');
      pf[sk] = { arrayValue: { values: b.prog[k].map(x => ({ doubleValue: Number(x) })) } };
      mask.push('progress.' + sk);
    }
    fields.progress = { mapValue: { fields: pf } };
  }
  const tr = [];
  const inc = (field, v) => { if (v) tr.push({ fieldPath: field, increment: { integerValue: String(Math.round(v)) } }); };
  inc(`pts_${m}`, b.pts); inc('ptsAll', b.pts); inc(`imp_${m}`, b.imp); inc(`act_${m}`, 1); inc(`ver_${m}`, b.verses);
  if (b.kind === 'HIJAIYAH' || b.kind === 'KATA' || b.kind === 'KUNCI') inc(`hij_${m}`, 1);
  if (b.kn > 0) tr.push({ fieldPath: 'kunci', maximum: { integerValue: String(b.kn) } });
  inc(`mat_${m}`, b.mat);
  if (b.score != null) { tr.push({ fieldPath: `scs_${m}`, increment: { doubleValue: Number(b.score) } }); inc(`scn_${m}`, 1); }
  if (b.firstToday) inc(`dayc_${m}`, 1);
  tr.push({ fieldPath: `days_${m}`, appendMissingElements: { values: [{ integerValue: String(b.day) }] } });
  tr.push({ fieldPath: 'streak', maximum: { integerValue: String(b.streak || 0) } });
  writes.push({ update: { name: fb.docName(`stats/${nis}`), fields }, updateMask: { fieldPaths: mask }, updateTransforms: tr });
  return writes;
}
export const _buildWrites = buildWrites; // untuk pengujian

let flushing = null;
export function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    const s = state.session;
    if (!s || state.sync.needRelogin) return;
    let list = outbox();
    while (list.length) {
      const o = list[0];
      try {
        await fb.commit(await token(), buildWrites(o.nis, o.body));
      } catch (e) {
        if (e instanceof fb.CloudError) {
          if (e.exists) { /* sudah terkirim */ }
          else if (e.unauthenticated) { const t = LS.get('mq_tokens'); if (t) { t.expiresAt = 0; LS.set('mq_tokens', t); } handle(e); return; }
          else { handle(e); return; }
        } else { /* data rusak: buang */ }
      }
      list = outbox().slice(1);
      saveOutbox(list);
    }
    LS.set('mq_lastSync', Date.now());
    lbCache.clear();
    setSync({ lastSync: Date.now(), error: null, online: true });
  })().finally(() => { flushing = null; });
  return flushing;
}
function handle(e) {
  if (e.denied && state.session && state.session.role === 'student') setSync({ needRelogin: true, error: 'PIN diubah atau akun dinonaktifkan guru. Silakan masuk lagi.' });
  else setSync({ error: e.offline ? null : e.message, online: !e.offline });
}
window.addEventListener('online', () => { setSync({ online: true }); flush(); });
window.addEventListener('offline', () => setSync({ online: false }));

// ---------------- tarik data ----------------
export async function pullAll() {
  try { await pullConfig(); } catch (e) { handle(e); }
  const subj = subject();
  if (subj && subj.sync) { try { await pullProgress(subj.nis); } catch (_) { /* offline */ } }
  flush();
}

export async function pullProgress(nis) {
  const d = await fb.get(await token(), `stats/${nis}`);
  if (d) mergeRemote(nis, d);
  emit();
  return d;
}

export async function pullConfig() {
  const tk = await token();
  const c = await fb.get(tk, 'config/app');
  if (!c) return;
  try {
    const o = JSON.parse(c.json || '{}');
    const keep = ['appName', 'appTagline', 'institution', 'dailyPointCap', 'thSangatBaik', 'thBaik', 'thCukup', 'wMatch', 'wPron', 'wFluency'];
    const cfg = { ...DEFAULTS };
    keep.forEach(k => { if (o[k] !== undefined && o[k] !== '') cfg[k] = o[k]; });
    state.config = cfg; LS.set('mq_config', cfg);
  } catch (_) { /* abaikan */ }
  const ver = c.brandingVersion || 0;
  if (ver > (state.branding.version || 0)) {
    const b = { version: ver };
    for (const doc of ['logo1', 'logo2', 'background']) {
      try {
        const d = await fb.get(tk, `branding/${doc}`);
        if (d && d.data && d.data.bytes) b[doc] = 'data:image/png;base64,' + d.data.bytes;
      } catch (_) { /* abaikan */ }
    }
    state.branding = b; LS.set('mq_branding', b);
  }
  emit();
}

// ---------------- peringkat ----------------
const lbCache = new Map();
export const field = (cat, month) => cat === 'konsisten' ? `dayc_${month}` : cat === 'berkembang' ? `imp_${month}` : `pts_${month}`;
export async function leaderboard(cat, month = Months.key(), limit = 10, force = false) {
  const key = `${cat}:${month}:${limit}`;
  const c = lbCache.get(key);
  if (!force && c && Date.now() - c.at < 5 * 60000) return c.rows;
  const f = field(cat, month);
  const rows = (await fb.query(await token(), 'stats', { orderBy: f, limit })).map(d => ({
    nis: d.id, name: d.data.name || '', kelas: d.data.kelas || '', value: d.data[f] || 0,
    pts: d.data[`pts_${month}`] || 0, days: d.data[`dayc_${month}`] || 0, imp: d.data[`imp_${month}`] || 0, lastAt: d.data.lastAt || 0
  }));
  lbCache.set(key, { at: Date.now(), rows });
  return rows;
}
export const clearLeaderboardCache = () => lbCache.clear();

export function toStat(nis, d, m = Months.key()) {
  const n = d[`scn_${m}`] || 0;
  return {
    nis, name: d.name || '', kelas: d.kelas || '', lastAt: d.lastAt || 0, lastTitle: d.lastTitle || '', lastScore: d.lastScore ?? null,
    pts: d[`pts_${m}`] || 0, days: d[`dayc_${m}`] || 0, imp: d[`imp_${m}`] || 0, act: d[`act_${m}`] || 0, ver: d[`ver_${m}`] || 0,
    hij: d[`hij_${m}`] || 0, mat: d[`mat_${m}`] || 0, avg: n > 0 ? (d[`scs_${m}`] || 0) / n : null, streak: d.streak || 0,
    ptsAll: d.ptsAll || 0, kunci: d.kunci || 0
  };
}
export async function myStat(nis) { const d = await fb.get(await token(), `stats/${nis}`); return d ? toStat(nis, d) : null; }
export async function reward(month) {
  const d = await fb.get(await token(), `rewards/${month}`);
  if (!d) return null;
  return { month, title: d.title || '', note: d.note || '', winners: (d.winners || []).map(w => ({ ...w })), publishedAt: d.publishedAt || 0 };
}

// ================= GURU / ADMIN =================
export async function classes() {
  const d = await fb.get(await token(), 'config/classes');
  return ((d && d.list) || []).slice().sort();
}
async function addClasses(names) {
  const cur = new Set(await classes());
  const before = cur.size;
  names.filter(x => x && x.trim()).forEach(x => cur.add(x));
  if (cur.size !== before) await fb.set(await token(), 'config/classes', { list: [...cur].sort() });
}
export async function students(kelas) {
  const tk = await token();
  const opt = kelas ? { where: [['kelas', 'EQUAL', kelas]], limit: 500 } : { limit: 2000 };
  const [docs, pins] = await Promise.all([fb.query(tk, 'students', opt), fb.query(tk, 'pins', opt)]);
  const pinMap = Object.fromEntries(pins.map(p => [p.id, p.data.pin || '']));
  return docs.map(d => ({ nis: d.id, name: d.data.name || '', kelas: d.data.kelas || '', gender: d.data.gender || '', active: d.data.active !== false, pin: pinMap[d.id] || '' }))
    .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.name.localeCompare(b.name));
}
export async function student(nis) {
  const tk = await token();
  const d = await fb.get(tk, `students/${nis}`); if (!d) return null;
  let pin = ''; try { pin = (await fb.get(tk, `pins/${nis}`))?.pin || ''; } catch (_) { /* abaikan */ }
  return { nis, name: d.name || '', kelas: d.kelas || '', gender: d.gender || '', active: d.active !== false, pin };
}
export async function statOf(nis) { const d = await fb.get(await token(), `stats/${nis}`); return d ? toStat(nis, d) : null; }

async function studentWrites(s, pin, isNew) {
  const data = { nis: s.nis, name: s.name, kelas: s.kelas, gender: s.gender, active: s.active };
  if (pin != null) data.pinHash = await fb.pinHash(s.nis, pin);
  if (isNew) data.createdAt = new fb.Ts(Date.now());
  const out = [{ update: { name: fb.docName(`students/${s.nis}`), fields: fb.encodeFields(data) }, updateMask: { fieldPaths: Object.keys(data) } }];
  if (pin != null) out.push({ update: { name: fb.docName(`pins/${s.nis}`), fields: fb.encodeFields({ pin, kelas: s.kelas, name: s.name }) } });
  else out.push({ update: { name: fb.docName(`pins/${s.nis}`), fields: fb.encodeFields({ kelas: s.kelas, name: s.name }) }, updateMask: { fieldPaths: ['kelas', 'name'] } });
  out.push({ update: { name: fb.docName(`stats/${s.nis}`), fields: fb.encodeFields({ nis: s.nis, name: s.name, kelas: s.kelas }) }, updateMask: { fieldPaths: ['nis', 'name', 'kelas'] } });
  return out;
}
export async function saveStudent(s, pin, isNew) {
  await fb.commit(await token(), await studentWrites(s, pin, isNew));
  await addClasses([s.kelas]);
}
export async function importStudents(list, onProgress) {
  let done = 0;
  for (let i = 0; i < list.length; i += 150) {
    const chunk = list.slice(i, i + 150);
    const w = [];
    for (const [s, pin] of chunk) w.push(...await studentWrites(s, pin, true));
    await fb.commit(await token(), w);
    done += chunk.length; onProgress && onProgress(done);
  }
  await addClasses([...new Set(list.map(x => x[0].kelas))]);
}
export async function deleteStudent(nis) {
  const tk = await token();
  for (;;) {
    const acts = await fb.query(tk, 'activities', { parent: `students/${nis}`, limit: 200 });
    if (!acts.length) break;
    await fb.commit(tk, acts.map(a => ({ delete: fb.docName(a.path) })));
    if (acts.length < 200) break;
  }
  await fb.commit(tk, [`students/${nis}`, `pins/${nis}`, `stats/${nis}`].map(p => ({ delete: fb.docName(p) })));
}
export async function monitor(limit = 80) {
  return (await fb.query(await token(), 'stats', { orderBy: 'lastAt', limit })).map(d => toStat(d.id, d.data));
}
export async function statsByClass(kelas) {
  return (await fb.query(await token(), 'stats', { where: [['kelas', 'EQUAL', kelas]], limit: 500 })).map(d => toStat(d.id, d.data));
}
export async function activities(nis, limit = 40) {
  return (await fb.query(await token(), 'activities', { parent: `students/${nis}`, orderBy: 'createdAt', limit })).map(d => ({
    title: d.data.title || '', kind: d.data.kind || '', score: d.data.score ?? null, category: d.data.category || '', pts: d.data.pts || 0, by: d.data.by || '', at: d.data.createdAt || 0
  }));
}
export async function admins() {
  return (await fb.query(await token(), 'admins', { limit: 50 })).map(d => ({ uid: d.id, name: d.data.name || '', email: d.data.email || '' }));
}
export async function addAdmin(name, email, password) {
  let t;
  try { t = await fb.signUp(email.trim(), password); } catch (e) { throw new Error(authMessage(e)); }
  await fb.set(await token(), `admins/${t.uid}`, { name: name.trim(), email: email.trim(), createdAt: new fb.Ts(Date.now()) });
}
export async function changeMyPassword(pw) {
  const t = LS.get('mq_tokens'); if (!t) throw new Error('Belum masuk');
  try { await fb.changePassword(await token(), pw); } catch (e) { throw new Error(authMessage(e)); }
}
export function newPin() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + (a[0] % 900000)); }
