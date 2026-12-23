/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { StaffDashboard } from './components/staff/StaffDashboard';
import { StudentDashboard } from './components/student/StudentDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';

function AppShell() {
  const { authReady, loadingProfile, firebaseUser, profile, logout } = useAuth();

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Menyiapkan UjianKu Sekolah...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginPage />;
  }

  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-semibold text-slate-900">Verifikasi Email Diperlukan</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Silakan verifikasi alamat email <strong>{firebaseUser.email}</strong> terlebih dahulu atau masuk menggunakan akun Google / belajar.id agar akun aktif sepenuhnya.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
          >
            Kembali ke Halaman Masuk
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Memuat profil pengguna...</p>
      </div>
    );
  }

  if (!profile.aktif) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-semibold text-slate-900">Akun Dinonaktifkan</h1>
          <p className="text-sm text-slate-600">
            Akun Anda saat ini sedang dinonaktifkan oleh Admin sekolah. Silakan hubungi pengawas atau admin CBT.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  if (profile.role === 'admin' || profile.role === 'guru') {
    return <StaffDashboard />;
  }

  return <StudentDashboard />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
