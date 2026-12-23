import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Copy, Check } from 'lucide-react';
import {
  ClassRoom,
  EXAM_STATUS_LABELS,
  Exam,
  ExamSecret,
  ExamStatus,
  Question,
  Subject,
} from '../../types/cbt';
import { deleteExam, updateExamStatus } from '../../lib/firestoreApi';
import { ExamFormModal } from './ExamFormModal';

interface Props {
  exams: Exam[];
  examSecrets: Record<string, ExamSecret>;
  subjects: Subject[];
  classes: ClassRoom[];
  questions: Question[];
  onRefresh: () => Promise<void>;
}

export const PaketUjianView: React.FC<Props> = ({
  exams,
  examSecrets,
  subjects,
  classes,
  questions,
  onRefresh,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.nama])), [subjects]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nama])), [classes]);

  const copyToken = async (id: string, token: string) => {
    await navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleStatus = async (examId: string, status: ExamStatus) => {
    await updateExamStatus(examId, status);
    await onRefresh();
  };

  const handleDelete = async (exam: Exam) => {
    if (!confirm(`Hapus paket ujian "${exam.judul}"?`)) return;
    await deleteExam(exam.id);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Paket Ujian</h1>
          <p className="text-sm text-slate-600">
            Atur jadwal, durasi, kelas peserta, token masuk, serta aturan pengacakan soal.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          disabled={subjects.length === 0 || classes.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Paket Ujian
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">Belum ada paket ujian</p>
          <p className="mt-1 text-xs text-slate-500">
            Susun paket ujian dengan memilih soal dari Bank Soal dan menentukan kelas peserta.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {exams.map((exam) => {
            const token = examSecrets[exam.id]?.token || '—';
            const kelasNames = exam.kelasIds.map((id) => classMap.get(id) || id).join(', ');
            const statusColor =
              exam.status === 'aktif'
                ? 'text-emerald-700'
                : exam.status === 'selesai'
                ? 'text-slate-500'
                : 'text-amber-700';

            return (
              <div key={exam.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-semibold ${statusColor}`}>
                      {EXAM_STATUS_LABELS[exam.status]}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{subjectMap.get(exam.subjectId) || exam.subjectId}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{kelasNames}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{exam.judul}</h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="tabular-nums">{exam.questionIds.length} soal</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{exam.durasiMenit} menit</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">KKM {exam.kkm}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      Token:{' '}
                      <code className="font-mono font-semibold text-slate-900 tracking-wider">
                        {token}
                      </code>
                      {token !== '—' && (
                        <button
                          type="button"
                          onClick={() => void copyToken(exam.id, token)}
                          className="text-slate-400 hover:text-sky-700 cursor-pointer"
                          title="Salin token"
                        >
                          {copiedId === exam.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={exam.status}
                    onChange={(e) => void handleStatus(exam.id, e.target.value as ExamStatus)}
                    className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg cursor-pointer"
                  >
                    <option value="draft">Draf</option>
                    <option value="aktif">Aktif</option>
                    <option value="selesai">Selesai</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setEditing(exam)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(exam)}
                    className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    title="Hapus paket ujian"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(showCreate || editing) && (
        <ExamFormModal
          subjects={subjects}
          classes={classes}
          questions={questions}
          initialExam={editing || undefined}
          initialToken={editing ? examSecrets[editing.id]?.token : undefined}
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
