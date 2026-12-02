// Mengaji: daftar surah, mushaf + murattal, latihan & penilaian (guru/tutor/mandiri, AI bila didukung).
import { html, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import { Page, Card, Section, Pill, Spinner, Ar, Ring, toast, go, fmt, catColor } from './ui.js';
import { useStore, state } from './cloud.js';
import { record, category } from './progress.js';
import { loadQuran, getQuran, surah, arabicNumber, SELECTIONS } from './quran.js';
import { playVerses, stop as stopAudio, QARIS, getQari, setQari } from './audio.js';
import { usePenilai, PenilaiCard } from './kunciui.js';
import { speechSupported, startListening } from './speech.js';
import { assess, words as splitWords } from './matcher.js';

function useQuran() {
  const [q, set] = useState(getQuran());
  const [err, setErr] = useState(null);
  useEffect(() => { if (!q) loadQuran().then(set).catch(e => setErr(e.message)); }, []);
  return [q, err];
}

// ============================== DAFTAR SURAH ==============================
export function SurahList() {
  const [q, err] = useQuran();
  const [f, setF] = useState('juzamma');
  const [s, setS] = useState('');
  if (!q) return html`<${Page} title="Mengaji">${err ? html`<div class="banner red">${err}</div>` : html`<${Spinner}/>`}<//>`;
  const list = q.filter(x => f === 'pendek' ? x.n >= 93 : f === 'juzamma' ? x.n >= 78 : true)
    .filter(x => !s || x.lt.toLowerCase().includes(s.toLowerCase()) || x.id.toLowerCase().includes(s.toLowerCase()) || String(x.n) === s);
  return html`<${Page} title="Mengaji">
    <div class="chips">${[['pendek', 'Surah pendek'], ['juzamma', "Juz 'Amma"], ['pilihan', 'Pilihan'], ['semua', 'Semua']].map(([k, l]) =>
      html`<button class=${'chip ' + (f === k ? 'on' : '')} onClick=${() => setF(k)}>${l}</button>`)}</div>
    ${f === 'pilihan' ? SELECTIONS.map(([t, sn, a, b]) => html`<${Card} onClick=${() => go(`/latih/${sn}/${a}/${b}`)}>
        <div class="bold">${t}</div><div class="small muted">QS. ${q[sn - 1].lt} : ${a}${b !== a ? '–' + b : ''}</div><//>`)
    : html`<input class="input" placeholder="Cari surah" value=${s} onInput=${e => setS(e.target.value)}/>
      ${list.map(x => html`<div class="list-row" onClick=${() => go('/surah/' + x.n)}>
        <div class="badge-num">${x.n}</div>
        <div class="grow"><div class="bold">${x.lt}</div><div class="small muted">${x.id} • ${x.t === 'meccan' ? 'Makkiyah' : 'Madaniyah'} • ${x.v.length} ayat</div></div>
        <div class="ar" style="font-size:24px;color:var(--forest)">${x.ar}</div></div>`)}`}
  <//>`;
}

// ============================== MUSHAF ==============================
export function Reader({ n }) {
  const st = useStore();
  const [q, err] = useQuran();
  const [tr, setTr] = useState(true);
  const [size, setSize] = useState(28);
  useEffect(() => () => stopAudio(), []);
  if (!q) return html`<${Page} title="Mushaf">${err ? html`<div class="banner red">${err}</div>` : html`<${Spinner}/>`}<//>`;
  const s = surah(n);
  const playingAny = !!st.playing;
  return html`<${Page} title=${`${s.n}. ${s.lt}`} actions=${html`<button class="iconbtn" onClick=${() => setTr(!tr)} title="Terjemahan">Aa</button>`}>
    <${Card} gold>
      <div class="ar center" style="font-size:34px;color:var(--forest)">${s.ar}</div>
      <div class="small muted center">${s.id} • ${s.t === 'meccan' ? 'Makkiyah' : 'Madaniyah'} • ${s.v.length} ayat</div>
      <label class="lbl">Qari</label>
      <select class="input" value=${getQari()} onChange=${e => setQari(e.target.value)}>${QARIS.map(([id, nm]) => html`<option value=${id}>${nm}</option>`)}</select>
      <div class="row mt">
        <button class="btn grow" onClick=${() => playingAny ? stopAudio() : playVerses(s.v.map((_, i) => [n, i + 1]), { onError: toast })}>${playingAny ? '⏹ Hentikan' : '🎧 Putar surah'}</button>
        <button class="btn gold grow" onClick=${() => go(`/latih/${n}/1/${Math.min(5, s.v.length)}`)}>🎤 Latihan</button>
      </div>
      <div class="row mt"><span class="small">Ukuran huruf</span><input type="range" min="20" max="44" value=${size} class="grow" onInput=${e => setSize(+e.target.value)}/></div>
    <//>
    ${n !== 1 && n !== 9 && html`<div class="ar center" style="font-size:26px;color:var(--forest)">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>`}
    ${s.v.map((v, i) => {
      const k = `q:${n}:${i + 1}`;
      return html`<div class="card" style=${st.playing === k ? 'background:#D1FAE5' : ''}>
        <div class="row"><div class="badge-num" style="width:32px;height:32px;border-radius:50%;font-size:12px">${i + 1}</div><span class="grow"></span>
          <button class="iconbtn" style="color:var(--emerald)" onClick=${() => playVerses([[n, i + 1]], { onError: toast })} title="Putar ayat">🎧</button>
          <button class="iconbtn" onClick=${() => go(`/latih/${n}/${i + 1}/${i + 1}`)} title="Latih ayat">🎤</button></div>
        <div class="ar verse" style=${`font-size:${size}px`}>${v[0]} ${arabicNumber(i + 1)}</div>
        ${tr && html`<div class="small muted">${i + 1}. ${v[1]}</div>`}
      </div>`;
    })}
    <div class="tiny muted">Teks: Mushaf Madinah riwayat Hafs (QuranEnc). Terjemahan: Kementerian Agama RI. Murattal: EveryAyah.com.</div>
  <//>`;
}

