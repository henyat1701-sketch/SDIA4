# UjianKu Sekolah — Aplikasi Ujian Online (CBT)

Aplikasi web **Ujian Online Sekolah (CBT)** berbasis **React + TypeScript + Vite + Tailwind CSS** dengan arsitektur **GitHub + Firebase + Cloudflare Pages**.

## Fitur Utama
- **5 Jenis Soal Lengkap:** Pilihan Ganda (PG), Pilihan Ganda Kompleks (PGK: all-or-nothing & skor parsial), Benar/Salah (tunggal & tabel multi-pernyataan), Isian Singkat (banyak variasi kunci, abaikan kapital/tanda baca), dan Essay (uraian dengan penghitung kata & rubrik koreksi guru).
- **Peran Pengguna (RBAC):** Admin Sekolah, Guru / Pembuat Soal, dan Siswa / Peserta Ujian.
- **Keamanan Kunci Jawaban:** Kunci jawaban (`questionKeys`), rubrik essay, dan token asli (`examSecrets`) dipisahkan dan tidak dapat dibaca oleh siswa di level `firestore.rules`.
- **Ketahanan CBT:** Auto-save instan di `localStorage` + sinkronisasi Firestore ter-debounce, deteksi pindah tab, pengacakan soal & opsi konsisten per siswa, dan timer berbasis waktu server.
- **Analisis & Ekspor:** Monitoring live real-time, koreksi essay berdampingan, analisis butir soal, dan ekspor rekap nilai ke CSV/Excel.

## Langkah 1 — Setup Firebase
1. Buat project baru di [Firebase Console](https://console.firebase.google.com/).
2. Aktifkan layanan:
   - **Authentication → Sign-in method:** Aktifkan **Google** (untuk akun Google / `belajar.id`). Bila ingin login dengan Email/Password, aktifkan juga provider **Email/Password**.
   - **Firestore Database:** Buat database Firestore.
   - **Storage:** Aktifkan Firebase Storage untuk upload gambar soal.
3. Deploy file aturan keamanan dan indeks (melalui Firebase CLI):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init firestore storage
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
4. **Admin Awal:** Sesuaikan alamat email pada fungsi `isBootstrapAdmin()` di `firestore.rules` dan variabel `VITE_BOOTSTRAP_ADMIN_EMAIL` agar akun Google Anda otomatis mendapatkan peran `admin` saat login pertama.
5. Setelah login sebagai Admin, Anda dapat menekan tombol **Muat Paket Contoh (5 Tipe Soal)** pada Ringkasan untuk mengisi 1 kelas, 1 mapel IPA, 5 soal lengkap semua tipe, dan 1 paket ujian aktif (token contoh: `IPA123`).

> **Catatan keamanan:** Tinjau kembali `firestore.rules` dan `storage.rules` sebelum digunakan secara luas pada lingkungan produksi sekolah Anda.

## Langkah 2 — Push ke GitHub
```bash
git init
git add .
git commit -m "Initial commit: UjianKu Sekolah CBT"
git branch -M main
git remote add origin https://github.com/USERNAME/REPO-SEKOLAH.git
git push -u origin main
```
Workflow GitHub Actions (`.github/workflows/ci.yml`) akan otomatis menjalankan pengecekan TypeScript (`npm run lint`) dan build produksi (`npm run build`) setiap kali ada push.

## Langkah 3 — Deploy ke Cloudflare Pages
1. Buka [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Pilih repositori GitHub Anda.
3. Atur konfigurasi build:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Tambahkan **Environment variables** (sesuai `.env.example`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` (isi `(default)` atau ID database Firestore Anda)
   - `VITE_BOOTSTRAP_ADMIN_EMAIL`
   - `VITE_TURNSTILE_SITE_KEY` *(opsional)*
5. Klik **Save and Deploy**. Tambahkan domain kustom sekolah di tab **Custom domains**, lalu daftarkan domain tersebut di **Firebase Console → Authentication → Settings → Authorized domains**.
