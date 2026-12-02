// Murattal per ayat dari EveryAyah.com.
import { state, emit, LS } from './cloud.js';
export const QARIS = [
  ['Alafasy_128kbps', 'Mishary Rashid Alafasy'], ['Husary_128kbps', 'Mahmoud Khalil Al-Husary'],
  ['Husary_Muallim_128kbps', "Al-Husary (Mu'allim – mode belajar)"], ['Minshawy_Murattal_128kbps', 'Muhammad Siddiq Al-Minshawi'],
  ['Abdul_Basit_Murattal_192kbps', 'Abdul Basit Abdus Samad']
];
export const getQari = () => LS.get('mq_qari') || QARIS[0][0];
export const setQari = q => { LS.set('mq_qari', q); emit(); };
const pad = n => String(n).padStart(3, '0');
export const ayahUrl = (s, a, q = getQari()) => `https://everyayah.com/data/${q}/${pad(s)}${pad(a)}.mp3`;
const audio = new Audio();
audio.preload = 'auto';
let token = 0;
function setPlaying(k) { state.playing = k; emit(); }
function playUrl(url) {
  return new Promise(res => {
    audio.onended = () => res(true);
    audio.onerror = () => res(false);
    audio.src = url;
    audio.play().catch(() => res(false));
  });
}
/** Memutar rangkaian ayat [[s,a],...]; basmalah otomatis bila mulai dari ayat 1 (kecuali Al-Fatihah & At-Taubah). */
export async function playVerses(list, { repeat = 1, onError } = {}) {
  const my = ++token;
  let seq = list;
  if (list.length && list[0][1] === 1 && list[0][0] !== 1 && list[0][0] !== 9) seq = [[1, 1], ...list];
  for (let r = 0; r < Math.max(1, repeat); r++) {
    for (const [s, a] of seq) {
      if (my !== token) return;
      setPlaying(`q:${s}:${a}`);
      const ok = await playUrl(ayahUrl(s, a));
      if (!ok && my === token) { setPlaying(null); onError && onError('Audio tidak dapat diputar. Periksa internet.'); return; }
    }
  }
  if (my === token) setPlaying(null);
}
export async function playUrlOnce(key, url) { const my = ++token; setPlaying(key); await playUrl(url); if (my === token) setPlaying(null); }
export function stop() { token++; try { audio.pause(); } catch (_) { /* abaikan */ } setPlaying(null); }
