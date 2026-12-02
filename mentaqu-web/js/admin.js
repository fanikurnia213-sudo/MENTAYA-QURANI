// Panel Guru: akun siswa (impor, PIN, kartu login), pemantauan & peta kelas, detail siswa, simak atas nama siswa, akun guru.
import { html, useState, useEffect, useMemo } from './vendor/preact-htm.js';
import { Page, Card, Section, Pill, Spinner, toast, go, fmt, fmtDate, fmtTime, catColor, useAsync, Modal } from './ui.js';
import * as C from './cloud.js';
import { useStore, state, Months } from './cloud.js';
import { dayStart } from './progress.js';

export function AdminRoutes({ parts }) {
  useStore();
  const [a, b] = parts;
  if (a === 'siswa' && b) return html`<${StudentDetail} key=${b} nis=${decodeURIComponent(b)}/>`;
  if (a === 'siswa') return html`<${Students}/>`;
  if (a === 'pantau') return html`<${Monitor}/>`;
  if (a === 'kartu') return html`<${LoginCards}/>`;
  if (a === 'akun') return html`<${Admins}/>`;
  return html`<${AdminHome}/>`;
}

function AdminHome() {
  return html`<${Page} title="Panel Guru">
    <${Card} gold><b>Assalamu'alaikum, ${state.session.name}</b>
      <div class="small muted">Kelola akun siswa, pantau perkembangan, dan simak bacaan siswa langsung dari HP atau laptop.</div><//>
    <div class="grid2">
      ${[['👥', 'Akun Siswa', 'Tambah, impor Excel, PIN', '/guru/siswa'], ['📈', 'Pemantauan', 'Aktivitas & peta kelas KUNCI', '/guru/pantau'],
        ['🪪', 'Kartu Login', 'Cetak NIS + PIN + QR', '/guru/kartu'], ['🧑‍🏫', 'Akun Guru', 'Tambah guru lain', '/guru/akun']].map(([ic, t, s, r]) =>
        html`<div class="tile" style="padding:16px 10px" onClick=${() => go(r)}><div class="ic">${ic}</div><div class="bold">${t}</div><div class="tiny muted">${s}</div></div>`)}
    </div>
    <${Card}><b>Menyimak siswa</b><div class="small muted">Buka Akun Siswa → pilih siswa → "Simak Metode KUNCI" atau "Simak mengaji". Semua penilaian Anda tercatat atas nama siswa tersebut dan otomatis dihitung lulus (disimak guru).</div><//>
  <//>`;
}

// ============================== AKUN SISWA ==============================
function parseStudents(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(x => String(x ?? '').trim().toLowerCase());
  const col = (...keys) => head.findIndex(h => keys.some(k => h === k || h.startsWith(k)));
  let iNis = col('nis', 'nisn', 'no induk', 'nomor induk'), iNama = col('nama', 'name'), iKelas = col('kelas', 'rombel', 'class');
  const iJk = col('l/p', 'jk', 'jenis kelamin', 'gender', 'lp'), iPin = col('pin');
  const hasHeader = iNis >= 0 && iNama >= 0;
  if (!hasHeader) { iNis = 0; iNama = 1; iKelas = 2; }
  const seen = new Set(), out = [];
  for (const r of rows.slice(hasHeader ? 1 : 0)) {
    const at = i => (i >= 0 && i < r.length ? String(r[i] ?? '').trim() : '');
    const nis = at(iNis).replace(/[^A-Za-z0-9]/g, ''), nama = at(iNama);
    if (nis.length < 3 || !nama || seen.has(nis)) continue;
    seen.add(nis);
    const pin = at(iPin).replace(/\D/g, '');
    out.push({ nis, name: nama, kelas: at(iKelas) || 'Tanpa kelas', gender: at(iJk).toUpperCase().slice(0, 1), active: true, pin: pin.length >= 4 && pin.length <= 8 ? pin : '' });
  }
  return out;
}
function parseCsv(text) {
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  return text.split(/\r?\n/).filter(l => l.trim()).map(l => {
    const out = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out;
  });
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat ' + src)); document.head.appendChild(s); });
}

