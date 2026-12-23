import React, { useState } from 'react';
import { ClassRoom } from '../types/cbt';
import { useAuth } from '../context/AuthContext';

interface Props {
  classes: ClassRoom[];
  onClose?: () => void;
}

export const ProfileSetupModal: React.FC<Props> = ({ classes, onClose }) => {
  const { profile, updateOwnProfile } = useAuth();
  const [nama, setNama] = useState(profile?.nama || '');
  const [nomorInduk, setNomorInduk] = useState(profile?.nomorInduk || '');
  const [kelasId, setKelasId] = useState(profile?.kelasId || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setErr('Nama lengkap wajib diisi.');
      return;
    }
    if (profile?.role === 'siswa' && !kelasId) {
      setErr('Silakan pilih kelas Anda terlebih dahulu.');
      return;
    }
    setSaving(true);
    setErr('');
    try {
      await updateOwnProfile({ nama, nomorInduk, kelasId });
      onClose?.();
    } catch {
      setErr('Gagal menyimpan profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
        <h2 className="text-lg font-semibold text-slate-900">Lengkapi Data Peserta</h2>
        <p className="mt-1 text-sm text-slate-600">
          Pastikan nama, NISN, dan kelas sesuai agar jadwal ujian muncul dengan benar.
        </p>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {profile?.role === 'siswa' ? 'NISN / Nomor Peserta' : 'NIP / NUPTK'}
            </label>
            <input
              type="text"
              value={nomorInduk}
              onChange={(e) => setNomorInduk(e.target.value)}
              placeholder="Contoh: 0091234567"
              className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          {profile?.role === 'siswa' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kelas / Rombel</label>
              <select
                value={kelasId}
                onChange={(e) => setKelasId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="">-- Pilih Kelas --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} (Tingkat {c.tingkat})
                  </option>
                ))}
              </select>
              {classes.length === 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  Belum ada data kelas. Hubungi Admin sekolah untuk menambahkan kelas.
                </p>
              )}
            </div>
          )}

          {err && <p className="text-xs text-red-700">{err}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Nanti
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
