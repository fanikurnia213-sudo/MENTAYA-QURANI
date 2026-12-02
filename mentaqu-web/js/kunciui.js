// Layar Metode KUNCI: beranda metode, 5 langkah (K-U-N-C-I), pemetaan, muraja'ah, Gerbang Sholat.
import { html, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import { Page, Card, Section, Pill, Bar, Spinner, Ar, Ring, toast, go, fmt, fmtDur } from './ui.js';
import * as K from './kunci.js';
import { state, useStore, subject } from './cloud.js';
import { current, record } from './progress.js';
import { loadQuran, getQuran, surah, loadSholat, arabicNumber } from './quran.js';
import { playVerses, stop as stopAudio } from './audio.js';

const STEPS = [['K', 'Kenali'], ['U', 'Urai'], ['N', 'Nyambung'], ['C', 'Cepat'], ['I', 'Ikat']];
const STEP_INFO = [
  'Kenali kata kunci utuh dari mushaf: lihat, dengar, pahami artinya',
  'Urai kata menjadi suku kata dan huruf',
  "Nyambungkan suku kata menjadi kata baru & temukan kata Al-Qur'an yang sudah bisa dibaca",
  'Cepat baca: latihan kelancaran dengan stopwatch',
  "Ikat: uji 10 bacaan disimak guru/tutor sebaya, lalu muraja'ah terjadwal agar tidak lupa"
];
export const TAGLINE = 'Dari huruf hingga mengaji & sholat yang benar';

// ---------------- data bersama ----------------
export function useIndex() {
  const [idx, set] = useState(K.getCachedIndex());
  useEffect(() => {
    if (idx) return;
    let live = true;
    loadQuran().then(q => setTimeout(() => { const i = K.buildIndex(q); if (live) set(i); }, 30)).catch(() => {});
    return () => { live = false; };
  }, []);
  return idx;
}
export function useMastery() { useStore(); return current().mastery; }

// ---------------- penyimak ----------------
export function isTeacher() { return state.session && state.session.role === 'admin'; }
export function usePenilai() {
  const [p, set] = useState({ mode: 'Mandiri', name: '' });
  const teacher = isTeacher();
  const val = teacher ? { mode: 'Guru', name: '' } : p;
  return [{ ...val, verified: val.mode === 'Guru' || (val.mode === 'Tutor' && val.name.trim().length > 0),
    label: val.mode === 'Guru' ? 'Guru' : val.mode === 'Tutor' ? 'Tutor sebaya: ' + val.name.trim() : 'Mandiri' }, set];
}
export function PenilaiCard({ p, set }) {
  if (isTeacher()) return html`<${Card}><${Section}>Siapa yang menyimak?<//>
    <div class="bold" style="color:var(--forest)">Disimak guru${state.proxy ? ' • dicatat atas nama ' + state.proxy.name : ''}</div><//>`;
  return html`<${Card}>
    <${Section}>Siapa yang menyimak?<//>
    <div class="chips mt">
      <button class=${'chip ' + (p.mode === 'Tutor' ? 'on' : '')} onClick=${() => set({ ...p, mode: 'Tutor' })}>Tutor sebaya</button>
      <button class=${'chip ' + (p.mode === 'Mandiri' ? 'on' : '')} onClick=${() => set({ ...p, mode: 'Mandiri' })}>Mandiri</button>
    </div>
    ${p.mode === 'Tutor' && html`<label class="lbl">Nama tutor (teman yang sudah lulus tahap ini)</label>
      <input class="input" value=${p.name} onInput=${e => set({ ...p, name: e.target.value })} placeholder="Nama teman penyimak"/>`}
    <div class="tiny muted mt">${p.mode === 'Tutor' ? 'Hasil yang disimak tutor sebaya tercatat sebagai kelulusan dan dapat diperiksa guru.'
      : 'Latihan mandiri tetap tersimpan dan mendapat poin, tetapi kelulusan tahap perlu disimak guru atau tutor sebaya.'}</div>
  <//>`;
}
function save(ref, title, score, who, keys, extra = {}) {
  const bd = record({ kind: 'KUNCI', ref, title, score, assessor: who.label, note: JSON.stringify({ penyimak: who.label, ...(extra.note || {}) }), xp: extra.xp || 0, dur: extra.dur || 0 }, keys);
  return bd;
}

// ============================== BERANDA METODE ==============================
export function KunciHome() {
  const m = useMastery();
  const idx = useIndex();
  const passed = K.passedLevel(m), cur = K.currentStage(m);
  const due = K.dueReviews(m);
  const mapped = !!m[K.KEY_MAP];
  const subj = subject();
  return html`<${Page} title="Metode KUNCI">
    <div class="khead">
      <div class="t">K • U • N • C • I</div>
      <div style="opacity:.9">${TAGLINE}${subj ? ' — ' + subj.name : ''}</div>
      <div class="mt">${STEPS.map(([k, l], i) => html`<div class="kstep"><i>${k}</i><span><b>${l}</b> — ${STEP_INFO[i]}</span></div>`)}</div>
      <div class="grid3 mt">
        <div class="wstat"><b>${passed}/14</b><span>tahap lulus</span></div>
        <div class="wstat"><b>${idx ? '±' + fmt(idx.percent(passed)) + '%' : '…'}</b><span>kata Al-Qur'an terbaca</span></div>
        <div class="wstat"><b>${idx ? idx.fatihahReadable(passed) + '/' + idx.fatihahLevels.length : '…'}</b><span>kata Al-Fatihah</span></div>
      </div>
      <div class="mt bold" style="color:var(--gold-soft)">Tahap aktif: ${cur} • ${K.stage(cur).title}</div>
    </div>
    ${!mapped && passed === 0 && html`<${Card} gold onClick=${() => go('/kunci/peta')}>
      <h3>Mulai dari tes pemetaan</h3>
      <div class="small muted">±5 menit. Baca beberapa kata dari mushaf agar aplikasi tahu harus mulai dari tahap berapa. Yang sudah lancar tidak perlu mengulang dari awal.</div>
      <button class="btn block mt">Mulai pemetaan</button><//>`}
    ${due.length > 0 && html`<${Card} onClick=${() => go('/kunci/ulang')}>
      <div class="row"><span style="font-size:24px">🔁</span><div class="grow"><h3>Muraja'ah hari ini</h3>
      <div class="small muted">Tahap ${due.slice(0, 6).join(', ')} perlu diulang agar tidak lupa (±3 menit).</div></div></div><//>`}
    <${Section} action=${html`<button class="btn ghost" onClick=${() => go('/kunci/peta')}>${mapped ? 'Pemetaan ulang' : 'Pemetaan'}</button>`}>14 tahap<//>
    ${K.STAGES.map(s => {
      const done = K.isPassed(m, s.n), isCur = s.n === cur;
      return html`<div class=${'stage ' + (done ? 'done ' : '') + (isCur ? 'cur' : '')} onClick=${() => go('/kunci/tahap/' + s.n)}>
        <div class="num">${done ? '✓' : s.n}</div>
        <div class="grow"><div class="bold">${s.n}. ${s.title}</div><div class="small muted">${s.short}</div></div>
        ${done ? html`<${Pill} color="#059669">Lulus<//>` : isCur ? html`<${Pill} color="#B45309">Sekarang<//>` : null}
      </div>`;
    })}
    <div class="tiny muted">Metode KUNCI disusun untuk MENTA-QU. Prinsip belajar dari kata utuh lalu diurai dan dirangkai terinspirasi pendekatan kata lembaga yang dipakai beberapa metode baca Al-Qur'an (antara lain metode Al-Barqy karya KH. Muhadjir Sulthon). Seluruh kata kunci, urutan huruf, dan latihan di aplikasi ini disusun sendiri dari teks Mushaf Madinah. Persentase kata terbaca adalah perkiraan berdasarkan tanda baca, bukan penilaian makhraj dan tajwid.</div>
  <//>`;
}

// ============================== SATU TAHAP ==============================
export function KunciStage({ n }) {
  if (n >= K.SHOLAT) return html`<${GerbangSholat}/>`;
  const st = K.stage(n);
  const idx = useIndex();
  const [step, setStep] = useState(0);
  useEffect(() => { setStep(0); }, [n]);
  useEffect(() => () => stopAudio(), []);
  const next = () => { setStep(s => Math.min(4, s + 1)); window.scrollTo(0, 0); };
  return html`<${Page} title=${`Tahap ${n} • ${st.title}`}>
    <div class="steps">${STEPS.map(([k, l], i) => html`<button class=${step === i ? 'on' : i < step ? 'done' : ''} onClick=${() => setStep(i)}><b>${k}</b><span>${l}</span></button>`)}</div>
    ${step === 0 && html`<${StepKenali} st=${st} next=${next}/>`}
    ${step === 1 && html`<${StepUrai} st=${st} next=${next}/>`}
    ${step === 2 && html`<${StepNyambung} st=${st} idx=${idx} next=${next}/>`}
    ${step === 3 && html`<${StepCepat} st=${st} idx=${idx} next=${next}/>`}
    ${step === 4 && html`<${StepIkat} st=${st} idx=${idx}/>`}
  <//>`;
}

function StepKenali({ st, next }) {
  useStore();
  return html`
    <${Card} gold>
      <div>${st.explain}</div>
      ${st.newLetters && html`<div class="small bold mt" style="color:var(--gold)">Huruf baru:</div>
        <div class="units mt">${[...st.newLetters].map(c => html`<div class="unit"><div class="ar">${c + K.FATHAH}</div><div class="nm">${K.hurufNama(c)}</div></div>`)}</div>`}
      <div class="small muted mt" style="font-style:italic">${st.pesan}</div>
    <//>
    ${st.words.map((w, i) => html`<${KataKunciCard} w=${w} i=${i}/>`)}
    <button class="btn block big" onClick=${next}>Lanjut: U • Urai</button>`;
}

function KataKunciCard({ w, i }) {
  const q = getQuran();
  const [, force] = useState(0);
  useEffect(() => { if (!q) loadQuran().then(() => force(x => x + 1)); }, []);
  const s = q ? surah(w.s) : null;
  const v = s ? s.v[w.a - 1] : null;
  const playing = state.playing === `q:${w.s}:${w.a}`;
  let found = false;
  return html`<${Card}>
    <div class="small bold" style="color:var(--gold)">Kata kunci ${i + 1}</div>
    <div class="huge ar" style="font-size:60px">${w.w}</div>
    <div class="center bold">${w.m}</div>
    ${s && v && html`<div class="small muted mt">Dalam ayat — QS. ${s.lt} [${w.s}]: ${w.a}</div>
      <div class="ar verse" style="font-size:23px">${v[0].split(' ').map(t => {
        const hit = !found && K.clean(t) === w.w; if (hit) found = true;
        return html`<span class=${hit ? 'hl' : ''}>${t} </span>`;
      })}</div>
      <div class="small muted">${v[1]}</div>`}
    <div class="row mt">
      <button class="btn outline grow" onClick=${() => playing ? stopAudio() : playVerses([[w.s, w.a]], { onError: toast })}>${playing ? '⏹ Hentikan' : '🎧 Murattal ayat'}</button>
      <button class="btn outline grow" onClick=${() => go(`/latih/${w.s}/${w.a}/${w.a}`)}>🎤 Latih ayat</button>
    </div>
  <//>`;
}

function StepUrai({ st, next }) {
  return html`
    <${Card} gold>Urai setiap kata kunci menjadi bagian-bagiannya. Bagian berwarna emas adalah hal baru di tahap ini. Baca satu per satu dari kanan, lalu baca utuh.<//>
    ${st.words.map(w => {
      const us = K.units(w.w);
      return html`<${Card}>
        <div class="units">${us.map((u, i) => {
          const f = K.focus(st.n, u, st.newLetters) && !(st.n === 13 && i > 2 && u.startsWith('ل'));
          return html`<div class=${'unit ' + (f ? 'f' : '')}><div class="ar">${u}</div><div class="nm">${K.letterName(u)}</div>${st.n <= 9 && html`<div class="lt">${K.latin(u)}</div>`}</div>`;
        })}</div>
        <div class="row mt"><div class="grow">${st.n <= 9 ? 'dibaca: ' + us.map(K.latin).join('') : 'baca utuh:'}</div><div class="ar" style="font-size:40px;color:var(--forest)">${w.w}</div></div>
        <div class="small muted">${w.m}</div>
      <//>`;
    })}
    <button class="btn block big" onClick=${next}>Lanjut: N • Nyambung</button>`;
}

function StepNyambung({ st, idx, next }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const items = useMemo(() => { const r = K.rng(seed); return Array.from({ length: 12 }, () => K.generate(st.n, r)); }, [seed, st.n]);
  const [read, setRead] = useState({});
  useEffect(() => setRead({}), [seed]);
  const words = idx ? K.quranWords(idx, st.n, 40) : [];
  return html`
    ${idx && html`<${Card} gold>
      <div class="bold">Setelah tahap ini kamu dapat membaca ±${fmt(idx.percent(st.n))}% kata dalam Al-Qur'an</div>
      <div class="small muted">Sebelumnya ±${fmt(idx.percent(st.n - 1))}%. Tahap ini menambah ${(idx.byLevel[st.n] || []).length} kata berbeda.</div>
      <div class="mt"><${Bar} value=${idx.percent(st.n)}/></div><//>`}
    <${Section} action=${html`<button class="btn ghost" onClick=${() => setSeed(Math.floor(Math.random() * 1e9))}>🔀 Acak</button>`}>Rangkai & baca (${Object.keys(read).length}/12)<//>
    <div class="small muted">Suku kata latihan (bukan kutipan ayat). Ketuk kotak setelah kamu membacanya dengan suara.</div>
    <div class="boxes">${items.map((t, i) => html`<div class=${'box ' + (read[i] ? 'done' : '')} onClick=${() => setRead(r => { const n = { ...r }; if (n[i]) delete n[i]; else n[i] = 1; return n; })}><div class="ar">${t}</div></div>`)}</div>
    <${Section}>Kata Al-Qur'an yang kini bisa kamu baca<//>
    ${!idx ? html`<${Spinner}/>` : html`<div class="small muted">Kata asli dari mushaf yang hanya memakai huruf dan tanda baca sampai tahap ini. Ketuk untuk membuka ayatnya.</div>
      <div class="boxes">${words.map(q => html`<div class="qw" onClick=${() => go(`/latih/${q.surah}/${q.ayah}/${q.ayah}`)}><div class="ar">${q.word}</div><div class="tiny muted">${q.surah}:${q.ayah}</div></div>`)}</div>`}
    <button class="btn block big" onClick=${next}>Lanjut: C • Cepat baca</button>`;
}

function StepCepat({ st, idx, next }) {
  const [round, setRound] = useState(0);
  const items = useMemo(() => K.drill(st.n, 10, idx, K.rng(Date.now())), [round, !!idx, st.n]);
  const [pos, setPos] = useState(-1);
  const [marks, setMarks] = useState([]);
  const [t0, setT0] = useState(0);
  const [t1, setT1] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setPos(-1); setMarks([]); }, [round]);
  useEffect(() => { if (pos < 0 || pos > 9) return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [pos]);
  const adv = ok => {
    const nm = [...marks, ok]; setMarks(nm);
    if (pos >= 9) {
      const end = Date.now(); setT1(end); setPos(10);
      const c = nm.filter(Boolean).length, ms = end - t0;
      save(`kn:${st.n}:cepat`, `KUNCI Tahap ${st.n} • Cepat baca`, c * 10, { label: 'Mandiri' }, [[K.keyPractice(st.n), c * 10]],
        { dur: ms, xp: 2, note: { lancar: c, bacaanPerMenit: ms > 0 ? Math.round(600000 / ms * 10) / 10 : 0 } });
    } else setPos(pos + 1);
  };
  if (pos < 0) return html`<${Card} gold><h3>Latihan kelancaran</h3>
    <div class="small muted">10 bacaan muncul satu per satu. Baca dengan suara, lalu tekan "Lancar" bila terbaca tanpa terbata-bata atau "Tersendat" bila belum. Waktu dicatat untuk melihat perkembangan kecepatanmu.</div>
    <button class="btn block big mt" disabled=${!idx} onClick=${() => { setT0(Date.now()); setNow(Date.now()); setPos(0); }}>${idx ? '⏱ Mulai' : 'Menyiapkan…'}</button><//>`;
  if (pos <= 9) {
    const it = items[pos];
    return html`<${Card} gold>
      <div class="row"><b class="grow">${pos + 1} / 10</b><b>⏱ ${fmtDur(now - t0)}</b></div>
      <div class="mt"><${Bar} value=${pos * 10}/></div>
      <div class="ar huge" style="font-size:72px">${it.text}</div>
      <div class="tiny muted center">${it.surah ? `kata dari mushaf (QS ${it.surah}:${it.ayah})` : 'suku kata latihan'}</div>
      <div class="row mt2"><button class="btn warnline grow big" onClick=${() => adv(false)}>Tersendat</button><button class="btn ok grow big" onClick=${() => adv(true)}>Lancar</button></div>
    <//>`;
  }
  const c = marks.filter(Boolean).length, ms = t1 - t0;
  const wrong = items.filter((_, i) => marks[i] === false).map(x => x.text);
  return html`<${Card} gold>
    <div class="row"><${Ring} score=${c * 10} color=${c >= 8 ? '#059669' : '#D97706'} label="lancar"/>
      <div class="grow"><div class="bold">${c} dari 10 lancar</div><div class="small">Waktu ${fmtDur(ms)} • ${fmt(ms > 0 ? 600000 / ms : 0)} bacaan/menit</div>
      <div class="small" style=${`color:${c >= 8 ? 'var(--ok)' : 'var(--warn)'}`}>${c >= 8 ? 'Siap uji! Lanjut ke langkah I.' : 'Ulangi latihan sampai minimal 8 lancar.'}</div></div></div>
    ${wrong.length > 0 && html`<div class="small bold mt">Perlu diulang:</div><div class="ar" style="font-size:30px;color:var(--bad)">${wrong.join('   ')}</div>`}
    <div class="row mt"><button class="btn outline grow" onClick=${() => setRound(r => r + 1)}>Ulangi</button><button class="btn grow" onClick=${next}>Ke uji (I)</button></div>
  <//>`;
}

function StepIkat({ st, idx }) {
  const [p, setP] = usePenilai();
  const [round, setRound] = useState(0);
  const items = useMemo(() => K.exam(st.n, idx, K.rng(Date.now())), [round, !!idx, st.n]);
  const [marks, setMarks] = useState({});
  const [t0, setT0] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => { setMarks({}); setT0(0); setResult(null); }, [round]);
  const nMarked = Object.keys(marks).length;
  const submit = () => {
    const ok = Object.values(marks).filter(Boolean).length, score = ok * 10;
    const lulus = score >= K.PASS && p.verified;
    const keys = [[K.keyPractice(st.n), score]];
    if (lulus) keys.push([K.keyPassed(st.n), score]);
    const bd = save(lulus ? `kn:${st.n}:lulus` : `kn:${st.n}:uji`, `KUNCI Tahap ${st.n} • ${lulus ? 'Lulus' : 'Uji'}`, score, p, keys,
      { dur: Date.now() - t0, xp: lulus ? 25 : 5, note: { salah: items.filter((_, i) => marks[i] === false).map(x => x.text) } });
    setResult({ score, lulus, pts: bd.total });
  };
  return html`
    <${PenilaiCard} p=${p} set=${setP}/>
    <${Card} gold><h3>Uji tahap ${st.n}</h3>
      <div class="small muted">10 bacaan: ${st.n === 1 ? 'semuanya dari tahap ini' : '7 dari tahap ini + 3 ulangan tahap sebelumnya'}. Penyimak menandai Benar/Salah. Lulus bila minimal 8 benar dan disimak guru atau tutor sebaya.</div>
      ${!t0 && html`<button class="btn block mt" disabled=${!idx} onClick=${() => setT0(Date.now())}>${idx ? 'Mulai uji' : 'Menyiapkan…'}</button>`}
    <//>
    ${t0 > 0 && items.map((it, i) => html`<${Card}>
      <div class="row"><div class="grow"><b>${i + 1}.</b> <span class="tiny muted">${it.level < st.n ? 'ulangan tahap ' + it.level : it.surah ? `mushaf ${it.surah}:${it.ayah}` : 'latihan'}</span></div>
        <div class="ar" style=${`font-size:40px;color:${marks[i] === true ? 'var(--ok)' : marks[i] === false ? 'var(--bad)' : 'var(--forest)'}`}>${it.text}</div></div>
      ${!result && html`<div class="chips"><button class=${'chip ' + (marks[i] === true ? 'on' : '')} onClick=${() => setMarks({ ...marks, [i]: true })}>✓ Benar</button>
        <button class=${'chip ' + (marks[i] === false ? 'on' : '')} onClick=${() => setMarks({ ...marks, [i]: false })}>✗ Salah</button></div>`}
    <//>`)}
    ${t0 > 0 && !result && html`<button class="btn block big" disabled=${nMarked < items.length} onClick=${submit}>Simpan hasil (${nMarked}/${items.length} dinilai)</button>`}
    ${result && html`<${Card} gold>
      <div class="row"><${Ring} score=${result.score} color=${result.score >= K.PASS ? '#059669' : '#DC2626'} label="nilai"/>
        <div class="grow">${result.lulus ? `Alhamdulillah, tahap ${st.n} lulus! Muraja'ah tahap ini akan dijadwalkan otomatis.`
          : result.score >= K.PASS ? 'Bacaanmu sudah bagus. Agar tercatat lulus, minta guru atau tutor sebaya menyimak uji ini.'
          : 'Belum lulus. Ulangi langkah U, N, dan C, lalu uji lagi. Kamu pasti bisa!'}
          ${result.pts > 0 && html`<div class="small bold mt" style="color:var(--emerald)">+${result.pts} poin peringkat</div>`}</div></div>
      <div class="row mt"><button class="btn outline grow" onClick=${() => setRound(r => r + 1)}>Uji lagi</button>
        ${result.lulus && html`<button class="btn grow" onClick=${() => go('/kunci/tahap/' + (st.n + 1))}>Tahap ${st.n + 1} →</button>`}</div>
    <//>`}`;
}

