import React, { useState } from 'react';
import { X, Plus, Trash2, Upload } from 'lucide-react';
import {
  BsMode,
  BsScoringMode,
  BsStatement,
  DifficultyLevel,
  PgkMode,
  QUESTION_TYPE_LABELS,
  Question,
  QuestionKey,
  QuestionOption,
  QuestionType,
  Subject,
} from '../../types/cbt';
import { saveQuestionAndKey, uploadQuestionImage } from '../../lib/firestoreApi';
import { makeId } from '../../lib/grading';

interface Props {
  subjects: Subject[];
  initialQuestion?: Question;
  initialKey?: QuestionKey;
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_OPTIONS: QuestionOption[] = [
  { id: 'a', teks: '' },
  { id: 'b', teks: '' },
  { id: 'c', teks: '' },
  { id: 'd', teks: '' },
];

const DEFAULT_STATEMENTS: BsStatement[] = [
  { id: 'p1', teks: '' },
  { id: 'p2', teks: '' },
];

export const QuestionFormModal: React.FC<Props> = ({
  subjects,
  initialQuestion,
  initialKey,
  onClose,
  onSaved,
}) => {
  const [tipe, setTipe] = useState<QuestionType>(initialQuestion?.tipe || 'PG');
  const [subjectId, setSubjectId] = useState(initialQuestion?.subjectId || subjects[0]?.id || '');
  const [kelasTingkat, setKelasTingkat] = useState(initialQuestion?.kelasTingkat || '6');
  const [kesulitan, setKesulitan] = useState<DifficultyLevel>(initialQuestion?.kesulitan || 'sedang');
  const [bobotNilai, setBobotNilai] = useState(String(initialQuestion?.bobotNilai ?? 10));
  const [teks, setTeks] = useState(initialQuestion?.teks || '');
  const [gambarUrl, setGambarUrl] = useState(initialQuestion?.gambarUrl || '');
  const [pembahasan, setPembahasan] = useState(initialKey?.pembahasan || '');

  // PG / PGK
  const [opsi, setOpsi] = useState<QuestionOption[]>(
    initialQuestion?.opsi && initialQuestion.opsi.length > 0
      ? initialQuestion.opsi
      : DEFAULT_OPTIONS
  );
  const [kunciPg, setKunciPg] = useState(initialKey?.kunciPg || 'a');
  const [kunciPgk, setKunciPgk] = useState<string[]>(initialKey?.kunciPgk || ['a']);
  const [pgkMode, setPgkMode] = useState<PgkMode>(initialQuestion?.pgkMode || 'all_or_nothing');

  // BS
  const [bsMode, setBsMode] = useState<BsMode>(initialQuestion?.bsMode || 'tunggal');
  const [bsPenilaian, setBsPenilaian] = useState<BsScoringMode>(
    initialQuestion?.bsPenilaian || 'per_pernyataan'
  );
  const [kunciBsTunggal, setKunciBsTunggal] = useState<boolean>(
    typeof initialKey?.kunciBsTunggal === 'boolean' ? initialKey.kunciBsTunggal : true
  );
  const [pernyataan, setPernyataan] = useState<BsStatement[]>(
    initialQuestion?.pernyataan && initialQuestion.pernyataan.length > 0
      ? initialQuestion.pernyataan
      : DEFAULT_STATEMENTS
  );
  const [kunciBsTabel, setKunciBsTabel] = useState<Record<string, boolean>>(
    initialKey?.kunciBsTabel || { p1: true, p2: false }
  );

  // ISIAN
  const [kunciIsianRaw, setKunciIsianRaw] = useState(
    (initialKey?.kunciIsian || []).join(', ')
  );
  const [isianCaseSensitive, setIsianCaseSensitive] = useState(
    !!initialQuestion?.isianCaseSensitive
  );
  const [isianAbaikanTandaBaca, setIsianAbaikanTandaBaca] = useState(
    initialQuestion?.isianAbaikanTandaBaca !== false
  );

  // ESSAY
  const [rubrikEssay, setRubrikEssay] = useState(initialKey?.rubrikEssay || '');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const targetId = initialQuestion?.id || makeId('qtmp');
      const url = await uploadQuestionImage(targetId, file);
      setGambarUrl(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah gambar. Pastikan Firebase Storage aktif atau tempel URL gambar.'
      );
    } finally {
      setUploading(false);
    }
  };

  const addOption = () => {
    if (opsi.length >= 5) return;
    const nextLetters = ['a', 'b', 'c', 'd', 'e'];
    const id = nextLetters[opsi.length] || `o${opsi.length + 1}`;
    setOpsi([...opsi, { id, teks: '' }]);
  };

  const removeOption = (id: string) => {
    if (opsi.length <= 2) return;
    const next = opsi.filter((o) => o.id !== id);
    setOpsi(next);
    if (kunciPg === id) setKunciPg(next[0].id);
    setKunciPgk(kunciPgk.filter((k) => k !== id));
  };

  const addStatement = () => {
    if (pernyataan.length >= 8) return;
    const id = `p${Date.now().toString(36).slice(-4)}`;
    setPernyataan([...pernyataan, { id, teks: '' }]);
    setKunciBsTabel({ ...kunciBsTabel, [id]: true });
  };

  const removeStatement = (id: string) => {
    if (pernyataan.length <= 1) return;
    setPernyataan(pernyataan.filter((p) => p.id !== id));
    const nextMap = { ...kunciBsTabel };
    delete nextMap[id];
    setKunciBsTabel(nextMap);
  };

  const handleTogglePgk = (id: string) => {
    if (kunciPgk.includes(id)) {
      setKunciPgk(kunciPgk.filter((x) => x !== id));
    } else {
      setKunciPgk([...kunciPgk, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!subjectId) {
      setErrorMsg('Pilih mata pelajaran terlebih dahulu.');
      return;
    }
    if (!teks.trim()) {
      setErrorMsg('Teks pertanyaan wajib diisi.');
      return;
    }
    const bobot = Number(bobotNilai);
    if (!Number.isFinite(bobot) || bobot <= 0 || bobot > 100) {
      setErrorMsg('Bobot nilai harus antara 1 sampai 100.');
      return;
    }

    let qPayload: Omit<Question, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string } = {
      id: initialQuestion?.id,
      subjectId,
      kelasTingkat: kelasTingkat.trim() || 'Umum',
      kesulitan,
      tipe,
      teks: teks.trim(),
      bobotNilai: bobot,
    };
    if (gambarUrl.trim()) qPayload.gambarUrl = gambarUrl.trim();

    let kPayload: Omit<QuestionKey, 'questionId' | 'authorId' | 'updatedAt'> = {
      tipe,
      pembahasan: pembahasan.trim(),
    };

    if (tipe === 'PG') {
      const cleanedOpsi = opsi.map((o) => ({ ...o, teks: o.teks.trim() }));
      if (cleanedOpsi.some((o) => !o.teks)) {
        setErrorMsg('Semua opsi jawaban PG wajib diisi.');
        return;
      }
      qPayload = { ...qPayload, opsi: cleanedOpsi };
      kPayload = { ...kPayload, kunciPg: kunciPg || cleanedOpsi[0].id };
    } else if (tipe === 'PGK') {
      const cleanedOpsi = opsi.map((o) => ({ ...o, teks: o.teks.trim() }));
      if (cleanedOpsi.some((o) => !o.teks)) {
        setErrorMsg('Semua opsi jawaban PG Kompleks wajib diisi.');
        return;
      }
      if (kunciPgk.length === 0) {
        setErrorMsg('Pilih minimal 1 kunci jawaban benar untuk PG Kompleks.');
        return;
      }
      qPayload = { ...qPayload, opsi: cleanedOpsi, pgkMode };
      kPayload = { ...kPayload, kunciPgk };
    } else if (tipe === 'BS') {
      qPayload = { ...qPayload, bsMode, bsPenilaian };
      if (bsMode === 'tunggal') {
        kPayload = { ...kPayload, kunciBsTunggal };
      } else {
        const cleanedSt = pernyataan.map((p) => ({ ...p, teks: p.teks.trim() }));
        if (cleanedSt.some((p) => !p.teks)) {
          setErrorMsg('Semua teks pernyataan Benar/Salah wajib diisi.');
          return;
        }
        qPayload = { ...qPayload, pernyataan: cleanedSt };
        kPayload = { ...kPayload, kunciBsTabel };
      }
    } else if (tipe === 'ISIAN') {
      const accepted = kunciIsianRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (accepted.length === 0) {
        setErrorMsg('Isi minimal 1 variasi kunci jawaban isian singkat.');
        return;
      }
      qPayload = { ...qPayload, isianCaseSensitive, isianAbaikanTandaBaca };
      kPayload = { ...kPayload, kunciIsian: accepted };
    } else if (tipe === 'ESSAY') {
      kPayload = { ...kPayload, rubrikEssay: rubrikEssay.trim() };
    }

    setSaving(true);
    try {
      await saveQuestionAndKey(qPayload, kPayload);
      onSaved();
      onClose();
    } catch {
      setErrorMsg('Gagal menyimpan soal. Periksa koneksi dan izin akun.');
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
              {initialQuestion ? 'Edit Butir Soal' : 'Tambah Butir Soal Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Kunci jawaban disimpan terpisah agar tidak dapat diakses siswa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Pilihan 5 Tipe Soal */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Jenis Soal</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'] as QuestionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipe(t)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tipe === t
                      ? 'bg-white text-sky-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {QUESTION_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kelas</label>
              <input
                type="text"
                value={kelasTingkat}
                onChange={(e) => setKelasTingkat(e.target.value)}
                placeholder="Mis. 6 / VII / X"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kesulitan</label>
              <select
                value={kesulitan}
                onChange={(e) => setKesulitan(e.target.value as DifficultyLevel)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="mudah">Mudah</option>
                <option value="sedang">Sedang</option>
                <option value="sulit">Sulit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bobot Nilai</label>
              <input
                type="number"
                min={1}
                max={100}
                step={0.5}
                value={bobotNilai}
                onChange={(e) => setBobotNilai(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Pertanyaan</label>
            <textarea
              rows={3}
              value={teks}
              onChange={(e) => setTeks(e.target.value)}
              placeholder="Tuliskan pokok soal dengan jelas..."
              className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          {/* Gambar Soal Opsional */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                URL Gambar Soal (Opsional)
              </label>
              <input
                type="url"
                value={gambarUrl}
                onChange={(e) => setGambarUrl(e.target.value)}
                placeholder="https://... atau unggah file di samping"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <label className="h-10 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              {uploading ? 'Mengunggah...' : 'Unggah Gambar'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                disabled={uploading}
              />
            </label>
          </div>

          {/* Editor Khusus Per Tipe Soal */}
          {(tipe === 'PG' || tipe === 'PGK') && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">
                  {tipe === 'PG'
                    ? 'Opsi Jawaban (Pilih 1 jawaban benar)'
                    : 'Opsi Jawaban (Centang semua jawaban benar)'}
                </p>
                <button
                  type="button"
                  onClick={addOption}
                  disabled={opsi.length >= 5}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Opsi (maks. 5)
                </button>
              </div>

              {tipe === 'PGK' && (
                <div className="flex items-center gap-4 text-xs text-slate-700">
                  <span className="font-medium">Mode Penilaian PGK:</span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={pgkMode === 'all_or_nothing'}
                      onChange={() => setPgkMode('all_or_nothing')}
                    />
                    Semua Benar (All-or-Nothing)
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={pgkMode === 'parsial'}
                      onChange={() => setPgkMode('parsial')}
                    />
                    Skor Parsial
                  </label>
                </div>
              )}

              <div className="space-y-2">
                {opsi.map((opt, idx) => {
                  const label = String.fromCharCode(65 + idx);
                  const checked = tipe === 'PG' ? kunciPg === opt.id : kunciPgk.includes(opt.id);
                  return (
                    <div key={opt.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => (tipe === 'PG' ? setKunciPg(opt.id) : handleTogglePgk(opt.id))}
                        className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                          checked
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                        title="Tandai sebagai kunci jawaban benar"
                      >
                        {label} {checked ? '· Benar' : ''}
                      </button>
                      <input
                        type="text"
                        value={opt.teks}
                        onChange={(e) => {
                          const next = [...opsi];
                          next[idx] = { ...opt, teks: e.target.value };
                          setOpsi(next);
                        }}
                        placeholder={`Teks pilihan ${label}`}
                        className="flex-1 h-9 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                      {opsi.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeOption(opt.id)}
                          className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Hapus opsi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tipe === 'BS' && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <span className="font-semibold text-slate-800">Format Benar/Salah:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={bsMode === 'tunggal'}
                    onChange={() => setBsMode('tunggal')}
                  />
                  Pernyataan Tunggal
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={bsMode === 'tabel'}
                    onChange={() => setBsMode('tabel')}
                  />
                  Tabel Multi-Pernyataan
                </label>
              </div>

              {bsMode === 'tunggal' ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-600">Kunci Jawaban:</span>
                  <button
                    type="button"
                    onClick={() => setKunciBsTunggal(true)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      kunciBsTunggal
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    Benar
                  </button>
                  <button
                    type="button"
                    onClick={() => setKunciBsTunggal(false)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      !kunciBsTunggal
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    Salah
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-4 text-xs text-slate-700">
                      <span className="font-medium">Penilaian:</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={bsPenilaian === 'per_pernyataan'}
                          onChange={() => setBsPenilaian('per_pernyataan')}
                        />
                        Proporsional per Pernyataan
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={bsPenilaian === 'semua_benar'}
                          onChange={() => setBsPenilaian('semua_benar')}
                        />
                        Harus Semua Benar
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={addStatement}
                      disabled={pernyataan.length >= 8}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Pernyataan
                    </button>
                  </div>

                  {pernyataan.map((st, idx) => {
                    const ans = !!kunciBsTabel[st.id];
                    return (
                      <div key={st.id} className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500 w-5">{idx + 1}.</span>
                        <input
                          type="text"
                          value={st.teks}
                          onChange={(e) => {
                            const next = [...pernyataan];
                            next[idx] = { ...st, teks: e.target.value };
                            setPernyataan(next);
                          }}
                          placeholder={`Pernyataan ${idx + 1}`}
                          className="flex-1 h-9 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                        />
                        <button
                          type="button"
                          onClick={() => setKunciBsTabel({ ...kunciBsTabel, [st.id]: true })}
                          className={`px-3 h-9 text-xs font-medium rounded-lg border cursor-pointer ${
                            ans
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          Benar
                        </button>
                        <button
                          type="button"
                          onClick={() => setKunciBsTabel({ ...kunciBsTabel, [st.id]: false })}
                          className={`px-3 h-9 text-xs font-medium rounded-lg border cursor-pointer ${
                            !ans
                              ? 'bg-red-700 border-red-700 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          Salah
                        </button>
                        {pernyataan.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeStatement(st.id)}
                            className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tipe === 'ISIAN' && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Variasi Kunci Jawaban yang Diterima (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={kunciIsianRaw}
                  onChange={(e) => setKunciIsianRaw(e.target.value)}
                  placeholder="Contoh: Jakarta, DKI Jakarta, ibu kota"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!isianCaseSensitive}
                    onChange={(e) => setIsianCaseSensitive(!e.target.checked)}
                  />
                  Abaikan huruf besar/kecil (case-insensitive)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isianAbaikanTandaBaca}
                    onChange={(e) => setIsianAbaikanTandaBaca(e.target.checked)}
                  />
                  Abaikan tanda baca di akhir jawaban
                </label>
              </div>
            </div>
          )}

          {tipe === 'ESSAY' && (
            <div className="pt-3 border-t border-slate-200">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rubrik / Pedoman Penskoran Guru
              </label>
              <textarea
                rows={3}
                value={rubrikEssay}
                onChange={(e) => setRubrikEssay(e.target.value)}
                placeholder="Tuliskan kriteria penilaian (mis. Skor maksimal jika menyebutkan 2 alasan beserta contoh)..."
                className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Pembahasan (Opsional — hanya tampil bila diaktifkan guru pada paket ujian)
            </label>
            <textarea
              rows={2}
              value={pembahasan}
              onChange={(e) => setPembahasan(e.target.value)}
              placeholder="Penjelasan singkat jawaban benar..."
              className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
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
              {saving ? 'Menyimpan...' : 'Simpan Soal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
