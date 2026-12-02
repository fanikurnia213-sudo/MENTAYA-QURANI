// Penyimpanan kemajuan per siswa + perhitungan poin (port dari Progress.kt).
// Penguasaan (mastery) juga disimpan di server (stats/{nis}.progress) agar ikut pindah HP.
import * as K from './kunci.js';
import { state, enqueue, subject, emit } from './cloud.js';

const DAY = 86400000;
const keyOf = id => 'mq_prog_' + id;
const blank = () => ({ mastery: {}, practices: [], days: [] });

export function load(id) {
  try { const v = JSON.parse(localStorage.getItem(keyOf(id)) || 'null'); return v ? { ...blank(), ...v } : blank(); } catch (_) { return blank(); }
}
function save(id, p) {
  if (p.practices.length > 400) p.practices = p.practices.slice(-400);
  try { localStorage.setItem(keyOf(id), JSON.stringify(p)); } catch (_) { /* memori browser penuh */ }
}
export const dayStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const epochDay = ms => Math.floor(dayStart(new Date(ms)) / DAY);

/** Menggabungkan data dari server (stats/{nis}) ke penyimpanan lokal. */
export function mergeRemote(nis, d) {
  const p = load(nis);
  const prog = d.progress || {};
  for (const sk in prog) {
    const k = sk.replace(/_/g, ':');
    const r = prog[sk]; if (!Array.isArray(r) || r.length < 4) continue;
    const l = p.mastery[k];
    if (!l) p.mastery[k] = r.map(Number);
    else p.mastery[k] = [Math.max(l[0], r[0]), (r[3] > l[3] ? r : l)[1], Math.max(l[2], r[2]), Math.max(l[3], r[3])];
  }
  // hari aktif dari server (bulan ini & bulan lalu) untuk menghitung beruntun
  const days = new Set(p.days);
  for (const f in d) {
    const m = /^days_(\d{4})_(\d{2})$/.exec(f);
    if (!m || !Array.isArray(d[f])) continue;
    for (const day of d[f]) days.add(epochDay(new Date(+m[1], +m[2] - 1, +day).getTime()));
  }
  p.days = [...days].sort((a, b) => a - b).slice(-120);
  save(nis, p);
}

export function streakOf(p) {
  const days = new Set(p.days);
  const today = epochDay(Date.now());
  let expect = days.has(today) ? today : today - 1, n = 0;
  while (days.has(expect)) { n++; expect--; }
  return n;
}

export function level(xp) {
  const TITLES = ["Mubtadi' (Pemula)", 'Penuntut Ilmu', 'Pembaca Tekun', 'Pembaca Lancar', 'Qari Muda', "Sahabat Al-Qur'an", "Teladan Al-Qur'an"];
  let n = 1; while (60 * n * n <= xp) n++;
  return { level: n, title: TITLES[Math.min(n - 1, TITLES.length - 1)], xp, floor: 60 * (n - 1) * (n - 1), next: 60 * n * n };
}

export function category(score) {
  const c = state.config;
  if (score == null) return 'Belum dapat dinilai';
  if (score >= c.thSangatBaik) return 'Sangat Baik';
  if (score >= c.thBaik) return 'Baik';
  if (score >= c.thCukup) return 'Cukup';
  return 'Perlu Latihan';
}

/** Data kemajuan subjek yang sedang aktif (siswa sendiri / siswa yang disimak guru). */
export function current() { const s = subject(); return s ? load(s.id) : blank(); }

/**
 * Menyimpan latihan, memperbarui penguasaan, menghitung poin peringkat, lalu mengirim ke server.
 * practice: { kind, ref, title, score, assessor, xp, verses, dur, note }
 * keys: [[key, score], ...]
 */
