# MENTA-QU Web — Media Edukasi dan Teknologi Al-Qur'an

Versi web MENTA-QU untuk SMA Negeri 1 Mentaya Hilir Selatan. Bisa dibuka di **HP Android, iPhone, dan laptop** tanpa instal. Tujuannya membantu siswa **membaca Al-Qur'an, mengaji, dan sholat dengan benar** melalui **Metode KUNCI**.

Versi web memakai **server Firebase yang sama** dengan aplikasi Android: akun NIS + PIN, akun guru, poin, dan papan peringkat tetap tersambung.

## Isi tahap 1
**Untuk siswa**
- Masuk dengan NIS + PIN dari guru
- **Metode KUNCI** (14 tahap, 5 langkah K-U-N-C-I), tes pemetaan awal, muraja'ah terjadwal, dan **Gerbang Sholat** (Al-Fatihah + 11 bacaan sholat)
- **Mengaji**: 114 surah + terjemahan Kemenag, murattal 5 qari, rekam & dengar sendiri
- **Penilaian** oleh guru, tutor sebaya, atau mandiri, jadi setiap latihan pasti mendapat skor dan poin. Penilaian AI otomatis tersedia di browser yang mendukung (percobaan).
- **Papan Juara** (podium juara 1–3) di Beranda, peringkat lengkap, dan riwayat latihan
- Tetap bisa dipakai **tanpa sinyal**. Latihan disimpan di HP lalu dikirim otomatis saat online.

**Untuk guru** (masuk lewat tab "Guru / Admin")
- Akun siswa: tambah, ubah, reset PIN, nonaktifkan, hapus, **impor dari Excel/CSV**
- **Kartu login** berisi NIS, PIN, dan QR alamat web, siap dicetak
- **Pemantauan** dan **peta kelas Metode KUNCI** untuk membentuk kelompok tutor sebaya
- **Simak atas nama siswa**: penilaian guru langsung tercatat untuk siswa tersebut
- Tambah akun guru lain dan ganti kata sandi

## Cara memasang di GitHub Pages (gratis)
1. Buat repository **baru** di GitHub, misalnya `mentaqu`, dengan visibilitas **Public**. GitHub Pages gratis hanya untuk repository publik. Ini aman karena di folder ini tidak ada data rahasia: kunci Web API Firebase memang bersifat publik, dan keamanan data dijaga oleh Firestore Rules.
2. Klik **Add file → Upload files**, lalu unggah **seluruh isi** folder ini (`index.html` harus ada di bagian paling atas, bukan di dalam subfolder). Klik **Commit changes**.
3. Buka **Settings → Pages**. Pada *Build and deployment*, pilih **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**, lalu **Save**.
4. Tunggu 1–3 menit. Alamatnya akan muncul, misalnya `https://namaakun.github.io/mentaqu/`.
5. Buka alamat itu, masuk sebagai guru, lalu cetak **Kartu Login** per kelas. QR di kartu otomatis berisi alamat ini.

### Memperbarui aplikasi
Unggah file yang berubah ke repository yang sama. Setelah itu, **naikkan nomor versi** di baris pertama `sw.js` (misalnya `mentaqu-web-1.0.1`) agar HP siswa mengambil versi baru.

### Bila siswa tidak bisa masuk
- **"API key ... blocked/referer"**: buka Google Cloud Console → APIs & Services → Credentials → API key proyek → Application restrictions. Pilih *None*, atau tambahkan alamat `https://namaakun.github.io/*`.
- **"Metode login belum diaktifkan"**: di Firebase → Authentication → Sign-in method, aktifkan **Anonymous** (untuk siswa) dan **Email/Password** (untuk guru).
- Firestore Rules tidak perlu diubah; aturan yang sama dengan versi Android sudah cukup.

## Cara siswa memasang di layar utama
- **Android (Chrome):** buka alamat web → menu ⋮ → **Tambahkan ke layar utama** / **Instal aplikasi**.
- **iPhone (Safari):** buka alamat web → tombol **Bagikan** → **Tambah ke Layar Utama**.

Aplikasi web hanya memakai sedikit memori. Teks Al-Qur'an (±2,5 MB) disimpan setelah pertama kali dibuka.

## Catatan jujur
- Penilaian AI hanya mengecek kesesuaian kata dan kelancaran, **tidak menilai makhraj dan tajwid**. Fitur ini tidak berjalan di semua HP/browser. Penilaian guru/tutor tetap menjadi utama.
- Persentase "kata Al-Qur'an terbaca" adalah perkiraan berdasarkan tanda baca dari tahap yang sudah lulus.
- Riwayat latihan lengkap tersimpan di HP. Kemajuan tahap KUNCI, poin, dan peringkat tersimpan di server sekolah, jadi tetap ada walaupun siswa berganti HP.

## Sumber & lisensi
- Teks Al-Qur'an: Mushaf Madinah riwayat Hafs (QuranEnc, Kompleks Raja Fahd) melalui `quran-json`, lisensi CC BY-SA 4.0 (lihat `LISENSI_DATA_QURAN_JSON.txt`). Terjemahan: Kementerian Agama RI.
- Murattal: EveryAyah.com. Font: Amiri (SIL Open Font License, lihat `LISENSI_FONT_AMIRI_OFL.txt`).
- Pustaka: Preact (MIT), htm (Apache-2.0), SheetJS (Apache-2.0), qrcode-generator (MIT).
- Metode KUNCI disusun untuk MENTA-QU. Prinsip belajar dari kata utuh lalu diurai dan dirangkai terinspirasi pendekatan *kata lembaga* yang dipakai beberapa metode baca Al-Qur'an (antara lain metode Al-Barqy karya KH. Muhadjir Sulthon). Seluruh kata kunci, urutan, dan latihan disusun sendiri dari teks mushaf.

## Tahap berikutnya (rencana)
Materi tajwid dan kuis, makharijul huruf, tabel hijaiyah, fikih wudhu & sholat dengan gambar peraga, doa harian, materi dari guru, sertifikat & laporan PDF, audio contoh guru, pengaturan identitas sekolah, dan pengumuman hadiah bulanan.