function Students() {
  const [reload, setReload] = useState(0);
  const cls = useAsync(() => C.classes(), [reload]);
  const [kelas, setKelas] = useState(sessionStorage.getItem('mq_kelas') || '');
  const list = useAsync(() => kelas ? C.students(kelas) : Promise.resolve([]), [kelas, reload]);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [imp, setImp] = useState(null);
  useEffect(() => { sessionStorage.setItem('mq_kelas', kelas); }, [kelas]);
  const onFile = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      let rows;
      if (/\.csv$|\.txt$/i.test(f.name)) rows = parseCsv(await f.text());
      else {
        if (!window.XLSX) await loadScript('js/vendor/xlsx.full.min.js');
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
        rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
      }
      const st = parseStudents(rows);
      if (!st.length) { toast('Tidak ada data siswa yang terbaca. Pastikan ada kolom NIS dan Nama.'); return; }
      setImp({ list: st, done: 0, busy: false });
    } catch (x) { toast(x.message); }
  };
  const doImport = async () => {
    setImp(s => ({ ...s, busy: true }));
    try {
      await C.importStudents(imp.list.map(s => [s, s.pin || C.newPin()]), d => setImp(s => ({ ...s, done: d })));
      toast(`${imp.list.length} siswa diimpor`); setImp(null); setReload(r => r + 1);
    } catch (x) { toast('Gagal: ' + x.message); setImp(s => ({ ...s, busy: false })); }
  };
  const shown = (list.data || []).filter(s => !q || s.name.toLowerCase().includes(q.toLowerCase()) || s.nis.includes(q));
  return html`<${Page} title="Akun Siswa">
    <div class="row wrap">
      <button class="btn" onClick=${() => setEdit({ isNew: true, nis: '', name: '', kelas, gender: '', active: true, pin: C.newPin() })}>＋ Siswa baru</button>
      <label class="btn outline">⬆ Impor Excel/CSV<input type="file" accept=".xlsx,.xls,.csv,.txt" style="display:none" onChange=${onFile}/></label>
      ${kelas && html`<button class="btn outline" onClick=${() => go('/guru/kartu?kelas=' + encodeURIComponent(kelas))}>🪪 Kartu login</button>`}
    </div>
    <div class="tiny muted">Format impor: kolom <b>NIS</b>, <b>Nama</b>, <b>Kelas</b>, <b>L/P</b> (opsional), <b>PIN</b> (opsional, dibuat otomatis bila kosong).</div>
    <label class="lbl">Kelas</label>
    ${cls.loading ? html`<${Spinner}/>` : html`<select class="input" value=${kelas} onChange=${e => setKelas(e.target.value)}>
      <option value="">— pilih kelas —</option>${(cls.data || []).map(k => html`<option value=${k}>${k}</option>`)}</select>`}
    ${cls.error && html`<div class="banner red">${cls.error}</div>`}
    ${kelas && html`<input class="input" placeholder="Cari nama/NIS" value=${q} onInput=${e => setQ(e.target.value)}/>`}
    ${list.loading && kelas ? html`<${Spinner}/>` : list.error ? html`<div class="banner red">${list.error}</div>` : html`
      ${kelas && html`<div class="small muted">${shown.length} siswa</div>`}
      ${shown.map(s => html`<div class="list-row" onClick=${() => go('/guru/siswa/' + encodeURIComponent(s.nis))}>
        <div class="grow"><div class="bold">${s.name} ${!s.active && html`<${Pill} color="#DC2626">nonaktif<//>`}</div><div class="small muted">NIS ${s.nis} • ${s.kelas} ${s.gender}</div></div>
        <div class="small" style="font-family:monospace">PIN ${s.pin || '—'}</div></div>`)}`}
    ${edit && html`<${StudentForm} init=${edit} classes=${cls.data || []} onClose=${() => setEdit(null)} onSaved=${() => { setEdit(null); setReload(r => r + 1); }}/>`}
    ${imp && html`<${Modal} onClose=${() => !imp.busy && setImp(null)}>
      <h3>Impor ${imp.list.length} siswa</h3>
      <div class="small muted">Siswa dengan NIS yang sudah ada akan diperbarui datanya dan PIN-nya diganti.</div>
      <table class="tbl mt"><tr><th>NIS</th><th>Nama</th><th>Kelas</th></tr>${imp.list.slice(0, 8).map(s => html`<tr><td>${s.nis}</td><td>${s.name}</td><td>${s.kelas}</td></tr>`)}</table>
      ${imp.list.length > 8 && html`<div class="small muted">…dan ${imp.list.length - 8} lainnya</div>`}
      ${imp.busy && html`<div class="mt">Mengirim ${imp.done}/${imp.list.length}…</div>`}
      <div class="row mt2"><button class="btn outline grow" disabled=${imp.busy} onClick=${() => setImp(null)}>Batal</button><button class="btn grow" disabled=${imp.busy} onClick=${doImport}>Impor</button></div>
    <//>`}
  <//>`;
}

