// Teks Mushaf Madinah (QuranEnc) + terjemahan Kemenag RI, dimuat sekali lalu disimpan oleh service worker.
let Q = null, P = null;
export function loadQuran() {
  if (!P) P = fetch('data/quran.json').then(r => { if (!r.ok) throw new Error('Gagal memuat teks Al-Qur\'an'); return r.json(); })
    .then(j => (Q = j)).catch(e => { P = null; throw e; });
  return P;
}
export const getQuran = () => Q;
export const surah = n => Q[n - 1];
let S = null;
export const loadSholat = () => S || (S = fetch('data/sholat.json').then(r => r.json()));
export const arabicNumber = n => String(n).split('').map(d => String.fromCharCode(0x0660 + +d)).join('');
export const SELECTIONS = [
  ['Al-Fatihah', 1, 1, 7], ['Ayat Kursi (Al-Baqarah 255)', 2, 255, 255], ['Akhir Al-Baqarah (285–286)', 2, 285, 286],
  ['Yasin 1–12', 36, 1, 12], ['Ar-Rahman 1–16', 55, 1, 16], ["Al-Waqi'ah 1–16", 56, 1, 16], ['Al-Mulk 1–10', 67, 1, 10], ['Al-Kahf 1–10', 18, 1, 10]
];