// ============================== PEMETAAN ==============================
export function KunciPeta() {
  const idx = useIndex();
  const [p, setP] = usePenilai();
  const sets = useMemo(() => idx ? K.placementItems(idx, K.rng(Date.now())) : [], [!!idx]);
  const [cp, setCp] = useState(-1);
  const [ok, setOk] = useState([]);
  const [marks, setMarks] = useState({});
  const [start, setStart] = useState(null);
  const [verified, setVerified] = useState(false);
  const nextPart = () => {
    const c = Object.values(marks).filter(Boolean).length, all = [...ok, c];
    setOk(all); setMarks({});
    if (c < 2 || cp >= sets.length - 1) {
      const s = K.placementStart(all); setStart(s); setVerified(p.verified);
      const keys = [...(p.verified ? Array.from({ length: s - 1 }, (_, i) => [K.keyPassed(i + 1), 100]) : []), [K.KEY_MAP, s]];
      save(`kn:peta:${s}${p.verified ? ':v' : ''}`, `KUNCI • Pemetaan awal: mulai tahap ${s}`, null, p, keys, { note: { benarPerTitik: all } });
    } else { setCp(cp + 1); window.scrollTo(0, 0); }
  };
  return html`<${Page} title="Pemetaan Awal KUNCI">
    ${start != null ? html`<${Card} gold>
      <h3>Hasil pemetaan</h3>
      <div style="font-size:22px;color:var(--forest);font-weight:700">Mulai dari Tahap ${start} • ${K.stage(start).title}</div>
      <div class="small muted mt">${verified ? (start > 1 ? `Tahap 1–${start - 1} tercatat lulus melalui pemetaan yang disimak ${p.label.toLowerCase()}.` : 'Mulai dari gerbang pertama — pelan-pelan, insyaAllah cepat bisa.')
        : 'Pemetaan mandiri hanya menjadi saran. Agar tahap sebelumnya tercatat lulus, ulangi pemetaan bersama guru atau tutor sebaya.'}</div>
      <button class="btn block mt" onClick=${() => go('/kunci/tahap/' + start)}>Buka Tahap ${start}</button><//>`
    : cp < 0 ? html`<${PenilaiCard} p=${p} set=${setP}/>
      <${Card} gold><h3>Cara pemetaan</h3>
        <div class="small muted">Ada 7 bagian, masing-masing 2 kata dari mushaf, makin lama makin sulit. Bacalah dengan suara. Penyimak menandai "Bisa" atau "Belum". Pemetaan berhenti di bagian pertama yang belum bisa dibaca dua-duanya.</div>
        <button class="btn block mt" disabled=${!idx} onClick=${() => setCp(0)}>${idx ? 'Mulai' : 'Menyiapkan…'}</button><//>`
    : html`<div class="bold">Bagian ${cp + 1} dari ${sets.length} • ${sets[cp].cp === 7 ? 'huruf berharakat fathah' : K.stage(sets[cp].cp).title}</div>
      <${Bar} value=${cp / sets.length * 100}/>
      ${sets[cp].items.map((d, i) => html`<${Card}><div class="ar huge" style="font-size:56px">${d.text}</div>
        <div class="chips"><button class=${'chip ' + (marks[i] === true ? 'on' : '')} onClick=${() => setMarks({ ...marks, [i]: true })}>Bisa</button>
        <button class=${'chip ' + (marks[i] === false ? 'on' : '')} onClick=${() => setMarks({ ...marks, [i]: false })}>Belum</button></div><//>`)}
      <button class="btn block big" disabled=${Object.keys(marks).length < sets[cp].items.length} onClick=${nextPart}>Lanjut</button>`}
  <//>`;
}