export function record(practice, keys) {
  const subj = subject();
  if (!subj) return { total: 0 };
  const p = load(subj.id);
  const now = Date.now(), today = dayStart();
  const before = Object.fromEntries(keys.map(([k]) => [k, p.mastery[k]]));
  const todays = p.practices.filter(x => x.at >= today);
  const firstToday = todays.filter(x => x.kind !== 'BONUS').length === 0;
  const yesterday = epochDay(now) - 1;
  const s0 = streakOf(p);
  const streakNow = firstToday ? (p.days.includes(yesterday) ? s0 + 1 : 1) : s0;

  const consistency = firstToday ? 10 + Math.min(14, 2 * (streakNow - 1)) : 0;
  const activity = practice.kind === 'QURAN' ? Math.min(10, Math.max(1, practice.verses || 0)) : (practice.kind === 'KUIS' || practice.kind === 'FIKIH') ? 2 : 1;
  let mastered = 0, materials = 0, stageUps = 0;
  const isPlacement = (practice.ref || '').startsWith('kn:peta');
  for (const [k, sc] of keys) {
    const prev = before[k] ? before[k][0] : -1;
    if (k.startsWith('t:') || k.startsWith('f:')) { if (prev < 80 && sc >= 80) { mastered += 15; materials++; } }
    else if (k.startsWith('m:')) { if (prev < 0) { mastered += 5; materials++; } }
    else if (k.startsWith('kn:') && k.endsWith(':lulus')) {
      if (!isPlacement && prev < K.PASS && sc >= K.PASS) { mastered += k === K.keyPassed(K.SHOLAT) ? 30 : 15; materials++; stageUps++; }
    }
    else if (k.startsWith('kn:14:b:')) { if (prev < K.PASS && sc >= K.PASS) mastered += 3; }
    else if (k.startsWith('kn:')) { /* latihan/muraja'ah/pemetaan: poin aktivitas saja */ }
    else if (prev < 70 && sc >= 70) mastered += 2;
  }
  mastered = Math.min(mastered, 40);
  const prevScores = keys.map(([k]) => before[k]).filter(Boolean).map(x => x[1]);
  let gain = 0;
  if (practice.score != null && prevScores.length) {
    const g = practice.score - prevScores.reduce((a, b) => a + b, 0) / prevScores.length;
    if (g > 0) gain = Math.min(10, Math.floor(g / 2));
  }
  const improvement = Math.min(20, gain + 10 * stageUps);
  const usedToday = todays.reduce((a, x) => a + (x.lb || 0), 0);
  const raw = consistency + activity + mastered + improvement;
  const total = Math.max(0, Math.min(raw, (state.config.dailyPointCap || 80) - usedToday));

  const rec = {
    id: now + '-' + Math.random().toString(36).slice(2, 7), at: now, kind: practice.kind, ref: practice.ref, title: practice.title,
    score: practice.score ?? null, category: practice.category || category(practice.score), assessor: practice.assessor || '',
    xp: practice.xp || 0, verses: practice.verses || 0, dur: practice.dur || 0, note: practice.note || '', lb: total
  };
  p.practices.push(rec);
  const prog = {};
  for (const [k, sc] of keys) {
    const old = p.mastery[k];
    p.mastery[k] = [Math.max(old ? old[0] : 0, sc), sc, (old ? old[2] : 0) + 1, now];
    prog[k] = p.mastery[k];
  }
  const ed = epochDay(now); if (!p.days.includes(ed)) p.days.push(ed);
  save(subj.id, p);

  const bd = { total, consistency, activity, mastered, improvement, firstToday, materials };
  enqueue(subj, rec, bd, streakNow, prog, K.passedLevel(p.mastery));
  emit();
  return bd;
}

export function describe(bd) {
  return [bd.consistency && `hadir & konsisten +${bd.consistency}`, bd.activity && `latihan +${bd.activity}`,
    bd.mastered && `materi dikuasai +${bd.mastered}`, bd.improvement && `perkembangan +${bd.improvement}`].filter(Boolean).join(' • ');
}
