import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  Question,
  QuestionKey,
  QuestionType,
  Subject,
} from '../../types/cbt';
import { deleteQuestionAndKey } from '../../lib/firestoreApi';
import { QuestionFormModal } from './QuestionFormModal';

interface Props {
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
  subjects: Subject[];
  onRefresh: () => Promise<void>;
}

export const BankSoalView: React.FC<Props> = ({
  questions,
  questionKeys,
  subjects,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | QuestionType>('ALL');
  const [filterSubject, setFilterSubject] = useState('ALL');
  const [editing, setEditing] = useState<Question | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.nama])),
    [subjects]
  );

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (filterType !== 'ALL' && q.tipe !== filterType) return false;
      if (filterSubject !== 'ALL' && q.subjectId !== filterSubject) return false;
      if (search.trim()) {
        const needle = search.toLowerCase();
        return (
          q.teks.toLowerCase().includes(needle) ||
          (subjectMap.get(q.subjectId) || '').toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [questions, filterType, filterSubject, search, subjectMap]);

  const handleDelete = async (q: Question) => {
    if (!confirm(`Hapus soal "${q.teks.slice(0, 60)}..." dari bank soal?`)) return;
    await deleteQuestionAndKey(q.id);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bank Soal</h1>
          <p className="text-sm text-slate-600">
            {questions.length} butir soal tersedia · Kunci jawaban tersimpan aman terpisah
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          disabled={subjects.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Soal
        </button>
      </div>

      {subjects.length === 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
          Tambahkan minimal 1 mata pelajaran di menu <strong>Data Master</strong> sebelum membuat butir soal.
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['ALL', 'PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterType === t
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'ALL' ? 'Semua' : t}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="ALL">Semua Mapel</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari teks soal..."
              className="w-full sm:w-56 h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>
      </div>

      {/* Daftar Soal */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">Belum ada soal yang sesuai</p>
          <p className="mt-1 text-xs text-slate-500">
            Klik tombol Tambah Soal untuk membuat soal PG, PG Kompleks, Benar/Salah, Isian Singkat, atau Essay.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filtered.map((q, idx) => (
            <div key={q.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono text-slate-400 tabular-nums">#{idx + 1}</span>
                  <span className="font-semibold text-sky-800">{QUESTION_TYPE_LABELS[q.tipe]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{subjectMap.get(q.subjectId) || q.subjectId}</span>
                  <span aria-hidden="true">·</span>
                  <span>Kelas {q.kelasTingkat}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DIFFICULTY_LABELS[q.kesulitan]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">Bobot {q.bobotNilai}</span>
                </div>
                <p className="text-sm text-slate-900 leading-relaxed line-clamp-2">{q.teks}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing(q)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(q)}
                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                  title="Hapus soal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(showCreate || editing) && (
        <QuestionFormModal
          subjects={subjects}
          initialQuestion={editing || undefined}
          initialKey={editing ? questionKeys[editing.id] : undefined}
          onClose={() => {
            setShowCreate(false);
            setEditing(null);
          }}
          onSaved={() => void onRefresh()}
        />
      )}
    </div>
  );
};
