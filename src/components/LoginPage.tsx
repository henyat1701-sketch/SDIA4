import React, { useState } from 'react';
import { GraduationCap, Lock, Mail, ArrowRight, AlertCircle, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { signInGoogle, signInEmail, signUpEmail } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [imgError, setImgError] = useState(false);

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user')) {
      return 'Jendela masuk Google ditutup sebelum selesai.';
    }
    if (msg.includes('operation-not-allowed')) {
      return 'Metode Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method). Silakan gunakan tombol Masuk dengan Google / belajar.id.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
      return 'Email atau kata sandi tidak sesuai.';
    }
    if (msg.includes('email-already-in-use')) {
      return 'Email tersebut sudah terdaftar. Silakan masuk.';
    }
    if (msg.includes('weak-password')) {
      return 'Kata sandi minimal 6 karakter.';
    }
    return 'Gagal masuk. Periksa koneksi internet dan konfigurasi akun Anda.';
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Harap isi email dan kata sandi.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInEmail(email, password);
      } else {
        if (!nama.trim()) {
          setErrorMsg('Harap isi nama lengkap.');
          setBusy(false);
          return;
        }
        await signUpEmail(nama, email, password);
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <GraduationCap className="w-6 h-6 text-sky-700" />
            <span className="text-lg font-bold tracking-tight text-slate-900">
              UjianKu Sekolah
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#jenis-soal" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              5 Tipe Soal
            </a>
            <a href="#keamanan" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Keamanan
            </a>
            <a href="#arsitektur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Infrastruktur
            </a>
          </nav>
          <a
            href="#masuk"
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Masuk Ujian
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-16">
        <div id="masuk" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Kolom Kiri: Form Masuk */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between h-full">
              <div>
                <p className="text-xs font-medium text-sky-700 mb-2">
                  Platform Evaluasi Belajar · CBT Sekolah
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Masuk ke Ruang Ujian Online
                </h1>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Gunakan akun <span className="font-medium text-slate-800">belajar.id</span> atau Google sekolah Anda untuk mengakses bank soal, pemantauan ujian, maupun lembar pengerjaan.
                </p>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={busy}
                  className="mt-6 w-full h-11 px-4 flex items-center justify-center gap-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.3-2 3l3.2 2.5c1.9-1.7 3-4.3 3-7.3 0-.7-.1-1.4-.2-2.1H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6C4.7 19.8 8.1 22 12 22z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1C2.4 8.8 2 10.4 2 12s.4 3.2 1.1 4.6L6.4 14z"
                    />
                    <path
                      fill="#4285F4"
                      d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z"
                    />
                  </svg>
                  Masuk dengan Google / belajar.id
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span>atau gunakan email</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Daftar Akun
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Mis. Siti Rahmawati"
                        className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email Sekolah
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@sekolah.sch.id"
                        className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {busy ? 'Memproses...' : mode === 'login' ? 'Masuk dengan Email' : 'Daftar Sekarang'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>

              <p className="mt-5 text-xs text-slate-500">
                Hak akses Admin, Guru, dan Siswa dikelola otomatis melalui aturan keamanan Firebase.
              </p>
            </div>
          </div>

          {/* Kolom Kanan: Foto Lab CBT Sekolah */}
          <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 min-h-[320px] lg:min-h-[520px] bg-slate-900">
            {!imgError ? (
              <img
                src="/src/assets/images/school_cbt_hero_1797998186530.jpg"
                alt="Siswa mengerjakan ujian online di ruang laboratorium komputer sekolah"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-slate-800 text-slate-200 gap-3">
                <BookOpen className="w-10 h-10 text-sky-400" />
                <p className="text-sm font-medium">Ruang Ujian Berbasis Komputer Sekolah</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
              <p className="text-xs font-medium text-sky-200 mb-1">
                Asesmen Nasional &amp; Ujian Semester
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight max-w-xl [text-wrap:balance]">
                Satu ruang kerja untuk bank soal, pelaksanaan ujian, hingga rekap nilai kelas.
              </h2>
              <p className="mt-2 text-sm text-slate-200 max-w-lg">
                Mendukung penyimpanan otomatis tahan putus koneksi, pemisahan kunci jawaban aman, serta koreksi uraian dengan rubrik guru.
              </p>
            </div>
          </div>
        </div>

        {/* Ringkasan 5 Tipe Soal & Arsitektur */}
        <section id="jenis-soal" className="mt-14 pt-10 border-t border-slate-200">
          <div className="max-w-2xl mb-6">
            <h2 className="text-xl font-bold text-slate-900">Lima Jenis Soal Standar Asesmen</h2>
            <p className="mt-1 text-sm text-slate-600">
              Setiap butir soal mendukung bobot nilai kustom, gambar pendukung, dan pembahasan guru.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { code: '01', title: 'Pilihan Ganda', desc: '4–5 opsi jawaban dengan koreksi otomatis instan.' },
              { code: '02', title: 'PG Kompleks', desc: 'Multi-jawaban dengan opsi skor penuh atau parsial.' },
              { code: '03', title: 'Benar atau Salah', desc: 'Pernyataan tunggal maupun tabel multi-pernyataan.' },
              { code: '04', title: 'Isian Singkat', desc: 'Mendukung variasi kunci, abaikan kapital & tanda baca.' },
              { code: '05', title: 'Essay (Uraian)', desc: 'Hitung kata otomatis dan koreksi rubrik manual.' },
            ].map((item) => (
              <div key={item.code} className="bg-white border border-slate-200 rounded-xl p-5">
                <span className="font-mono text-xs text-sky-700 font-medium tabular-nums">
                  {item.code}.
                </span>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="keamanan" className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Keamanan &amp; Ketahanan Ujian</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Kunci jawaban dan token ujian disimpan pada koleksi Firestore terpisah yang tidak dapat dibaca siswa. Jawaban tersimpan instan di perangkat dan otomatis disinkronkan saat koneksi kembali, dilengkapi deteksi pindah tab serta penghitung waktu berbasis server.
            </p>
          </div>
          <div id="arsitektur">
            <h3 className="text-base font-semibold text-slate-900">GitHub, Firebase &amp; Cloudflare</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Kode sumber siap di-push ke repositori GitHub dengan alur CI otomatis, menggunakan Firebase Auth, Cloud Firestore, dan Storage untuk data real-time, serta siap tayang di Cloudflare Pages dengan HTTPS dan CDN global.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>UjianKu Sekolah · Sistem Ujian Online (CBT)</span>
          <span>Bahasa Indonesia · GitHub · Firebase · Cloudflare</span>
        </div>
      </footer>
    </div>
  );
};