function StudentForm({ init, classes, onClose, onSaved }) {
  const [s, set] = useState(init);
  const [resetPin, setResetPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (s.nis.length < 3 || !s.name.trim() || !s.kelas.trim()) { toast('Isi NIS (min. 3), nama, dan kelas'); return; }
    setBusy(true);
    try {
      const pin = s.isNew ? s.pin : resetPin ? C.newPin() : null;
      await C.saveStudent({ nis: s.nis, name: s.name.trim(), kelas: s.kelas.trim(), gender: s.gender, active: s.active }, pin, !!s.isNew);
      toast(pin ? `Tersimpan • PIN: ${pin}` : 'Tersimpan'); onSaved();
    } catch (x) { toast('Gagal: ' + x.message); }
    setBusy(false);
  };
  return html`<${Modal} onClose=${onClose}>
    <h3>${s.isNew ? 'Siswa baru' : 'Ubah data siswa'}</h3>
    <label class="lbl">NIS</label><input class="input" value=${s.nis} disabled=${!s.isNew} onInput=${e => set({ ...s, nis: e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 20) })}/>
    <label class="lbl">Nama lengkap</label><input class="input" value=${s.name} onInput=${e => set({ ...s, name: e.target.value })}/>
    <label class="lbl">Kelas (mis. X-1)</label><input class="input" list="kelaslist" value=${s.kelas} onInput=${e => set({ ...s, kelas: e.target.value })}/>
    <datalist id="kelaslist">${classes.map(k => html`<option value=${k}/>`)}</datalist>
    <div class="chips mt">${[['L', 'Laki-laki'], ['P', 'Perempuan']].map(([g, l]) => html`<button class=${'chip ' + (s.gender === g ? 'on' : '')} onClick=${() => set({ ...s, gender: g })}>${l}</button>`)}</div>
    ${s.isNew ? html`<div class="banner mt">PIN awal: <b style="font-family:monospace;font-size:18px">${s.pin}</b></div>`
      : html`<label class="row mt"><input type="checkbox" checked=${resetPin} onChange=${e => setResetPin(e.target.checked)}/> Buat PIN baru</label>
        <label class="row"><input type="checkbox" checked=${s.active} onChange=${e => set({ ...s, active: e.target.checked })}/> Akun aktif</label>`}
    <div class="row mt2"><button class="btn outline grow" onClick=${onClose}>Batal</button><button class="btn grow" disabled=${busy} onClick=${save}>${busy ? 'Menyimpan…' : 'Simpan'}</button></div>
  <//>`;
}