// ============================== MURAJA'AH ==============================
export function KunciUlang() {
  const m = useMastery();
  const idx = useIndex();
  const [p, setP] = usePenilai();
  const [stages] = useState(() => K.dueReviews(current().mastery).slice(0, 4));
  const groups = useMemo(() => { const r = K.rng(Date.now()); return stages.map(s => [s, K.drill(s, 3, idx, r)]); }, [!!idx]);
  const [marks, setMarks] = useState({});
  const [done, setDone] = useState(null);
  const total = groups.reduce((a, g) => a + g[1].length, 0);
  const submit = () => {
    const per = groups.map(([s, d]) => [s, d.filter((_, i) => marks[`${s}:${i}`]).length, d.length]);
    const keys = per.map(([s, c, n]) => c * 3 >= n * 2 ? [K.keyReview(s), c * 100 / n] : [K.keyPractice(s), c * 100 / n]);
    const okAll = per.reduce((a, x) => a + x[1], 0);
    save('kn:ulang', "KUNCI • Muraja'ah tahap " + per.map(x => x[0]).join(','), okAll * 100 / Math.max(1, total), p, keys, { xp: 3 });
    setDone(per);
  };
  return html`<${Page} title="Muraja'ah KUNCI">
    <${Card} gold><h3>Ulang agar tidak lupa</h3><div class="small muted">Tahap yang sudah lulus diulang terjadwal: 1, 3, 7, 14, lalu 30 hari. Bila lancar, jadwal berikutnya makin jarang.</div><//>
    ${!stages.length && html`<div>Tidak ada muraja'ah yang jatuh tempo hari ini. Alhamdulillah!</div>`}
    ${stages.length > 0 && html`<${PenilaiCard} p=${p} set=${setP}/>`}
    ${groups.map(([s, d]) => html`<${Section}>Tahap ${s} • ${K.stage(s).title}<//>
      ${d.map((it, i) => { const k = `${s}:${i}`; return html`<${Card}><div class="row">
        <div class="chips grow"><button class=${'chip ' + (marks[k] === true ? 'on' : '')} onClick=${() => !done && setMarks({ ...marks, [k]: true })}>Lancar</button>
        <button class=${'chip ' + (marks[k] === false ? 'on' : '')} onClick=${() => !done && setMarks({ ...marks, [k]: false })}>Lupa</button></div>
        <div class="ar" style=${`font-size:36px;color:${marks[k] === true ? 'var(--ok)' : marks[k] === false ? 'var(--bad)' : 'var(--forest)'}`}>${it.text}</div></div><//>`; })}`)}
    ${stages.length > 0 && (!done ? html`<button class="btn block big" disabled=${Object.keys(marks).length < total || !idx} onClick=${submit}>Simpan muraja'ah</button>`
      : html`<${Card} gold>${done.map(([s, c, n]) => html`<div class="row"><span class="grow">Tahap ${s}: ${c}/${n} lancar</span>
          ${c * 3 >= n * 2 ? html`<${Pill} color="#059669">Terjaga<//>` : html`<button class="btn ghost" onClick=${() => go('/kunci/tahap/' + s)}>Ulangi tahap</button>`}</div>`)}<//>`)}
  <//>`;
}

// ============================== TAHAP 14: GERBANG SHOLAT ==============================
export function GerbangSholat() {
  const m = useMastery();
  const [p, setP] = usePenilai();
  const [items, setItems] = useState(null);
  const [, force] = useState(0);
  useEffect(() => { loadSholat().then(setItems); loadQuran().then(() => force(x => x + 1)); }, []);
  if (!items) return html`<${Page} title="Tahap 14 • Gerbang Sholat"><${Spinner}/><//>`;
  const keys = items.map(x => x.key);
  const isOk = k => (m[K.keySholat(k)] ? m[K.keySholat(k)][0] : 0) >= K.PASS;
  const doneCount = keys.filter(isOk).length;
  const passedAll = K.isPassed(m, K.SHOLAT);
  const mark = (it, lancar) => {
    const score = lancar ? 100 : 40;
    const list = [p.verified ? [K.keySholat(it.key), score] : [K.keyPractice(K.SHOLAT), score]];
    const others = keys.filter(k => k !== it.key).every(isOk);
    const completes = p.verified && lancar && others && !passedAll;
    if (completes) list.push([K.keyPassed(K.SHOLAT), 100]);
    const bd = save(completes ? 'kn:14:lulus' : 'kn:14:b:' + it.key, 'Gerbang Sholat • ' + it.title, score, p, list, { xp: completes ? 50 : lancar ? 5 : 1 });
    toast(completes ? 'Alhamdulillah, Gerbang Sholat lulus!' : (p.verified ? 'Tersimpan' : 'Latihan mandiri tersimpan') + (bd.total ? ` • +${bd.total} poin` : ''));
  };
  const q = getQuran();
  return html`<${Page} title="Tahap 14 • Gerbang Sholat">
    <${Card} gold>
      <h3>Bacaan sholat: ${doneCount}/${keys.length} lancar (disimak)</h3>
      <${Bar} value=${doneCount / keys.length * 100}/>
      <div class="small mt" style="font-style:italic">${K.stage(14).pesan}</div>
      ${passedAll ? html`<div class="bold mt" style="color:var(--ok)">Lulus Gerbang Sholat ✓</div>`
        : K.passedLevel(m) < 13 && html`<div class="tiny muted mt">Disarankan setelah Tahap 13, tetapi bacaan sholat boleh dilatih kapan saja.</div>`}
    <//>
    <${PenilaiCard} p=${p} set=${setP}/>
    ${items.map(it => html`<${Card}>
      <div class="row"><h3 class="grow">${it.title}</h3>${isOk(it.key) && html`<${Pill} color="#059669">Lancar ✓<//>`}</div>
      ${it.quran ? html`${q ? q[0].v.map((v, i) => html`<div class="ar verse">${v[0]} ${arabicNumber(i + 1)}</div>`) : html`<${Spinner}/>`}
          <button class="btn gold block mt" onClick=${() => go('/latih/1/1/7')}>🎤 Latihan Al-Fatihah (dengan penilaian)</button>`
        : html`<div class="ar verse">${it.ar}</div>${it.lt && html`<div class="small" style="font-style:italic">${it.lt}</div>`}${it.id && html`<div class="small muted">${it.id}</div>`}`}
      ${it.src && html`<div class="tiny muted">Sumber: ${it.src}</div>`}
      <div class="row mt"><button class="btn ok grow" onClick=${() => mark(it, true)}>Lancar</button><button class="btn warnline grow" onClick=${() => mark(it, false)}>Belum lancar</button></div>
    <//>`)}
    <div class="tiny muted">Makhraj dan tajwid tetap disimak guru/tutor. Penilaian otomatis hanya mengecek kesesuaian kata.</div>
  <//>`;
}
