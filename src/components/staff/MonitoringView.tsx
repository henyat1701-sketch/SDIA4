import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { RotateCcw, Calculator } from 'lucide-react';
import {
  ATTEMPT_STATUS_LABELS,
  ClassRoom,
  Exam,
  ExamAttempt,
  Question,
  QuestionKey,
} from '../../types/cbt';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { autoGradeAttempt, resetStudentAttempt } from '../../lib/firestoreApi';

interface Props {
  exams: Exam[];
  classes: ClassRoom[];
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
  isAdmin: boolean;
}

export const MonitoringView: React.FC<Props> = ({
  exams,
  classes,
  questions,
  questionKeys,
  isAdmin,
}) => {
  const [selectedExamId, setSelectedExamId] = useState(
    exams.find((e) => e.status === 'aktif')?.id || exams[0]?.id || ''
  );
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [gradingAll, setGradingAll] = useState(false);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nama])), [classes]);
  const selectedExam = exams.find((e) => e.id === selectedExamId);

  useEffect(() => {
    if (!selectedExamId) {
      setAttempts([]);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'examAttempts'),
      where('examId', '==', selectedExamId),
      limit(250)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAttempts(snap.docs.map((d) => d.data() as ExamAttempt));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'examAttempts');
      }
    );
    return unsub;
  }, [selectedExamId]);

  const counts = useMemo(() => {
    const c = { working: 0, submitted: 0, grading: 0, graded: 0 };
    attempts.forEach((a) => {
      if (a.status === 'in_progress') c.working++;
      else if (a.status === 'submitted') c.submitted++;
      else if (a.status === 'grading') c.grading++;
      else if (a.status === 'graded') c.graded++;
    });
    return c;
  }, [attempts]);

  const handleAutoGradeAll = async () => {
    const pending = attempts.filter((a) => a.status === 'submitted' || a.status === 'grading');
    if (pending.length === 0) return;
    setGradingAll(true);
    try {
      for (const a of pending) {
        await autoGradeAttempt(a, questions, questionKeys);
      }
    } finally {
      setGradingAll(false);
    }
  };

  const handleReset = async (a: ExamAttempt) => {
    if (!confirm(`Reset sesi ujian milik ${a.namaSiswa}? Siswa harus mengerjakan ulang dari awal.`)) return;
    await resetStudentAttempt(a.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Monitoring Live</h1>
          <p className="text-sm text-slate-600">
            Pantau status pengerjaan peserta, jumlah pelanggaran tab, dan hitung skor otomatis secara real-time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleAutoGradeAll()}
          disabled={gradingAll || (counts.submitted === 0 && counts.grading === 0)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Calculator className="w-4 h-4" />
          {gradingAll ? 'Menghitung...' : 'Hitung Nilai Otomatis'}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg min-w-[260px]"
        >
          {exams.length === 0 && <option value="">Belum ada paket ujian</option>}
          {exams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.judul} ({ex.status})
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            Mengerjakan: <strong className="font-mono tabular-nums text-sky-700">{counts.working}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Terkumpul: <strong className="font-mono tabular-nums text-amber-700">{counts.submitted}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Menunggu Essay: <strong className="font-mono tabular-nums text-amber-700">{counts.grading}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Selesai Dinilai: <strong className="font-mono tabular-nums text-emerald-700">{counts.graded}</strong>
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="py-3 px-4">Peserta</th>
              <th className="py-3 px-4">Kelas</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Terjawab</th>
              <th className="py-3 px-4 text-right">Pelanggaran Tab</th>
              <th className="py-3 px-4 text-right">Nilai</th>
              {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-xs text-slate-500">
                  Memuat data peserta...
                </td>
              </tr>
            ) : attempts.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-xs text-slate-500">
                  {selectedExam
                    ? 'Belum ada siswa yang memulai paket ujian ini.'
                    : 'Pilih paket ujian terlebih dahulu.'}
                </td>
              </tr>
            ) : (
              attempts.map((a) => {
                const answeredCount = Object.keys(a.answers || {}).length;
                const statusClass =
                  a.status === 'graded'
                    ? 'text-emerald-700'
                    : a.status === 'in_progress'
                    ? 'text-sky-700'
                    : 'text-amber-700';
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{a.namaSiswa}</p>
                      <p className="text-xs font-mono text-slate-500">{a.nomorInduk || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {classMap.get(a.kelasId) || a.kelasId || '—'}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold ${statusClass}`}>
                      {ATTEMPT_STATUS_LABELS[a.status]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {answeredCount} / {a.questionOrder.length}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        a.violations > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {a.violations}x
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {typeof a.finalScore === 'number' ? a.finalScore.toFixed(1) : '—'}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleReset(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                          title="Reset sesi ujian"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