function StudentDetail({ nis }) {
  const [reload, setReload] = useState(0);
  const acc = useAsync(() => C.student(nis), [nis, reload]);
  const stat = useAsync(() => C.statOf(nis), [nis, reload]);
  const acts = useAsync(() => C.activities(nis, 40), [nis, reload]);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(false);
  const a = acc.data;
  const simak = async path => { await C.startProxy(a); go(path); };
  const resetPin = async () => { const pin = C.newPin(); try { await C.saveStudent(a, pin, false); toast('PIN baru: ' + pin); setReload(r => r + 1); } catch (x) { toast(x.message); } };
  const remove = async () => { try { await C.deleteStudent(nis); toast('Akun dihapus'); go('/guru/siswa'); } catch (x) { toast(x.message); } };
  return html`<${Page} title=${a ? a.name : 'Siswa ' + nis}>
    ${acc.loading ? html`<${Spinner}/>` : !a ? html`<div class="banner red">${acc.error || 'Siswa tidak ditemukan'}</div>` : html`
      <${Card} gold>
        <h3>${a.name}</h3>
        <div class="small">NIS ${a.nis} • Kelas ${a.kelas} ${a.gender} • ${a.active ? 'Aktif' : 'Nonaktif'}</div>
        ${a.pin && html`<div class="bold mt" style="color:var(--forest)">PIN: <span style="font-family:monospace">${a.pin}</span></div>`}
        ${stat.data && html`<div class="small mt">Bulan ${Months.label(Months.key())}: ${stat.data.pts} poin • ${stat.data.days} hari aktif • ${stat.data.act} latihan • ${stat.data.ver} ayat • rata-rata ${fmt(stat.data.avg)}</div>
          <div class="small">Beruntun ${stat.data.streak} hari • total poin ${stat.data.ptsAll}</div>
          <div class="small bold" style="color:var(--gold)">${stat.data.kunci > 0 ? `Metode KUNCI: lulus sampai tahap ${stat.data.kunci} dari 14` : 'Metode KUNCI: belum ada tahap yang lulus'}</div>`}
      <//>
      <button class="btn big block" onClick=${() => simak('/kunci')}>🔑 Simak Metode KUNCI (pemetaan / uji tahap)</button>
      <button class="btn outline block" onClick=${() => simak('/mengaji')}>📖 Simak mengaji (dicatat atas namanya)</button>
      <div class="grid2">
        <button class="btn outline" onClick=${() => setEdit({ ...a, isNew: false })}>Ubah data</button>
        <button class="btn outline" onClick=${resetPin}>Reset PIN</button>
        <button class="btn outline" onClick=${async () => { try { await C.saveStudent({ ...a, active: !a.active }, null, false); setReload(r => r + 1); } catch (x) { toast(x.message); } }}>${a.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
        <button class="btn outline" onClick=${() => go('/guru/kartu?nis=' + encodeURIComponent(a.nis))}>Kartu login</button>
      </div>
      <${Section}>Aktivitas terbaru<//>
      ${acts.loading ? html`<${Spinner}/>` : !(acts.data || []).length ? html`<div class="muted">Belum ada aktivitas tercatat.</div>`
        : acts.data.map(x => html`<${Card}><div class="row"><div class="grow"><div class="bold small">${x.title}</div>
            <div class="tiny muted">${fmtDate(x.at)} ${fmtTime(x.at)} • oleh ${x.by || 'siswa'}${x.pts ? ` • +${x.pts} poin` : ''}</div></div>
            ${x.score != null && html`<b style=${`color:${catColor(x.category)}`}>${fmt(x.score)}</b>`}</div><//>`)}
      <button class="btn ghost" style="color:var(--bad)" onClick=${() => setDel(true)}>Hapus akun siswa</button>
      ${edit && html`<${StudentForm} init=${edit} classes=${[]} onClose=${() => setEdit(null)} onSaved=${() => { setEdit(null); setReload(r => r + 1); }}/>`}
      ${del && html`<${Modal} onClose=${() => setDel(false)}><h3>Hapus akun ${a.name}?</h3><div class="small muted">Semua riwayat dan poin siswa ini ikut terhapus dan tidak bisa dikembalikan.</div>
        <div class="row mt2"><button class="btn outline grow" onClick=${() => setDel(false)}>Batal</button><button class="btn red grow" onClick=${remove}>Hapus</button></div><//>`}`}
  <//>`;
}

// ============================== PEMANTAUAN ==============================
function Monitor() {
  const [tab, setTab] = useState('kelas');
  const [reload, setReload] = useState(0);
  const cls = useAsync(() => C.classes(), []);
  const [kelas, setKelas] = useState(sessionStorage.getItem('mq_kelas') || '');
  const rows = useAsync(() => tab === 'terbaru' ? C.monitor(80) : kelas ? C.statsByClass(kelas).then(l => l.sort((a, b) => b.pts - a.pts)) : Promise.resolve([]), [tab, kelas, reload]);
  const today = dayStart();
  const r = rows.data || [];
  const band = [['Belum lulus tahap 1', x => x.kunci === 0, '#9CA3AF'], ['Gerbang huruf (lulus 1–6)', x => x.kunci >= 1 && x.kunci <= 6, '#D97706'],
    ['Harakat lanjut (lulus 7–12)', x => x.kunci >= 7 && x.kunci <= 12, '#2563EB'], ['Lancar membaca (lulus 13)', x => x.kunci === 13, '#059669'], ['Lulus Gerbang Sholat (14)', x => x.kunci >= 14, '#C9A227']];
  return html`<${Page} title="Pemantauan Siswa" actions=${html`<button class="iconbtn" onClick=${() => setReload(x => x + 1)}>⟳</button>`}>
    <div class="chips"><button class=${'chip ' + (tab === 'kelas' ? 'on' : '')} onClick=${() => setTab('kelas')}>Rekap & peta per kelas</button>
      <button class=${'chip ' + (tab === 'terbaru' ? 'on' : '')} onClick=${() => setTab('terbaru')}>Aktivitas terbaru</button></div>
    ${tab === 'kelas' && html`<select class="input" value=${kelas} onChange=${e => { setKelas(e.target.value); sessionStorage.setItem('mq_kelas', e.target.value); }}>
      <option value="">— pilih kelas —</option>${(cls.data || []).map(k => html`<option value=${k}>${k}</option>`)}</select>`}
    ${rows.loading ? html`<${Spinner}/>` : rows.error ? html`<div class="banner red">Gagal memuat: ${rows.error}</div>` : html`
      ${tab === 'kelas' && kelas && r.length > 0 && html`
        <${Card}><b>Kelas ${kelas} • ${r.length} siswa</b><div class="small">Belajar hari ini: ${r.filter(x => x.lastAt >= today).length} • Aktif bulan ini: ${r.filter(x => x.days > 0).length} • Belum aktif bulan ini: ${r.filter(x => !x.days).length}</div><//>
        <${Card} gold><b>Peta Metode KUNCI kelas ${kelas}</b>
          ${band.map(([l, f, c]) => { const n = r.filter(f).length; return html`<div class="mt"><div class="row small"><span class="grow">${l}</span><b>${n} siswa</b></div>
            <div class="bar"><div style=${`width:${n * 100 / r.length}%;background:${c}`}></div></div></div>`; })}
          <div class="tiny muted mt">Gunakan peta ini untuk membentuk kelompok tutor sebaya: siswa yang sudah lulus tahap tinggi menyimak teman di tahap bawah.</div><//>`}
      ${r.map(x => html`<div class="list-row" onClick=${() => go('/guru/siswa/' + encodeURIComponent(x.nis))}>
        <div class="grow"><div class="bold">${x.name || x.nis}</div><div class="tiny muted">${x.kelas} • NIS ${x.nis}</div>
          <div class="small ellipsis">${x.lastAt ? `${x.lastAt >= today ? 'Hari ini' : fmtDate(x.lastAt)} ${fmtTime(x.lastAt)} • ${x.lastTitle}` : html`<span style="color:var(--bad)">Belum ada aktivitas</span>`}</div></div>
        <div style="text-align:right"><div class="bold" style="color:var(--forest)">${x.pts} poin</div><div class="tiny">${x.days} hari aktif</div>
          ${x.kunci > 0 && html`<div class="tiny bold" style="color:var(--gold)">KUNCI ${x.kunci}/14</div>`}</div></div>`)}`}
    <div class="tiny muted">Data diperbarui saat HP siswa online. Latihan offline tersimpan di HP siswa dan terkirim otomatis ketika terhubung internet.</div>
  <//>`;
}

// ============================== KARTU LOGIN ==============================
function LoginCards() {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const kelas = params.get('kelas'), nis = params.get('nis');
  const cls = useAsync(() => C.classes(), []);
  const [k, setK] = useState(kelas || '');
  const list = useAsync(async () => nis ? [await C.student(nis)].filter(Boolean) : k ? C.students(k) : [], [k, nis]);
  const [qrReady, setQrReady] = useState(!!window.qrcode);
  useEffect(() => { if (!window.qrcode) loadScript('js/vendor/qrcode.js').then(() => setQrReady(true)).catch(() => {}); }, []);
  const url = location.origin + location.pathname;
  const qr = useMemo(() => { if (!qrReady) return ''; const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0 }); }, [qrReady]);
  return html`<${Page} title="Kartu Login">
    <div class="noprint col">
      ${!nis && html`<select class="input" value=${k} onChange=${e => setK(e.target.value)}><option value="">— pilih kelas —</option>${(cls.data || []).map(c => html`<option value=${c}>${c}</option>`)}</select>`}
      <button class="btn" disabled=${!list.data || !list.data.length} onClick=${() => window.print()}>🖨 Cetak / simpan PDF</button>
      <div class="tiny muted">Kartu memuat alamat web MENTA-QU (QR), NIS, dan PIN. Bagikan kepada siswa secara pribadi.</div>
    </div>
    ${list.loading ? html`<${Spinner}/>` : html`<div class="cards-print">${(list.data || []).map(s => html`<div class="lcard">
      <div class="qr" dangerouslySetInnerHTML=${{ __html: qr }}></div>
      <div class="grow"><div class="tiny bold" style="color:var(--emerald)">${state.config.appName} • ${state.config.institution}</div>
        <div class="bold">${s.name}</div><div class="small">Kelas ${s.kelas}</div>
        <div class="small">NIS: <b style="font-family:monospace">${s.nis}</b></div><div class="small">PIN: <b style="font-family:monospace">${s.pin || '(reset PIN)'}</b></div>
        <div class="tiny muted" style="word-break:break-all">${url}</div></div></div>`)}</div>`}
  <//>`;
}

