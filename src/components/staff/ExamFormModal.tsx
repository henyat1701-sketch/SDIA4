import React, { useMemo, useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import {
  ClassRoom,
  Exam,
  ExamStatus,
  QUESTION_TYPE_LABELS,
  Question,
  Subject,
  ViolationAction,
} from '../../types/cbt';
import { saveExam } from '../../lib/firestoreApi';
import { generateExamToken } from '../../lib/grading';

interface Props {
  subjects: Subject[];
  classes: ClassRoom[];
  questions: Question[];
  initialExam?: Exam;
  initialToken?: string;
  onClose: () => void;
  onSaved: () => void;
}

export const ExamFormModal: React.FC<Props> = ({
  subjects,
  classes,
  questions,
  initialExam,
  initialToken,
  onClose,
  onSaved,
}) => {
  const [judul, setJudul] = useState(initialExam?.judul || '');
  const [deskripsi, setDeskripsi] = useState(initialExam?.deskripsi || '');
  const [subjectId, setSubjectId] = useState(initialExam?.subjectId || subjects[0]?.id || '');
  const [kelasIds, setKelasIds] = useState<string[]>(initialExam?.kelasIds || (classes[0] ? [classes[0].id] : []));
  const [questionIds, setQuestionIds] = useState<string[]>(initialExam?.questionIds || []);
  const [durasiMenit, setDurasiMenit] = useState(String(initialExam?.durasiMenit ?? 60));
  const [kkm, setKkm] = useState(String(initialExam?.kkm ?? 75));
  const [mulaiAt, setMulaiAt] = useState(
    initialExam?.mulaiAt || new Date().toISOString().slice(0, 16)
  );
  const [selesaiAt, setSelesaiAt] = useState(
    initialExam?.selesaiAt || new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 16)
  );
  const [token, setToken] = useState(initialToken || generateExamToken(6));
  const [status, setStatus] = useState<ExamStatus>(initialExam?.status || 'draft');
  const [acakSoal, setAcakSoal] = useState(initialExam?.acakSoal ?? false);
  const [acakOpsi, setAcakOpsi] = useState(initialExam?.acakOpsi ?? true);
  const [tampilkanNilai, setTampilkanNilai] = useState(initialExam?.tampilkanNilai ?? true);
  const [tampilkanPembahasan, setTampilkanPembahasan] = useState(initialExam?.tampilkanPembahasan ?? false);
  const [wajibFullscreen, setWajibFullscreen] = useState(initialExam?.wajibFullscreen ?? false);
  const [maksPelanggaran, setMaksPelanggaran] = useState(String(initialExam?.maksPelanggaran ?? 3));
  const [aksiPelanggaran, setAksiPelanggaran] = useState<ViolationAction>(
    initialExam?.aksiPelanggaran || 'peringatan'
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const availableQuestions = useMemo(
    () => questions.filter((q) => !subjectId || q.subjectId === subjectId),
    [questions, subjectId]
  );

  const totalBobot = useMemo(() => {
    const qMap = new Map(questions.map((q) => [q.id, q.bobotNilai]));
    return questionIds.reduce((sum, id) => sum + (qMap.get(id) || 0), 0);
  }, [questionIds, questions]);

  const toggleKelas = (id: string) => {
    setKelasIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleQuestion = (id: string) => {
    setQuestionIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!judul.trim()) {
      setErrorMsg('Judul paket ujian wajib diisi.');
      return;
    }
    if (kelasIds.length === 0) {
      setErrorMsg('Pilih minimal 1 kelas peserta.');
      return;
    }
    if (questionIds.length === 0) {
      setErrorMsg('Pilih minimal 1 butir soal dari bank soal.');
      return;
    }
    if (token.trim().length < 4) {
      setErrorMsg('Token ujian minimal 4 karakter.');
      return;
    }
    setSaving(true);
    try {
      await saveExam(
        {
          id: initialExam?.id,
          judul,
          deskripsi,
          subjectId,
          kelasIds,
          questionIds,
          durasiMenit: Number(durasiMenit) || 60,
          mulaiAt,
          selesaiAt,
          kkm: Number(kkm) || 75,
          acakSoal,
          acakOpsi,
          tampilkanNilai,
          tampilkanPembahasan,
          wajibFullscreen,
          maksPelanggaran: Number(maksPelanggaran) || 3,
          aksiPelanggaran,
          status,
        },
        token,
        questions
      );
      onSaved();
      onClose();
    } catch {
      setErrorMsg('Gagal menyimpan paket ujian.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initialExam ? 'Edit Paket Ujian' : 'Buat Paket Ujian Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Token disimpan terenkripsi (SHA-256) untuk siswa dan teks asli hanya terlihat guru/admin.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul Paket Ujian</label>
              <input
                type="text"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Mis. Sumatif Akhir Semester — Matematika Kelas VII"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setQuestionIds([]);
                }}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamStatus)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="draft">Draf</option>
                <option value="aktif">Aktif (Terbuka untuk Siswa)</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Petunjuk / Deskripsi Singkat</label>
              <input
                type="text"
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Kerjakan dengan jujur dan teliti."
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Waktu Mulai</label>
              <input
                type="datetime-local"
                value={mulaiAt}
                onChange={(e) => setMulaiAt(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Waktu Berakhir</label>
              <input
                type="datetime-local"
                value={selesaiAt}
                onChange={(e) => setSelesaiAt(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Durasi (Menit)</label>
              <input
                type="number"
                min={1}
                max={360}
                value={durasiMenit}
                onChange={(e) => setDurasiMenit(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">KKM</label>
              <input
                type="number"
                min={0}
                max={100}
                value={kkm}
                onChange={(e) => setKkm(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Token Masuk Ujian</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value.toUpperCase())}
                  className="flex-1 h-10 px-3 text-sm font-mono tracking-wider uppercase border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setToken(generateExamToken(6))}
                  className="px-3 h-10 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
                  title="Buat token acak"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Batas Tab</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={maksPelanggaran}
                  onChange={(e) => setMaksPelanggaran(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Aksi</label>
                <select
                  value={aksiPelanggaran}
                  onChange={(e) => setAksiPelanggaran(e.target.value as ViolationAction)}
                  className="w-full h-10 px-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="peringatan">Peringatan</option>
                  <option value="auto_submit">Kumpul Otomatis</option>
                </select>
              </div>
            </div>
          </div>

          {/* Kelas Peserta */}
          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-800 mb-2">Kelas Peserta</p>
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => {
                const active = kelasIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleKelas(c.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-700 border-sky-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {c.nama}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pengaturan Ujian */}
          <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={acakSoal} onChange={(e) => setAcakSoal(e.target.checked)} />
              Acak urutan soal per siswa
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={acakOpsi} onChange={(e) => setAcakOpsi(e.target.checked)} />
              Acak urutan opsi PG/PGK per siswa
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={tampilkanNilai} onChange={(e) => setTampilkanNilai(e.target.checked)} />
              Tampilkan nilai ke siswa setelah selesai dinilai
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={wajibFullscreen} onChange={(e) => setWajibFullscreen(e.target.checked)} />
              Sarankan mode layar penuh saat ujian
            </label>
          </div>

          {/* Pilih Soal dari Bank */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-slate-800">
                Pilih Soal dari Bank ({questionIds.length} terpilih · Total Bobot{' '}
                <span className="font-mono tabular-nums">{totalBobot}</span>)
              </p>
              <button
                type="button"
                onClick={() =>
                  setQuestionIds(
                    questionIds.length === availableQuestions.length
                      ? []
                      : availableQuestions.map((q) => q.id)
                  )
                }
                className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
              >
                {questionIds.length === availableQuestions.length ? 'Batalkan Semua' : 'Pilih Semua'}
              </button>
            </div>
            {availableQuestions.length === 0 ? (
              <p className="text-xs text-slate-500 p-4 bg-slate-50 rounded-lg border border-slate-200">
                Belum ada soal pada mata pelajaran ini. Buat soal terlebih dahulu di menu Bank Soal.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-200">
                {availableQuestions.map((q) => {
                  const picked = questionIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-slate-50 ${
                        picked ? 'bg-sky-50/70' : 'bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={() => toggleQuestion(q.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">{QUESTION_TYPE_LABELS[q.tipe]}</span>
                          {' · '}Bobot <span className="font-mono tabular-nums">{q.bobotNilai}</span>
                        </p>
                        <p className="text-xs text-slate-800 line-clamp-1 mt-0.5">{q.teks}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Paket Ujian'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
