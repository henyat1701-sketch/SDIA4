import React, { useState } from 'react';
import { Trash2, Upload, Plus } from 'lucide-react';
import { ClassRoom, RosterEntry, SchoolConfig, Subject, UserProfile, UserRole } from '../../types/cbt';
import {
  adminUpdateUser,
  deleteClass,
  deleteRosterEntry,
  deleteSubject,
  saveClass,
  saveRosterEntry,
  saveSchoolConfig,
  saveSubject,
} from '../../lib/firestoreApi';
import { parseCsvText } from '../../lib/csv';

interface Props {
  isAdmin: boolean;
  school: SchoolConfig | null;
  classes: ClassRoom[];
  subjects: Subject[];
  users: UserProfile[];
  roster: RosterEntry[];
  onRefresh: () => Promise<void>;
  onRefreshSchool: () => Promise<void>;
}

export const DataMasterView: React.FC<Props> = ({
  isAdmin,
  school,
  classes,
  subjects,
  users,
  roster,
  onRefresh,
  onRefreshSchool,
}) => {
  const [tab, setTab] = useState<'kelas' | 'mapel' | 'pengguna' | 'roster' | 'sekolah'>('kelas');

  // School form
  const [namaSekolah, setNamaSekolah] = useState(school?.namaSekolah || 'SD Negeri Nusantara 01');
  const [npsn, setNpsn] = useState(school?.npsn || '');
  const [jenjang, setJenjang] = useState<SchoolConfig['jenjang']>(school?.jenjang || 'SD');
  const [tahunAjaran, setTahunAjaran] = useState(school?.tahunAjaran || '2026/2027');
  const [semester, setSemester] = useState<SchoolConfig['semester']>(school?.semester || 'Ganjil');
  const [alamat, setAlamat] = useState(school?.alamat || '');

  // Class form
  const [clsNama, setClsNama] = useState('');
  const [clsTingkat, setClsTingkat] = useState('6');
  const [clsWali, setClsWali] = useState('');

  // Subject form
  const [subjNama, setSubjNama] = useState('');
  const [subjKode, setSubjKode] = useState('');

  // Roster form
  const [rNama, setRNama] = useState('');
  const [rEmail, setREmail] = useState('');
  const [rInduk, setRInduk] = useState('');
  const [rRole, setRRole] = useState<UserRole>('siswa');
  const [rKelasId, setRKelasId] = useState('');
  const [notice, setNotice] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsNama.trim()) return;
    await saveClass({
      nama: clsNama,
      tingkat: clsTingkat,
      waliKelas: clsWali,
      tahunAjaran,
    });
    setClsNama('');
    setClsWali('');
    await onRefresh();
    showNotice('Kelas berhasil ditambahkan.');
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjNama.trim() || !subjKode.trim()) return;
    await saveSubject({ nama: subjNama, kode: subjKode });
    setSubjNama('');
    setSubjKode('');
    await onRefresh();
    showNotice('Mata pelajaran berhasil ditambahkan.');
  };

  const handleAddRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rNama.trim() || !rEmail.trim()) return;
    await saveRosterEntry({
      nama: rNama,
      email: rEmail,
      role: rRole,
      nomorInduk: rInduk,
      kelasId: rKelasId,
    });
    setRNama('');
    setREmail('');
    setRInduk('');
    await onRefresh();
    showNotice('Data referensi berhasil ditambahkan.');
  };

  const handleCsvImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvText(text);
    // Format CSV: nama,email,role,nomorInduk,kelasId
    let imported = 0;
    for (let i = 0; i < rows.length; i++) {
      const [nama, email, roleRaw, nomorInduk, kelasId] = rows[i];
      if (!nama || !email || email.toLowerCase() === 'email') continue;
      const role: UserRole =
        roleRaw?.toLowerCase() === 'guru'
          ? 'guru'
          : roleRaw?.toLowerCase() === 'admin'
          ? 'admin'
          : 'siswa';
      await saveRosterEntry({ nama, email, role, nomorInduk: nomorInduk || '', kelasId: kelasId || '' });
      imported++;
      if (imported >= 100) break;
    }
    await onRefresh();
    showNotice(`${imported} baris CSV berhasil diimpor.`);
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSchoolConfig({
      namaSekolah,
      npsn,
      jenjang,
      tahunAjaran,
      semester,
      alamat,
    });
    await onRefreshSchool();
    showNotice('Profil sekolah berhasil diperbarui.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Data Master</h1>
        <p className="text-sm text-slate-600">
          Kelola kelas, mata pelajaran, hak akses pengguna, impor CSV, dan identitas sekolah.
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
        {[
          { key: 'kelas', label: 'Kelas / Rombel' },
          { key: 'mapel', label: 'Mata Pelajaran' },
          ...(isAdmin
            ? [
                { key: 'pengguna', label: 'Akun & Peran' },
                { key: 'roster', label: 'Impor CSV Roster' },
                { key: 'sekolah', label: 'Identitas Sekolah' },
              ]
            : []),
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium">
          {notice}
        </div>
      )}

      {tab === 'kelas' && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleAddClass} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kelas</label>
                <input value={clsNama} onChange={(e) => setClsNama(e.target.value)} placeholder="Mis. Kelas VII-A" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat</label>
                <input value={clsTingkat} onChange={(e) => setClsTingkat(e.target.value)} placeholder="7" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas</label>
                <input value={clsWali} onChange={(e) => setClsWali(e.target.value)} placeholder="Opsional" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg" />
              </div>
              <button type="submit" className="h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer">
                <Plus className="w-4 h-4" />
                Tambah Kelas
              </button>
            </form>
          )}
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {classes.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Belum ada kelas terdaftar.</p>
            ) : (
              classes.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{c.nama}</p>
                    <p className="text-xs text-slate-500">
                      Tingkat {c.tingkat} · {c.tahunAjaran}
                      {c.waliKelas ? ` · Wali: ${c.waliKelas}` : ''}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void deleteClass(c.id).then(onRefresh)}
                      className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'mapel' && (
        <div className="space-y-4">
          <form onSubmit={handleAddSubject} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Mata Pelajaran</label>
              <input value={subjNama} onChange={(e) => setSubjNama(e.target.value)} placeholder="Mis. Matematika" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode</label>
              <input value={subjKode} onChange={(e) => setSubjKode(e.target.value)} placeholder="MTK" className="w-full h-9 px-3 text-sm font-mono uppercase border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" className="h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer">
              <Plus className="w-4 h-4" />
              Tambah Mapel
            </button>
          </form>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {subjects.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Belum ada mata pelajaran.</p>
            ) : (
              subjects.map((s) => (
                <div key={s.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{s.nama}</p>
                    <p className="text-xs font-mono text-slate-500">{s.kode}</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void deleteSubject(s.id).then(onRefresh)}
                      className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'pengguna' && isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Nama &amp; Email</th>
                <th className="py-3 px-4">NISN / NIP</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{u.nama}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{u.nomorInduk || '—'}</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.kelasId || ''}
                      onChange={(e) =>
                        void adminUpdateUser(u.uid, { kelasId: e.target.value }).then(onRefresh)
                      }
                      className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">—</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nama}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        void adminUpdateUser(u.uid, { role: e.target.value as UserRole }).then(onRefresh)
                      }
                      className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="siswa">Siswa</option>
                      <option value="guru">Guru</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        void adminUpdateUser(u.uid, { aktif: !u.aktif }).then(onRefresh)
                      }
                      className={`text-xs font-semibold cursor-pointer ${
                        u.aktif ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {u.aktif ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'roster' && isAdmin && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Impor Daftar Guru / Siswa (CSV)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Format kolom: <code className="font-mono">nama,email,role,nomorInduk,kelasId</code>
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer shrink-0">
              <Upload className="w-4 h-4" />
              Pilih File CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => void handleCsvImport(e.target.files?.[0])}
              />
            </label>
          </div>

          <form onSubmit={handleAddRoster} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
            <input value={rNama} onChange={(e) => setRNama(e.target.value)} placeholder="Nama lengkap" className="h-9 px-3 text-xs border border-slate-300 rounded-lg" />
            <input type="email" value={rEmail} onChange={(e) => setREmail(e.target.value)} placeholder="Email" className="h-9 px-3 text-xs border border-slate-300 rounded-lg" />
            <input value={rInduk} onChange={(e) => setRInduk(e.target.value)} placeholder="NISN/NIP" className="h-9 px-3 text-xs font-mono border border-slate-300 rounded-lg" />
            <select value={rRole} onChange={(e) => setRRole(e.target.value as UserRole)} className="h-9 px-2 text-xs bg-white border border-slate-300 rounded-lg">
              <option value="siswa">Siswa</option>
              <option value="guru">Guru</option>
              <option value="admin">Admin</option>
            </select>
            <select value={rKelasId} onChange={(e) => setRKelasId(e.target.value)} className="h-9 px-2 text-xs bg-white border border-slate-300 rounded-lg">
              <option value="">Kelas (opsional)</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <button type="submit" className="h-9 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer">
              Tambah
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {roster.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">Belum ada data referensi roster.</p>
            ) : (
              roster.map((r) => (
                <div key={r.id} className="p-3.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{r.nama}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="text-slate-600">{r.email}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="capitalize text-sky-700 font-medium">{r.role}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteRosterEntry(r.id).then(onRefresh)}
                    className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'sekolah' && isAdmin && (
        <form onSubmit={handleSaveSchool} className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah</label>
            <input value={namaSekolah} onChange={(e) => setNamaSekolah(e.target.value)} className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
              <input value={npsn} onChange={(e) => setNpsn(e.target.value)} className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang</label>
              <select value={jenjang} onChange={(e) => setJenjang(e.target.value as SchoolConfig['jenjang'])} className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg">
                <option value="SD">SD / MI</option>
                <option value="SMP">SMP / MTs</option>
                <option value="SMA">SMA / MA</option>
                <option value="SMK">SMK</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Ajaran</label>
              <input value={tahunAjaran} onChange={(e) => setTahunAjaran(e.target.value)} className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
              <select value={semester} onChange={(e) => setSemester(e.target.value as SchoolConfig['semester'])} className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg">
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Sekolah</label>
            <textarea rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} className="w-full p-3 text-sm border border-slate-300 rounded-lg" />
          </div>
          <button type="submit" className="px-5 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer">
            Simpan Identitas Sekolah
          </button>
        </form>
      )}
    </div>
  );
};