// ============================== LATIHAN & PENILAIAN ==============================
export function Latih({ s: sn, a: a0, b: b0 }) {
  const st = useStore();
  const [q, err] = useQuran();
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  useEffect(() => { setA(a0); setB(b0); }, [sn, a0, b0]);
  useEffect(() => () => stopAudio(), []);
  if (!q) return html`<${Page} title="Latihan">${err ? html`<div class="banner red">${err}</div>` : html`<${Spinner}/>`}<//>`;
  const s = surah(sn);
  const A = Math.min(Math.max(1, a), s.v.length), B = Math.min(Math.max(A, b), s.v.length, A + 19);
  const verses = s.v.slice(A - 1, B).map((v, i) => ({ n: A + i, ar: v[0], tr: v[1] }));
  const title = `QS. ${s.lt} : ${A}${B !== A ? '–' + B : ''}`;
  const playing = !!st.playing;
  return html`<${Page} title=${'Latihan ' + s.lt}>
    <div class="row">
      <div class="grow"><label class="lbl">Dari ayat</label><select class="input" value=${A} onChange=${e => { const v = +e.target.value; setA(v); if (b < v) setB(v); }}>
        ${s.v.map((_, i) => html`<option value=${i + 1}>${i + 1}</option>`)}</select></div>
      <div class="grow"><label class="lbl">Sampai</label><select class="input" value=${B} onChange=${e => setB(+e.target.value)}>
        ${s.v.slice(A - 1, Math.min(s.v.length, A + 19)).map((_, i) => html`<option value=${A + i}>${A + i}</option>`)}</select></div>
    </div>
    <${Card} gold>
      ${verses.map(v => html`<div class="ar verse">${v.ar} ${arabicNumber(v.n)}</div>`)}
      ${verses.map(v => html`<div class="small muted">(${v.n}) ${v.tr}</div>`)}
    <//>
    <${Card}><${Section}>1. Dengarkan contoh murattal<//>
      <button class="btn block mt" onClick=${() => playing ? stopAudio() : playVerses(verses.map(v => [sn, v.n]), { onError: toast })}>${playing ? '⏹ Hentikan' : '🎧 Putar'}</button>
    <//>
    <${SelfRecord}/>
    <${Penilaian} key=${`${sn}:${A}:${B}`} sn=${sn} verses=${verses} title=${title}/>
  <//>`;
}

/** Rekam sendiri lalu dengarkan ulang (tidak diunggah ke mana pun). */
function SelfRecord() {
  const [rec, setRec] = useState(null);
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState(null);
  const ok = !!(navigator.mediaDevices && window.MediaRecorder);
  const start = async () => {
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream); const chunks = [];
      mr.ondataavailable = e => chunks.push(e.data);
      mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (url) URL.revokeObjectURL(url); setUrl(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType }))); };
      mr.start(); setRec(mr);
    } catch (e) { setErr('Mikrofon tidak dapat dipakai. Izinkan akses mikrofon di browser.'); }
  };
  return html`<${Card}><${Section}>2. Rekam & dengarkan bacaanmu<//>
    ${!ok ? html`<div class="small muted">Browser ini belum mendukung perekaman.</div>` : html`
      <div class="row mt"><button class=${'btn ' + (rec ? 'red' : 'outline')} onClick=${() => { if (rec) { rec.stop(); setRec(null); } else start(); }}>${rec ? '⏹ Selesai merekam' : '⏺ Rekam'}</button>
      ${url && !rec && html`<audio controls src=${url} style="max-width:100%"></audio>`}</div>`}
    ${err && html`<div class="small" style="color:var(--bad)">${err}</div>`}
    <div class="tiny muted mt">Rekaman hanya ada di HP ini dan hilang saat halaman ditutup.</div><//>`;
}