// ============================== AKUN GURU ==============================
function Admins() {
  const [reload, setReload] = useState(0);
  const list = useAsync(() => C.admins(), [reload]);
  const [f, setF] = useState({ name: '', email: '', pw: '' });
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try { await C.addAdmin(f.name, f.email, f.pw); toast('Akun guru dibuat'); setF({ name: '', email: '', pw: '' }); setReload(r => r + 1); }
    catch (x) { toast(x.message); }
    setBusy(false);
  };
  return html`<${Page} title="Akun Guru">
    ${list.loading ? html`<${Spinner}/>` : (list.data || []).map(a => html`<div class="list-row"><div class="avatar" style="width:36px;height:36px;font-size:14px">🧑‍🏫</div>
      <div class="grow"><div class="bold">${a.name}</div><div class="small muted">${a.email}</div></div></div>`)}
    <${Card} gold><b>Tambah guru/admin</b>
      <label class="lbl">Nama</label><input class="input" value=${f.name} onInput=${e => setF({ ...f, name: e.target.value })}/>
      <label class="lbl">Email</label><input class="input" type="email" value=${f.email} onInput=${e => setF({ ...f, email: e.target.value })}/>
      <label class="lbl">Kata sandi awal (min. 6)</label><input class="input" value=${f.pw} onInput=${e => setF({ ...f, pw: e.target.value })}/>
      <button class="btn block mt" disabled=${busy || !f.name.trim() || !f.email.includes('@') || f.pw.length < 6} onClick=${add}>${busy ? 'Membuat…' : 'Buat akun'}</button>
      <div class="tiny muted mt">Guru baru bisa masuk lewat tab "Guru / Admin" lalu mengganti kata sandinya di Profil.</div><//>
  <//>`;
}
