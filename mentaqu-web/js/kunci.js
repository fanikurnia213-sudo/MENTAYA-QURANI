// METODE KUNCI — logika inti (port dari Kunci.kt yang sudah diuji terhadap seluruh teks mushaf)
import { STAGES, GATES } from './stages.js';

export { STAGES };
export const SHOLAT = 14, LAST = 14, PASS = 80;
export const KEY_MAP = 'kn:peta';
export const keyPassed = n => `kn:${n}:lulus`;
export const keyPractice = n => `kn:${n}:latih`;
export const keyReview = n => `kn:${n}:ulang`;
export const keySholat = item => `kn:14:b:${item}`;
export const REVIEW_DAYS = [1, 3, 7, 14, 30];

export const FATHAH = 'َ', KASRAH = 'ِ', DAMMAH = 'ُ', SHADDA = 'ّ', SUKUN = 'ۡ';
const FATHATAN = 'ً', KASRATAN = 'ٍ', DAMMATAN = 'ٌ';

export const LETTER_STAGE = new Map();
GATES.forEach((g, i) => [...g].forEach(c => LETTER_STAGE.set(c, i + 1)));

export const stage = n => STAGES[Math.min(Math.max(n, 1), STAGES.length) - 1];
export const lettersUpTo = n => [...GATES.slice(0, Math.min(Math.max(n, 1), 7)).join('')];

// ---------------- klasifikasi tingkat baca ----------------
const TANWIN = new Set(['ً', 'ٌ', 'ٍ', 'ٗ', 'ٖ', 'ٞ']);
const SUKUNS = new Set(['ۡ', 'ْ']);
const MAD_MARKS = new Set(['ٰ', 'ٓ', 'ۥ', 'ۦ', 'ۧ', 'ۤ']);
const SPECIAL = new Set(['ۢ', 'ۭ', '۠', 'ٔ', 'ٕ', 'ٜ', 'ۨ']);
const WAQF = new Set(['ۚ', 'ۖ', 'ۗ', 'ۘ', 'ۙ', 'ۛ', 'ۜ', '۞', '۩', '۬']);
const HAMZA_FORMS = new Set(['إ', 'ؤ', 'ئ', 'ء', 'ة']);
const MAD_LETTERS = new Set(['ا', 'و', 'ي', 'ى']);
const TATWEEL = 'ـ', WASLA = 'ٱ';

export const clean = w => [...w].filter(c => !WAQF.has(c)).join('');
const isBase = c => LETTER_STAGE.has(c) || HAMZA_FORMS.has(c) || MAD_LETTERS.has(c) || c === WASLA;

/** Memecah kata menjadi unit huruf + tanda baca (langkah Urai). */
export function units(word) {
  const out = [];
  for (const c of clean(word)) {
    if (c === TATWEEL) continue;
    if (isBase(c) || !out.length) out.push(c); else out[out.length - 1] += c;
  }
  return out;
}

/** Tingkat baca (1..13) sebuah kata mushaf; 99 = tidak dikenali. */
export function need(word) {
  const bases = [], marks = [];
  for (const c of clean(word)) {
    if (c === TATWEEL) continue;
    if (isBase(c)) { bases.push(c); marks.push(new Set()); }
    else if (bases.length) marks[marks.length - 1].add(c);
    else return 99;
  }
  if (!bases.length) return 99;
  let level = 0, prevTanwin = false;
  for (let i = 0; i < bases.length; i++) {
    const c = bases[i], m = marks[i], arr = [...m];
    let n;
    if (c === WASLA) n = 13;
    else if (arr.some(x => SPECIAL.has(x))) n = 13;
    else if (!m.size) n = ((c === 'ا' || c === 'ى') && prevTanwin) ? 9 : (MAD_LETTERS.has(c) && i > 0) ? 12 : 13;
    else if (arr.some(x => MAD_MARKS.has(x))) n = 12;
    else if (m.has(SHADDA)) n = 11;
    else if (arr.some(x => SUKUNS.has(x))) n = i > 0 ? 10 : 13;
    else if (arr.some(x => TANWIN.has(x))) n = 9;
    else if (m.size === 1 && m.has(FATHAH)) n = LETTER_STAGE.get(c) ?? 8;
    else if (arr.every(x => x === FATHAH || x === KASRAH || x === DAMMAH)) n = 8;
    else n = 13;
    if (HAMZA_FORMS.has(c) && n < 8) n = 8;
    prevTanwin = arr.some(x => TANWIN.has(x));
    if (n > level) level = n;
  }
  return level;
}