function Penilaian({ sn, verses, title }) {
  const [p, setP] = usePenilai();
  const [saved, setSaved] = useState(null);
  const [ai, setAi] = useState({ listening: false });
  const ctl = useRef(null);
  const refWords = useMemo(() => verses.flatMap(v => splitWords(v.ar).map(w => [w, v.n])), [verses]);
  useEffect(() => () => ctl.current && ctl.current.stop(), []);

  const saveManual = (score, label) => {
    const keys = verses.map(v => [`q:${sn}:${v.n}`, score]);
    const bd = record({ kind: 'QURAN', ref: `${sn}:${verses[0].n}-${verses[verses.length - 1].n}`, title, score, assessor: p.label, verses: verses.length,
      xp: Math.max(1, Math.round(verses.length * 5 * score / 100)), note: JSON.stringify({ penilaian: label, penyimak: p.label }) }, keys);
    setSaved({ score, label, pts: bd.total, by: p.label });
    toast('Tersimpan' + (bd.total ? ` • +${bd.total} poin` : ''));
  };
  const startAi = () => {
    setSaved(null); stopAudio();
    ctl.current = startListening(u => {
      setAi(prev => ({ ...prev, ...u }));
      if (u.finished) {
        if (u.error) return;
        const res = assess(refWords, u.text || '', u.speakingMs || 0, u.segments || 0, state.config);
        if (!res.heardCount) { setAi(x => ({ ...x, result: res, nosound: true })); return; }
        const keys = verses.map(v => {
          const ws = res.words.filter(w => w.verse === v.n);
          const sc = ws.length ? (ws.filter(w => w.status === 'TEPAT').length + 0.5 * ws.filter(w => w.status === 'KURANG').length) * 100 / ws.length : 0;
          return [`q:${sn}:${v.n}`, sc];
        });
        const bd = record({ kind: 'QURAN', ref: `${sn}:${verses[0].n}-${verses[verses.length - 1].n}`, title, score: res.overall, assessor: 'AI (pengenal suara)',
          verses: verses.length, xp: Math.max(1, Math.round(verses.length * 5 * res.overall / 100)), dur: u.speakingMs || 0,
          note: JSON.stringify({ ok: res.ok, kurang: res.weak, terlewat: res.missed }) }, keys);
        setAi(x => ({ ...x, result: res, pts: bd.total }));
      }
    }, 'ar-SA');
  };
  const r = ai.result;
  return html`
    <${PenilaiCard} p=${p} set=${setP}/>
    <${Card} gold><${Section}>3. Nilai bacaan<//>
      <div class="small muted">Setelah membaca, penyimak memilih hasilnya. Bila mandiri, bandingkan rekamanmu dengan murattal secara jujur.</div>
      <div class="col mt">
        <button class="btn ok big" onClick=${() => saveManual(100, 'Lancar & benar')}>✓ Lancar & benar</button>
        <button class="btn gold big" onClick=${() => saveManual(70, 'Cukup, ada sedikit salah')}>Cukup, ada sedikit salah</button>
        <button class="btn warnline big" onClick=${() => saveManual(40, 'Perlu latihan lagi')}>Perlu latihan lagi</button>
      </div>
      ${saved && html`<div class="banner mt">Tersimpan: <b>${saved.label}</b> (nilai ${saved.score}, ${saved.by})${saved.pts ? html` • <b>+${saved.pts} poin peringkat</b>` : ''}</div>`}
    <//>
    ${speechSupported() && html`<${Card}>
      <${Section}>Penilaian otomatis (AI) — percobaan<//>
      <div class="small muted">Membandingkan suaramu dengan teks ayat (kata terlewat/salah & kelancaran). Butuh internet dan tidak berjalan di semua HP. Makhraj dan tajwid tidak dinilai.</div>
      ${ai.listening ? html`<div class="mt">Silakan membaca… tekan Selesai bila sudah.</div>
          <div class="ar" style="font-size:20px;color:var(--muted)">${((ai.text || '') + ' ' + (ai.partial || '')).trim()}</div>
          <button class="btn red block big mt" onClick=${() => ctl.current && ctl.current.stop()}>⏹ Selesai</button>`
        : html`<button class="btn outline block mt" onClick=${startAi}>🎤 Mulai membaca & nilai otomatis</button>`}
      ${ai.error && html`<div class="banner red mt">${ai.error} Gunakan penilaian penyimak di atas.</div>`}
      ${ai.nosound && html`<div class="banner red mt">Suara belum terdengar. Dekatkan HP dan baca lebih keras, atau gunakan penilaian penyimak di atas. Hasil ini tidak disimpan.</div>`}
      ${r && !ai.nosound && html`<div class="row mt"><${Ring} score=${r.overall} color=${catColor(category(r.overall))} label=${category(r.overall)}/>
          <div class="grow small">Kesesuaian ${fmt(r.match)} • Pengucapan ${fmt(r.pron)} • Kelancaran ${fmt(r.fluency)}<br/>Tepat ${r.ok} • Kurang ${r.weak} • Terlewat ${r.missed}
          ${ai.pts > 0 && html`<div class="bold" style="color:var(--emerald)">+${ai.pts} poin peringkat</div>`}</div></div>
        <div class="ar verse">${r.words.map(w => html`<span style=${`color:${w.status === 'TEPAT' ? 'var(--ok)' : w.status === 'KURANG' ? 'var(--warn)' : 'var(--bad)'}`}>${w.ref} </span>`)}</div>
        <ul class="small">${r.rec.map(x => html`<li>${x}</li>`)}</ul>`}
    <//>`}`;
}
