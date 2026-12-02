// Pengenal suara browser (Web Speech API). Tidak semua HP/browser mendukung —
// bila tidak tersedia, aplikasi memakai penilaian guru/tutor/mandiri.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = () => !!SR;

/** Mulai mendengarkan; onUpdate({text, partial, listening, error, finished, speakingMs, segments}). */
export function startListening(onUpdate, lang = 'ar-SA') {
  if (!SR) { onUpdate({ error: 'Browser ini belum mendukung pengenal suara.', finished: true }); return { stop() {} }; }
  const rec = new SR();
  rec.lang = lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
  const parts = []; let partial = ''; let active = true; let started = Date.now(); let segments = 0; let lastError = null;
  const push = (o = {}) => onUpdate({ text: parts.join(' '), partial, listening: active, segments, speakingMs: Date.now() - started, ...o });
  rec.onresult = e => {
    partial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { const t = r[0].transcript.trim(); if (t) { parts.push(t); segments++; } }
      else partial += r[0].transcript;
    }
    push();
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    lastError = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Izin mikrofon/pengenal suara ditolak browser.'
      : e.error === 'network' ? 'Pengenal suara membutuhkan internet.'
      : e.error === 'language-not-supported' ? 'Bahasa Arab belum didukung pengenal suara di HP ini.'
      : 'Pengenal suara gagal (' + e.error + ').';
  };
  rec.onend = () => {
    if (active && !lastError) { try { rec.start(); return; } catch (_) { /* selesai */ } }
    active = false;
    if (partial.trim()) { parts.push(partial.trim()); partial = ''; segments++; }
    push({ listening: false, finished: true, error: parts.length ? null : lastError });
  };
  try { rec.start(); push(); } catch (e) { active = false; push({ listening: false, finished: true, error: 'Pengenal suara tidak dapat dimulai.' }); }
  return { stop() { active = false; try { rec.stop(); } catch (_) { /* abaikan */ } } };
}