// ---------------- indeks Al-Qur'an ----------------
let cachedIndex = null;
export const getCachedIndex = () => cachedIndex;

export function buildIndex(quran) {
  if (cachedIndex) return cachedIndex;
  const counts = new Array(14).fill(0);
  const words = new Map();
  let total = 0;
  for (const s of quran) s.v.forEach((v, k) => {
    for (const raw of v[0].split(' ')) {
      if (!raw.trim()) continue;
      const w = clean(raw);
      if (!w.trim()) continue;
      const lv = need(w);
      if (lv < 1 || lv > 13) continue;
      total++; counts[lv]++;
      const e = words.get(w);
      if (e) e.count++; else words.set(w, { word: w, level: lv, count: 1, surah: s.n, ayah: k + 1 });
    }
  });
  const byLevel = {};
  for (const q of words.values()) (byLevel[q.level] ||= []).push(q);
  for (const k in byLevel) byLevel[k].sort((a, b) => b.count - a.count);
  const fatihahLevels = quran[0].v.flatMap(v => v[0].split(' ').filter(x => x.trim()).map(need));
  cachedIndex = {
    total, counts, byLevel, fatihahLevels,
    percent(level) {
      if (!total || level <= 0) return 0;
      let n = 0; for (let l = 1; l <= Math.min(level, 13); l++) n += counts[l];
      return n * 100 / total;
    },
    fatihahReadable(level) { return fatihahLevels.filter(x => x <= level).length; }
  };
  return cachedIndex;
}

// ---------------- kemajuan siswa ----------------
// mastery: { key: [best, last, attempts, updatedAt] }
const best = (m, k) => (m[k] ? m[k][0] : 0);
export const isPassed = (m, n) => best(m, keyPassed(n)) >= PASS;
export function passedLevel(m) { let n = 0; while (n < LAST && isPassed(m, n + 1)) n++; return n; }
export function currentStage(m) {
  const mapped = m[KEY_MAP] ? Math.round(m[KEY_MAP][1]) : 0;
  return Math.min(Math.max(Math.max(passedLevel(m) + 1, mapped), 1), LAST);
}
export function dueReviews(m, now = Date.now()) {
  const out = [];
  for (let n = 1; n <= 13; n++) {
    const p = m[keyPassed(n)];
    if (!p || p[0] < PASS) continue;
    const rv = m[keyReview(n)];
    const last = Math.max(p[3] || 0, rv ? rv[3] || 0 : 0);
    const step = REVIEW_DAYS[Math.min(rv ? rv[2] : 0, REVIEW_DAYS.length - 1)];
    if (now - last >= step * 86400000) out.push(n);
  }
  return out;
}

