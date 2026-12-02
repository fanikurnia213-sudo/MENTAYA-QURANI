// MENTA-QU Web — kerangka aplikasi, beranda, papan juara, peringkat, riwayat, profil.
import { html, render, useState, useEffect } from './vendor/preact-htm.js';
import { Page, Card, Section, Pill, Bar, Spinner, Ring, toast, go, fmt, fmtDate, fmtTime, catColor, initials, useAsync, Modal } from './ui.js';
import * as C from './cloud.js';
import { useStore, state, Months } from './cloud.js';
import { current, level, streakOf, dayStart } from './progress.js';
import * as K from './kunci.js';
import { KunciHome, KunciStage, KunciPeta, KunciUlang, GerbangSholat, useIndex, TAGLINE } from './kunciui.js';
import { SurahList, Reader, Latih } from './mengaji.js';
import { AdminRoutes } from './admin.js';
import { VERSION } from './config.js';

// ---------------- router ----------------
function useRoute() {
  const [h, set] = useState(location.hash.slice(1) || '/');
  useEffect(() => { const f = () => { set(location.hash.slice(1) || '/'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

function App() {
  const st = useStore();
  const route = useRoute();
  const wide = route.startsWith('/guru');
  useEffect(() => { document.getElementById('app').classList.toggle('wide', wide); }, [wide]);
  if (!st.session) return html`<${Login}/>`;
  const p = route.split('?')[0].split('/').filter(Boolean);
  let view;
  switch (p[0]) {
    case undefined: view = html`<${Home}/>`; break;
    case 'kunci':
      if (p[1] === 'tahap') { const n = +p[2] || 1; view = n >= 14 ? html`<${GerbangSholat}/>` : html`<${KunciStage} key=${n} n=${n}/>`; }
      else if (p[1] === 'peta') view = html`<${KunciPeta}/>`;
      else if (p[1] === 'ulang') view = html`<${KunciUlang}/>`;
      else view = html`<${KunciHome}/>`;
      break;
    case 'mengaji': view = html`<${SurahList}/>`; break;
    case 'surah': view = html`<${Reader} key=${p[1]} n=${+p[1] || 1}/>`; break;
    case 'latih': view = html`<${Latih} s=${+p[1] || 1} a=${+p[2] || 1} b=${+p[3] || +p[2] || 1}/>`; break;
    case 'peringkat': view = html`<${Leaderboard}/>`; break;
    case 'riwayat': view = html`<${History}/>`; break;
    case 'profil': view = html`<${Profile}/>`; break;
    case 'guru': view = st.session.role === 'admin' ? html`<${AdminRoutes} parts=${p.slice(1)}/>` : html`<${Home}/>`; break;
    default: view = html`<${Home}/>`;
  }
  return html`${st.proxy && st.session.role === 'admin' && html`<${ProxyBar}/>`}${view}`;
}

function ProxyBar() {
  return html`<div class="proxybar noprint"><span class="grow">Mode simak: ${state.proxy.name} (${state.proxy.kelas}) — latihan dicatat atas nama siswa ini</span>
    <button class="btn ghost" style="color:var(--forest-deep);min-height:30px" onClick=${() => { C.stopProxy(); go('/guru'); }}>Selesai</button></div>`;
}

// ---------------- logo ----------------
function Logos({ h = 44 }) {
  const b = state.branding;
  return html`<div class="logos row">
    <img src=${b.logo1 || 'img/logo-imtaq.png'} style=${`height:${h}px`} alt="Logo"/>
    <img src=${b.logo2 || 'img/logo-sekolah.png'} style=${`height:${h}px`} alt="Logo sekolah"/>
  </div>`;
}

// ============================== MASUK ==============================
function Login() {
  const st = useStore();
  const [tab, setTab] = useState('siswa');
  const [a, setA] = useState(''), [b, setB] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState(null);
  const submit = async e => {
    e.preventDefault(); setErr(null); setBusy(true);
    try { if (tab === 'siswa') await C.loginStudent(a, b); else await C.loginAdmin(a, b); go('/'); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return html`<div>
    <div class="login-hero">
      <div class="row" style="justify-content:center"><${Logos} h=${60}/></div>
      <div class="appname">${st.config.appName}</div>
      <div style="opacity:.9">${st.config.appTagline}</div>
      <div class="small" style="opacity:.75;margin-top:4px">${st.config.institution}</div>
    </div>
    <div class="page">
      <div class="chips"><button class=${'chip ' + (tab === 'siswa' ? 'on' : '')} onClick=${() => { setTab('siswa'); setErr(null); }}>Siswa</button>
        <button class=${'chip ' + (tab === 'guru' ? 'on' : '')} onClick=${() => { setTab('guru'); setErr(null); }}>Guru / Admin</button></div>
      <form class="card" onSubmit=${submit}>
        ${tab === 'siswa' ? html`
          <label class="lbl">NIS</label><input class="input" inputmode="numeric" autocomplete="username" value=${a} onInput=${e => setA(e.target.value.trim())} required/>
          <label class="lbl">PIN (dari guru)</label><input class="input" type="password" inputmode="numeric" autocomplete="current-password" value=${b} onInput=${e => setB(e.target.value.trim())} required/>`
        : html`
          <label class="lbl">Email</label><input class="input" type="email" autocomplete="username" value=${a} onInput=${e => setA(e.target.value)} required/>
          <label class="lbl">Kata sandi</label><input class="input" type="password" autocomplete="current-password" value=${b} onInput=${e => setB(e.target.value)} required/>`}
        ${err && html`<div class="banner red mt">${err}</div>`}
        <button class="btn block big mt2" disabled=${busy}>${busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
      <div class="small muted center">${tab === 'siswa' ? 'Belum punya NIS + PIN? Minta kepada guru PAI.' : 'Akun guru dibuat oleh admin MENTA-QU.'}</div>
      <${InstallHint}/>
    </div>
  </div>`;
}

function InstallHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return null;
  return html`<${Card}><div class="small"><b>📲 Jadikan seperti aplikasi:</b> ${ios ? 'di Safari, ketuk tombol Bagikan (kotak dengan panah ke atas) lalu pilih "Tambah ke Layar Utama".'
    : 'di Chrome, ketuk menu ⋮ lalu pilih "Tambahkan ke layar utama" / "Instal aplikasi". Tidak memakan memori seperti aplikasi biasa.'}</div><//>`;
}

// ============================== BERANDA ==============================
function Home() {
  const st = useStore();
  const s = st.session;
  const idx = useIndex();
  const prog = current();
  const m = prog.mastery;
  const passed = K.passedLevel(m), due = K.dueReviews(m);
  const xp = prog.practices.reduce((a, x) => a + (x.xp || 0), 0);
  const lvl = level(xp);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const ptsMonth = prog.practices.filter(x => x.at >= monthStart).reduce((a, x) => a + (x.lb || 0), 0);
  const streak = streakOf(prog);
  const h = new Date().getHours();
  const greet = h >= 3 && h <= 10 ? 'Selamat pagi' : h <= 14 ? 'Selamat siang' : h <= 17 ? 'Selamat sore' : 'Selamat malam';
  const sync = st.sync;
  const isAdmin = s.role === 'admin';
  return html`<div>
    <div class="hero">
      <div class="bg" style=${`background-image:url(${st.branding.background || 'img/foto-sekolah.jpg'})`}></div><div class="shade"></div>
      <div class="in">
        <div class="row"><div class="grow"><${Logos}/></div><button class="iconbtn" onClick=${() => go('/profil')} aria-label="Profil">⚙️</button></div>
        <div class="appname">${st.config.appName}</div>
        <div class="small" style="opacity:.85">${st.config.appTagline}</div>
        <div class="sync">${!sync.online ? `📴 Offline • ${sync.pending} aktivitas disimpan, dikirim saat online`
          : sync.pending ? `⏫ Mengirim ${sync.pending} aktivitas…` : sync.lastSync ? `✅ Tersinkron ${fmtTime(sync.lastSync)}` : '✅ Terhubung ke server sekolah'}</div>
        <div class="row mt2" onClick=${() => go('/profil')} style="cursor:pointer">
          <div class="avatar">${initials(s.name)}</div>
          <div><div style="opacity:.85">${greet},</div><div style="font-size:20px;font-weight:600">${s.name}</div></div>
        </div>
      </div>
    </div>
    <div class="page" style="padding-top:4px">
      ${sync.needRelogin && html`<div class="banner red">${sync.error} <button class="btn ghost" onClick=${() => C.logout()}>Masuk lagi</button></div>`}
      ${isAdmin && !st.proxy && html`<div class="bigaction" onClick=${() => go('/guru')}><div class="ic">🧑‍🏫</div><div><b>Panel Guru</b><span class="small">Akun siswa, pemantauan, peta kelas, simak siswa</span></div></div>`}
      <${HomeLeaderboard}/>
      <div class="card gold">
        <div class="row">
          <${Ring} score=${idx ? idx.fatihahReadable(passed) * 100 / idx.fatihahLevels.length : null} label="Al-Fatihah" color="#047857"/>
          <div class="grow">
            <div class="small muted">Metode KUNCI</div>
            <div style="font-size:20px;font-weight:700">Tahap ${passed}/14 lulus</div>
            <div class="small">${idx ? `±${fmt(idx.percent(passed))}% kata Al-Qur'an terbaca • ${idx.fatihahReadable(passed)}/29 kata Al-Fatihah` : 'Menghitung…'}</div>
            <div class="small bold mt" style="color:var(--gold)">Level ${lvl.level} • ${lvl.title}</div>
            <${Bar} value=${(xp - lvl.floor) * 100 / (lvl.next - lvl.floor)}/>
          </div>
        </div>
        <div class="grid3 mt">
          <div class="stat"><b>${ptsMonth}</b><span>poin bulan ini${isAdmin && !st.proxy ? ' (tidak dihitung)' : ''}</span></div>
          <div class="stat"><b>${streak} hari</b><span>beruntun</span></div>
          <div class="stat"><b>${xp}</b><span>XP</span></div>
        </div>
      </div>
      <div class="bigaction" onClick=${() => go('/kunci')}><div class="ic">🔑</div><div><b>Metode KUNCI</b><span class="small">${TAGLINE}</span></div></div>
      <div class="bigaction" onClick=${() => go('/mengaji')}><div class="ic">📖</div><div><b>Mengaji</b><span class="small">Baca, dengarkan murattal, dan nilai bacaanmu</span></div></div>
      <div class="grid3">
        ${[['🕌', 'Gerbang Sholat', '/kunci/tahap/14'], ['🔁', due.length ? `Muraja'ah (${due.length})` : "Muraja'ah", '/kunci/ulang'], ['🏆', 'Peringkat', '/peringkat'],
          ['🗺️', 'Pemetaan', '/kunci/peta'], ['📊', 'Riwayat', '/riwayat'], ['👤', 'Profil', '/profil']].map(([ic, l, r]) =>
          html`<div class="tile" onClick=${() => go(r)}><div class="ic">${ic}</div><span>${l}</span></div>`)}
      </div>
      <div class="center small muted">${st.config.institution}</div>
    </div>
  </div>`;
}

// ---------------- papan juara (beranda) ----------------
const MEDAL = ['#E6B422', '#B8C0C8', '#CD7F32'];
const shortName = n => { const p = (n || '-').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[1][0] + '.' : p[0]; };
const CATS = [['fastabiqul', 'Poin', 'poin'], ['konsisten', 'Konsisten', 'hari'], ['berkembang', 'Berkembang', 'poin']];

function HomeLeaderboard() {
  const st = useStore();
  const [cat, setCat] = useState('fastabiqul');
  const me = st.session.role === 'student' ? st.session.nis : null;
  const rows = useAsync(() => C.leaderboard(cat, Months.key(), 10), [cat, st.sync.lastSync]);
  const mine = useAsync(() => me ? C.myStat(me) : null, [me, st.sync.lastSync]);
  const rw = useAsync(() => C.reward(Months.previous(Months.key())), []);
  const unit = CATS.find(c => c[0] === cat)[2];
  const list = rows.data ? rows.data.filter(r => r.value > 0) : null;
  const t = new Date(), left = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate() - t.getDate();
  let my = null;
  if (me && mine.data && list && !list.some(r => r.nis === me)) {
    const v = cat === 'konsisten' ? mine.data.days : cat === 'berkembang' ? mine.data.imp : mine.data.pts;
    const tenth = list[9] ? list[9].value : null;
    my = `Kamu: ${v} ${unit}` + (tenth != null ? ` • butuh ${Math.max(1, tenth - v + 1)} lagi untuk masuk 10 besar` : v > 0 ? ' • segera tampil di papan juara' : ' • ayo masuk 10 besar!');
  }
  return html`<div class="lb" onClick=${() => go('/peringkat')}>
    <div class="row"><span style="font-size:28px">🏆</span><div class="grow"><div class="ttl">Juara Bulan Ini</div>
      <div class="tiny" style="opacity:.8">${Months.label(Months.key())}${left > 0 ? ` • sisa ${left} hari` : ' • hari terakhir!'}</div></div>
      <span class="small bold" style="color:var(--gold-soft)">Semua ›</span></div>
    <div class="seg" onClick=${e => e.stopPropagation()}>${CATS.map(([k, l]) => html`<button class=${cat === k ? 'on' : ''} onClick=${() => setCat(k)}>${l}</button>`)}</div>
    ${rows.loading ? html`<${Spinner}/>`
      : rows.error ? html`<div class="lbnote mt">Peringkat tampil saat ada internet. Latihanmu tetap tersimpan dan dikirim otomatis.</div>`
      : !list.length ? html`<div class="lbnote mt">Belum ada juara bulan ini. Jadilah yang pertama! Mengaji hari ini atau lulus satu tahap Metode KUNCI.</div>`
      : html`<div class="podium">${[1, 0, 2].map(i => {
          const r = list[i], hgt = [86, 64, 50][i], sz = i === 0 ? 66 : 54;
          return html`<div class="p">${r && html`
            ${i === 0 && html`<div style="font-size:22px">👑</div>`}
            <div class="av" style=${`width:${sz}px;height:${sz}px;background:${MEDAL[i]}`}><div style=${r.nis === me ? 'background:var(--gold);color:var(--forest-deep)' : ''}>${initials(r.name)}</div></div>
            <div class="nm ellipsis">${r.nis === me ? 'Kamu' : shortName(r.name)}</div>
            <div class="tiny ellipsis" style="opacity:.7">${r.kelas}</div>
            <div class="val" style=${`background:${MEDAL[i]}`}>${r.value} ${unit}</div>`}
            <div class="blk" style=${`height:${hgt}px;background:linear-gradient(${MEDAL[i]}, ${MEDAL[i]}88)`}>${i + 1}</div></div>`;
        })}</div>
        ${list.length > 3 && html`<div class="lbrest">${list.slice(3, 10).map((r, k) => html`<div class=${'r ' + (r.nis === me ? 'me' : '')}>
          <div class="n">${k + 4}</div><div class="grow"><div class="bold ellipsis small">${r.name || r.nis}${r.nis === me ? ' (kamu)' : ''}</div><div class="tiny" style="opacity:.65">${r.kelas}</div></div>
          <div class="small bold" style="color:var(--gold-soft)">${r.value} ${unit}</div></div>`)}</div>`}`}
    ${my && html`<div class="mine">🎯 ${my}</div>`}
    ${rw.data && rw.data.winners.length > 0 && html`<div class="lbrest small" style="padding:10px"><div class="bold" style="color:var(--gold-soft)">🎁 ${rw.data.title || 'Pemenang ' + Months.label(rw.data.month)}</div>
      ${rw.data.winners.slice(0, 3).map(w => html`<div>• ${w.name} (${w.kelas})${w.prize ? ': ' + w.prize : ''}</div>`)}</div>`}
    <div class="tiny mt" style="opacity:.75">💡 Lulus 1 tahap KUNCI +15 • Gerbang Sholat +30 • hadir setiap hari +10 • mengaji +1 per ayat</div>
  </div>`;
}

// ============================== PERINGKAT ==============================
function Leaderboard() {
  const st = useStore();
  const [cat, setCat] = useState('fastabiqul');
  const [month, setMonth] = useState(Months.key());
  const [reload, setReload] = useState(0);
  const rows = useAsync(() => C.leaderboard(cat, month, 10, reload > 0), [cat, month, reload]);
  const me = st.session.role === 'student' ? st.session.nis : null;
  const mine = useAsync(() => me ? C.myStat(me) : null, [me, reload]);
  const unit = CATS.find(c => c[0] === cat)[2];
  const prev = Months.previous(Months.key());
  return html`<${Page} title="Peringkat" actions=${html`<button class="iconbtn" onClick=${() => setReload(r => r + 1)}>⟳</button>`}>
    <div class="chips">${[['fastabiqul', 'Poin Terbanyak'], ['konsisten', 'Paling Konsisten'], ['berkembang', 'Paling Berkembang']].map(([k, l]) =>
      html`<button class=${'chip ' + (cat === k ? 'on' : '')} onClick=${() => setCat(k)}>${l}</button>`)}</div>
    <div class="chips"><button class=${'chip ' + (month === Months.key() ? 'on' : '')} onClick=${() => setMonth(Months.key())}>Bulan ini</button>
      <button class=${'chip ' + (month === prev ? 'on' : '')} onClick=${() => setMonth(prev)}>${Months.label(prev)}</button></div>
    ${mine.data && html`<${Card} gold><b>Capaianmu bulan ini</b><div class="grid3 mt">
      <div class="stat"><b>${mine.data.pts}</b><span>poin</span></div><div class="stat"><b>${mine.data.days}</b><span>hari aktif</span></div><div class="stat"><b>${mine.data.imp}</b><span>berkembang</span></div></div><//>`}
    <${Section}>Top 10 • ${Months.label(month)}<//>
    ${rows.loading ? html`<${Spinner}/>` : rows.error ? html`<div class="banner red">Tidak dapat memuat peringkat: ${rows.error}</div>`
      : !rows.data.filter(r => r.value > 0).length ? html`<div>Belum ada data untuk kategori ini.</div>`
      : rows.data.filter(r => r.value > 0).map((r, i) => html`<div class="list-row" style=${r.nis === me ? 'background:#FEF3C7' : ''}>
          <div class="badge-num" style=${i < 3 ? `background:${MEDAL[i]};color:#fff;border-color:${MEDAL[i]};border-radius:50%` : 'border-radius:50%'}>${i + 1}</div>
          <div class="grow"><div class="bold">${r.name || r.nis}</div><div class="small muted">${r.kelas}</div></div><b style="color:var(--emerald)">${r.value} ${unit}</b></div>`)}
    <div class="small muted">Cara poin dihitung: berlatih pertama setiap hari +10 (bonus beruntun s.d. +14), setiap latihan +1–10, lulus tahap Metode KUNCI +15 (Gerbang Sholat +30, juga dihitung sebagai perkembangan), menguasai ayat baru +2, nilai naik +1–10. Maksimal ${st.config.dailyPointCap} poin/hari.</div>
  <//>`;
}

// ============================== RIWAYAT ==============================
function History() {
  useStore();
  const [kind, setKind] = useState(null);
  const list = current().practices.filter(x => x.kind !== 'BONUS' && (!kind || x.kind === kind)).slice().reverse();
  return html`<${Page} title="Riwayat Latihan">
    <div class="chips">${[[null, 'Semua'], ['KUNCI', 'KUNCI'], ['QURAN', 'Mengaji']].map(([k, l]) => html`<button class=${'chip ' + (kind === k ? 'on' : '')} onClick=${() => setKind(k)}>${l}</button>`)}</div>
    ${!list.length && html`<div class="muted">Belum ada latihan di perangkat ini.</div>`}
    ${list.slice(0, 150).map(x => html`<${Card}><div class="row"><div class="grow"><div class="bold">${x.title}</div>
        <div class="tiny muted">${fmtDate(x.at)} ${fmtTime(x.at)} • ${x.assessor || '-'}${x.lb ? ` • +${x.lb} poin` : ''}</div></div>
        ${x.score != null && html`<div class="center"><b style=${`color:${catColor(x.category)};font-size:18px`}>${fmt(x.score)}</b><div class="tiny" style=${`color:${catColor(x.category)}`}>${x.category}</div></div>`}</div><//>`)}
    <div class="tiny muted">Riwayat lengkap tersimpan di perangkat ini. Kemajuan tahap KUNCI dan poin juga tersimpan di server sekolah.</div>
  <//>`;
}

// ============================== PROFIL ==============================
function Profile() {
  const st = useStore();
  const s = st.session;
  const [name, setName] = useState(s.name);
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState(false);
  const saveName = async () => { try { await C.updateMyName(name); toast('Nama tersimpan'); } catch (e) { toast(e.message); } };
  const savePw = async () => { try { await C.changeMyPassword(pw); setPw(''); toast('Kata sandi diganti'); } catch (e) { toast(e.message); } };
  return html`<${Page} title="Profil">
    <${Card} gold><div class="row"><div class="avatar">${initials(s.name)}</div><div class="grow"><div class="bold">${s.name}</div>
      <div class="small muted">${s.role === 'student' ? `NIS ${s.nis} • Kelas ${s.kelas}` : `Guru/Admin • ${s.email}`}</div></div></div><//>
    ${s.role === 'student' && html`<${Card}><label class="lbl">Nama tampilan (di papan peringkat)</label>
      <div class="row"><input class="input grow" value=${name} onInput=${e => setName(e.target.value)}/><button class="btn" disabled=${!name.trim() || name === s.name} onClick=${saveName}>Simpan</button></div><//>`}
    ${s.role === 'admin' && html`<${Card}><label class="lbl">Ganti kata sandi (min. 6 karakter)</label>
      <div class="row"><input class="input grow" type="password" value=${pw} onInput=${e => setPw(e.target.value)}/><button class="btn" disabled=${pw.length < 6} onClick=${savePw}>Ganti</button></div><//>`}
    <${InstallHint}/>
    <${Card}><div class="small">Antrean data: ${st.sync.pending} aktivitas • ${st.sync.online ? 'online' : 'offline'}${st.sync.error ? ' • ' + st.sync.error : ''}</div>
      <button class="btn outline block mt" onClick=${() => { C.flush(); C.pullAll(); toast('Menyinkronkan…'); }}>Sinkronkan sekarang</button><//>
    <button class="btn red block" onClick=${() => setConfirm(true)}>Keluar</button>
    ${confirm && html`<${Modal} onClose=${() => setConfirm(false)}><h3>Keluar dari akun?</h3>
      ${st.sync.pending > 0 && html`<div class="banner red mt">Masih ada ${st.sync.pending} aktivitas yang belum terkirim. Sambungkan internet dulu agar tidak hilang.</div>`}
      <div class="row mt2"><button class="btn outline grow" onClick=${() => setConfirm(false)}>Batal</button><button class="btn red grow" onClick=${async () => { await C.logout(); go('/'); }}>Keluar</button></div><//>`}
    <div class="tiny muted center">MENTA-QU Web ${VERSION} • Teks Al-Qur'an: Mushaf Madinah (QuranEnc, CC BY-SA 4.0) • Terjemahan Kemenag RI • Murattal EveryAyah.com • Font Amiri (OFL)</div>
  <//>`;
}

render(html`<${App}/>`, document.getElementById('app'));
if (state.session) C.pullAll();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
