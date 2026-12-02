// Pencocokan hasil pengenal suara dengan teks ayat (port dari ArabicMatcher.kt).
// Mengukur KESESUAIAN BACAAN dengan teks — bukan makhraj/tajwid.

export function normalize(word, daggerAsAlif = false) {
  let w = word.replace(/ـ/g, '');
  if (daggerAsAlif) w = w.replace(/[وى]ٰ/g, 'ا').replace(/ٰ/g, 'ا');
  let out = '';
  for (const ch of w) {
    const o = ch.codePointAt(0);
    if ((o >= 0x064B && o <= 0x065F) || o === 0x0670 || (o >= 0x06D6 && o <= 0x06ED)) continue;
    let c = ch;
    if ('ٱأإآ'.includes(ch)) c = 'ا';
    else if (ch === 'ى') c = 'ي';
    else if (ch === 'ة') c = 'ه';
    else if (ch === 'ؤ') c = 'و';
    else if (ch === 'ئ') c = 'ي';
    else if (ch === 'ء') continue;
    const cc = c.codePointAt(0);
    if (cc >= 0x0621 && cc <= 0x064A) out += c;
  }
  return out;
}
export const words = text => text.split(/\s+/).map(x => x.trim()).filter(x => normalize(x).length);

function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export function similarity(ref, heard) {
  const h = normalize(heard);
  let best = 0;
  for (const v of new Set([normalize(ref), normalize(ref, true)])) {
    if (!v.length && !h.length) return 1;
    best = Math.max(best, 1 - lev(v, h) / Math.max(v.length, h.length, 1));
  }
  return best;
}
const status = s => s >= 0.85 ? 'TEPAT' : s >= 0.5 ? 'KURANG' : 'SALAH';

/** refWords: [[kata, nomorAyat], ...] */
export function assess(refWords, heardText, speakingMs, segments, cfg) {
  const hyp = words(heardText);
  const n = refWords.length, m = hyp.length;
  const sim = refWords.map(([r]) => hyp.map(h => similarity(r, h)));
  const sim2 = refWords.map(([r]) => hyp.map((h, j) => j + 1 < m ? similarity(r, h + hyp[j + 1]) : 0));
  const d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const back = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) { d[i][0] = i; back[i][0] = 2; }
  for (let j = 1; j <= m; j++) { d[0][j] = j; back[0][j] = 3; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    let best = d[i - 1][j - 1] + (1 - sim[i - 1][j - 1]) * 1.6, b = 1;
    if (d[i - 1][j] + 1 < best) { best = d[i - 1][j] + 1; b = 2; }
    if (d[i][j - 1] + 1 < best) { best = d[i][j - 1] + 1; b = 3; }
    if (j >= 2) { const s2 = d[i - 1][j - 2] + (1 - sim2[i - 1][j - 2]) * 1.6 + 0.2; if (s2 < best) { best = s2; b = 4; } }
    d[i][j] = best; back[i][j] = b;
  }
  const res = [], extrasIdx = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const b = i === 0 ? 3 : j === 0 ? 2 : back[i][j];
    if (b === 1) { const s = sim[i - 1][j - 1]; res.push({ ref: refWords[i - 1][0], heard: hyp[j - 1], sim: s, status: status(s), verse: refWords[i - 1][1] }); i--; j--; }
    else if (b === 4) { const s = sim2[i - 1][j - 2]; res.push({ ref: refWords[i - 1][0], heard: hyp[j - 2] + ' ' + hyp[j - 1], sim: s, status: status(s), verse: refWords[i - 1][1] }); i--; j -= 2; }
    else if (b === 2) { res.push({ ref: refWords[i - 1][0], heard: null, sim: 0, status: 'TERLEWAT', verse: refWords[i - 1][1] }); i--; }
    else { extrasIdx.push([j - 1, i]); j--; }
  }
  res.reverse(); extrasIdx.reverse();
  const extras = extrasIdx.map(([hj, ri]) => {
    const near = [refWords[ri - 1]?.[0], refWords[ri]?.[0]].filter(Boolean);
    return { heard: hyp[hj], repetition: near.some(x => similarity(x, hyp[hj]) >= 0.8) };
  });
  let tail = 0; for (let k = res.length - 1; k >= 0 && res[k].status === 'TERLEWAT'; k--) tail++;
  const total = Math.max(n, 1);
  const ok = res.filter(r => r.status === 'TEPAT').length, weak = res.filter(r => r.status === 'KURANG').length;
  const match = (ok + 0.5 * weak) * 100 / total;
  const spoken = res.filter(r => r.status !== 'TERLEWAT');
  const pron = spoken.length ? spoken.reduce((a, r) => a + r.sim, 0) / spoken.length * 100 : null;
  const repeats = extras.filter(e => e.repetition).length;
  let fluency = null;
  if (m > 0 && speakingMs > 0) {
    const wpm = m / (speakingMs / 60000);
    let f = 100;
    if (wpm < 25) f -= (25 - wpm) * 1.5;
    f -= repeats * 6;
    f -= Math.max(0, segments - 1 - Math.floor(n / 12)) * 4;
    fluency = Math.min(100, Math.max(0, f));
  }
  const parts = [[match, cfg.wMatch], pron != null && [pron, cfg.wPron], fluency != null && [fluency, cfg.wFluency]].filter(x => x && x[1] > 0);
  const overall = m === 0 ? 0 : !parts.length ? match : parts.reduce((a, [v, w]) => a + v * w, 0) / parts.reduce((a, [, w]) => a + w, 0);
  const rec = [];
  const missedMid = res.filter(r => r.status === 'TERLEWAT').length - tail;
  if (m === 0) rec.push('Suara belum terdengar. Dekatkan HP, baca dengan suara jelas, lalu coba lagi.');
  if (tail > 0 && m > 0) rec.push(`Bacaan berhenti sebelum selesai (${tail} kata terakhir belum dibaca).`);
  if (missedMid > 0) rec.push(`Ada ${missedMid} kata yang terlewat. Perhatikan setiap kata saat membaca.`);
  if (weak > 0) rec.push('Ulangi kata yang ditandai kuning/merah sambil mendengarkan murattal, lalu baca perlahan.');
  if (repeats > 0) rec.push(`Terdeteksi ${repeats} pengulangan kata.`);
  if (fluency != null && fluency < 70) rec.push('Bacaan masih tersendat. Latih per ayat dahulu.');
  if (!rec.length) rec.push('Bacaan sudah sesuai teks. Mintalah guru/tutor menyimak tajwid dan makhrajmu.');
  rec.push('Makhraj dan tajwid tidak dinilai otomatis.');
  return { words: res, extras, match, pron, fluency, overall, heardCount: m, ok, weak, missed: res.filter(r => r.status === 'TERLEWAT').length, rec };
}