// ---------------- pembuat butir latihan ----------------
export function rng(seed) { // mulberry32
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const ALL = [...GATES.join('')];
const NO_SUKUN = new Set(['أ']);
const SYAMSIYAH = [...'تثدذرزسشصضطظلن'];
const QAMARIYAH = [...'أبجحخعغفقكموهي'];
const VOWELS = [FATHAH, KASRAH, DAMMAH];
const MAD_OF = { [FATHAH]: 'ا', [KASRAH]: 'ي', [DAMMAH]: 'و' };
const pick = (r, l) => l[Math.floor(r() * l.length)];
const int = (r, n) => Math.floor(r() * n);
const vowel = r => VOWELS[int(r, 3)];
const shuffle = (r, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function generate(n, r) {
  if (n <= 7) {
    const learned = lettersUpTo(n), fresh = [...GATES[n - 1]];
    const len = 2 + int(r, 2), pos = int(r, len);
    let s = ''; for (let i = 0; i < len; i++) s += (i === pos ? pick(r, fresh) : pick(r, learned)) + FATHAH;
    return s;
  }
  if (n === 8) {
    const len = 2 + int(r, 2); const v = Array.from({ length: len }, () => vowel(r));
    if (v.every(x => x === FATHAH)) v[int(r, len)] = r() < 0.5 ? KASRAH : DAMMAH;
    return v.map(x => pick(r, ALL) + x).join('');
  }
  if (n === 9) {
    let head = ''; const k = 1 + int(r, 2); for (let i = 0; i < k; i++) head += pick(r, ALL) + vowel(r);
    const last = pick(r, ALL); const t = int(r, 3);
    return head + (t === 0 ? last + FATHATAN + (last === 'أ' ? '' : 'ا') : t === 1 ? last + KASRATAN : last + DAMMATAN);
  }
  if (n === 10) {
    const sk = pick(r, ALL.filter(c => !NO_SUKUN.has(c)));
    const a = pick(r, ALL) + vowel(r);
    const tail = r() < 0.5 ? pick(r, ALL) + vowel(r) : '';
    return a + sk + SUKUN + tail;
  }
  if (n === 11) {
    const a = pick(r, ALL) + vowel(r);
    const d = pick(r, ALL.filter(c => !NO_SUKUN.has(c))) + SHADDA + vowel(r);
    const tail = r() < 0.5 ? pick(r, ALL) + vowel(r) : '';
    return a + d + tail;
  }
  if (n === 12) {
    const v = vowel(r); const first = pick(r, ALL.filter(c => c !== 'و' && c !== 'ي' && c !== 'أ'));
    return first + v + MAD_OF[v] + pick(r, ALL) + vowel(r);
  }
  return r() < 0.5
    ? 'ٱلۡ' + pick(r, QAMARIYAH) + vowel(r) + pick(r, ALL) + FATHAH + pick(r, ALL) + DAMMAH
    : 'ٱل' + pick(r, SYAMSIYAH) + SHADDA + FATHAH + pick(r, ALL) + FATHAH + pick(r, ALL) + DAMMAH;
}

const KEYWORDS = new Set(STAGES.flatMap(s => s.words.map(w => w.w)));
export function quranWords(idx, n, limit = 60) {
  const l = idx?.byLevel?.[Math.min(Math.max(n, 1), 13)] || [];
  return l.filter(q => q.word.length <= 12).slice(0, limit);
}
const fromQ = q => ({ text: q.word, level: q.level, surah: q.surah, ayah: q.ayah });
const gen = (n, r) => ({ text: generate(n, r), level: n, surah: 0, ayah: 0 });

export function drill(n, count, idx, r) {
  const st = Math.min(Math.max(n, 1), 13);
  const q = shuffle(r, quranWords(idx, st)).slice(0, Math.floor(count / 2)).map(fromQ);
  const g = Array.from({ length: count - q.length }, () => gen(st, r));
  return shuffle(r, [...q, ...g]);
}

export function exam(n, idx, r) {
  const st = Math.min(Math.max(n, 1), 13);
  const reviewCount = st === 1 ? 0 : 3;
  const pool = shuffle(r, quranWords(idx, st).filter(q => !KEYWORDS.has(q.word)));
  const cur = pool.slice(0, 3).map(fromQ);
  const g = Array.from({ length: 10 - reviewCount - cur.length }, () => gen(st, r));
  const review = Array.from({ length: reviewCount }, () => {
    const past = 1 + int(r, st - 1);
    const qs = quranWords(idx, past);
    return qs.length && r() < 0.5 ? fromQ(pick(r, qs)) : gen(past, r);
  });
  return [...shuffle(r, [...cur, ...g]), ...review];
}

export const CHECKPOINTS = [7, 8, 9, 10, 11, 12, 13];
export function placementItems(idx, r) {
  return CHECKPOINTS.map(cp => {
    const pool = cp === 7 ? [4, 5, 6, 7].flatMap(l => quranWords(idx, l, 30)) : quranWords(idx, cp, 40);
    const picked = shuffle(r, pool.filter(q => !KEYWORDS.has(q.word))).slice(0, 2).map(fromQ);
    while (picked.length < 2) picked.push(gen(cp, r));
    return { cp, items: picked };
  });
}
export function placementStart(ok) {
  for (let i = 0; i < CHECKPOINTS.length; i++) {
    if (i >= ok.length || ok[i] < 2) return CHECKPOINTS[i] === 7 ? 1 : CHECKPOINTS[i];
  }
  return SHOLAT;
}

// ---------------- bantuan tampilan ----------------
const NAMES = { 'ا': 'Alif', 'ب': 'Ba', 'ت': 'Ta', 'ث': 'Tsa', 'ج': 'Jim', 'ح': 'Ḥa', 'خ': 'Kha', 'د': 'Dal', 'ذ': 'Dzal', 'ر': 'Ra', 'ز': 'Zai', 'س': 'Sin', 'ش': 'Syin', 'ص': 'Ṣad', 'ض': 'Ḍad', 'ط': 'Ṭa', 'ظ': 'Ẓa', 'ع': "'Ain", 'غ': 'Ghain', 'ف': 'Fa', 'ق': 'Qaf', 'ك': 'Kaf', 'ل': 'Lam', 'م': 'Mim', 'ن': 'Nun', 'و': 'Wau', 'ه': 'Ha', 'ي': 'Ya' };
const LATIN = { 'ب': 'b', 'ت': 't', 'ث': 'ts', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh', 'د': 'd', 'ذ': 'dz', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sy', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': "'", 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'و': 'w', 'ه': 'h', 'ي': 'y', 'ة': 't' };
export function letterName(u) {
  const c = u[0];
  if (c === 'ٱ') return 'Alif washal';
  if ('أإءؤئ'.includes(c)) return 'Hamzah';
  if (c === 'ى') return 'Alif';
  if (c === 'ة') return 'Ta marbutah';
  return NAMES[c] || '';
}
export function latin(u) {
  const c = u[0];
  const base = 'أإءؤئا'.includes(c) ? '' : (LATIN[c] || '');
  let v = '';
  if (u.includes('ً') || u.includes('ٗ')) v = 'an';
  else if (u.includes('ٍ') || u.includes('ٖ')) v = 'in';
  else if (u.includes('ٌ') || u.includes('ٞ')) v = 'un';
  else if (u.includes(FATHAH)) v = 'a';
  else if (u.includes(KASRAH)) v = 'i';
  else if (u.includes(DAMMAH)) v = 'u';
  if (!v && (c === 'ا' || c === 'ى')) return '';
  return base + v;
}
export function focus(n, u, newLetters) {
  const c = u[0];
  if (n <= 7) return newLetters.includes(c);
  if (n === 8) return u.includes(KASRAH) || u.includes(DAMMAH);
  if (n === 9) return [...u].some(x => TANWIN.has(x));
  if (n === 10) return u.includes('ۡ') || u.includes('ْ');
  if (n === 11) return u.includes(SHADDA);
  if (n === 12) return (u.length === 1 && 'اويى'.includes(c)) || [...u].some(x => 'ٰٓۥۦ'.includes(x));
  return c === 'ٱ' || u.startsWith('ل') || u.includes(SHADDA);
}
export function hurufNama(c) { return c === 'أ' ? 'Alif (hamzah)' : (NAMES[c] || ''); }
