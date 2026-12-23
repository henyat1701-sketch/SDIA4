import React, { useEffect, useMemo, useState } from 'react';
import { Check, Save } from 'lucide-react';
import {
  ATTEMPT_STATUS_LABELS,
  Exam,
  ExamAttempt,
  QUESTION_TYPE_LABELS,
  Question,
  QuestionKey,
} from '../../types/cbt';
import { fetchAllAttemptsForExam, saveManualScoresAndGrade } from '../../lib/firestoreApi';
import { gradeObjectiveQuestion } from '../../lib/grading';

interface Props {
  exams: Exam[];
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
}

export const KoreksiView: React.FC<Props> = ({ exams, questions, questionKeys }) => {
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || '');
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string>('');
  const [draftScores, setDraftScores] = useState<Record<string, { skor: string; catatan: string }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const qMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const loadAttempts = async (examId: string) => {
    if (!examId) {
      setAttempts([]);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchAllAttemptsForExam(examId);
      const finished = list.filter((a) => a.status !== 'in_progress');
      setAttempts(finished);
      if (finished.length > 0 && !finished.some((a) => a.id === selectedAttemptId)) {
        setSelectedAttemptId(finished[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAttempts(selectedExamId);
  }, [selectedExamId]);

  const activeAttempt = attempts.find((a) => a.id === selectedAttemptId);

  useEffect(() => {
    if (!activeAttempt) {
      setDraftScores({});
      return;
    }
    const init: Record<string, { skor: string; catatan: string }> = {};
    for (const qid of activeAttempt.questionOrder) {
      const q = qMap.get(qid);
      if (!q) continue;
      if (activeAttempt.manualScores?.[qid]) {
        init[qid] = {
          skor: String(activeAttempt.manualScores[qid].skor),
          catatan: activeAttempt.manualScores[qid].catatan || '',
        };
      } else if (q.tipe === 'ISIAN') {
        const auto = gradeObjectiveQuestion(q, questionKeys[qid], activeAttempt.answers[qid]);
        init[qid] = { skor: String(auto.score), catatan: '' };
      } else if (q.tipe === 'ESSAY') {
        init[qid] = { skor: '', catatan: '' };
      }
    }
    setDraftScores(init);
    setSavedNotice(false);
  }, [activeAttempt?.id]);

  const reviewQuestions = useMemo(() => {
    if (!activeAttempt) return [];
    return activeAttempt.questionOrder
      .map((qid) => qMap.get(qid))
      .filter((q): q is Question => !!q && (q.tipe === 'ESSAY' || q.tipe === 'ISIAN'));
  }, [activeAttempt, qMap]);

  const handleSave = async () => {
    if (!activeAttempt) return;
    const manualPayload: Record<string, { skor: number; catatan: string }> = {};
    for (const q of reviewQuestions) {
      const entry = draftScores[q.id];
      if (!entry || entry.skor.trim() === '') continue;
      const numeric = Math.max(0, Math.min(q.bobotNilai, Number(entry.skor) || 0));
      manualPayload[q.id] = { skor: numeric, catatan: entry.catatan.trim() };
    }
    setSaving(true);
    setSavedNotice(false);
    try {
      await saveManualScoresAndGrade(activeAttempt, questions, questionKeys, manualPayload);
      await loadAttempts(selectedExamId);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Koreksi Essay &amp; Isian Singkat</h1>
          <p className="text-sm text-slate-600">
            Nilai jawaban uraian berdasarkan rubrik dan tinjau jawaban isian singkat bila terdapat perbedaan ejaan.
          </p>
        </div>
        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg min-w-[240px]"
        >
          {exams.length === 0 && <option value="">Belum ada paket ujian</option>}
          {exams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.judul}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Memuat lembar jawaban peserta...</p>
      ) : attempts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">Belum ada jawaban terkumpul</p>
          <p className="mt-1 text-xs text-slate-500">
            Lembar jawaban siswa akan muncul di sini setelah siswa menekan tombol Selesai Ujian.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Daftar Peserta */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {attempts.map((a) => {
              const active = a.id === selectedAttemptId;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedAttemptId(a.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-sky-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {a.namaSiswa}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                      {typeof a.finalScore === 'number' ? a.finalScore.toFixed(1) : '—'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ATTEMPT_STATUS_LABELS[a.status]}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Lembar Koreksi */}
          <div className="lg:col-span-8 space-y-4">
            {!activeAttempt ? null : reviewQuestions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                Paket ujian ini tidak memiliki soal Essay atau Isian Singkat. Nilai dihitung otomatis di menu Monitoring Live.
              </div>
            ) : (
              <>
                {reviewQuestions.map((q, idx) => {
                  const key = questionKeys[q.id];
                  const studentAns =
                    typeof activeAttempt.answers[q.id] === 'string'
                      ? (activeAttempt.answers[q.id] as string)
                      : '';
                  const draft = draftScores[q.id] || { skor: '', catatan: '' };

                  return (
                    <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          #{idx + 1} · <strong className="text-sky-800">{QUESTION_TYPE_LABELS[q.tipe]}</strong>
                        </span>
                        <span className="font-mono tabular-nums">Skor Maks: {q.bobotNilai}</span>
                      </div>

                      <p className="text-sm font-medium text-slate-900 leading-relaxed">{q.teks}</p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                          <p className="text-xs font-semibold text-slate-600">Jawaban Siswa</p>
                          <p className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                            {studentAns || <span className="italic text-slate-400">(Kosong)</span>}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-lg bg-sky-50/60 border border-sky-200/70 space-y-1.5">
                          <p className="text-xs font-semibold text-sky-900">
                            {q.tipe === 'ESSAY' ? 'Rubrik Penskoran Guru' : 'Variasi Kunci Diterima'}
                          </p>
                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {q.tipe === 'ESSAY'
                              ? key?.rubrikEssay || 'Belum ada rubrik tertulis.'
                              : (key?.kunciIsian || []).join(', ') || '—'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Skor (0–{q.bobotNilai})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={q.bobotNilai}
                            step={0.5}
                            value={draft.skor}
                            onChange={(e) =>
                              setDraftScores({
                                ...draftScores,
                                [q.id]: { ...draft, skor: e.target.value },
                              })
                            }
                            className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Catatan Umpan Balik Guru (Opsional)
                          </label>
                          <input
                            type="text"
                            value={draft.catatan}
                            onChange={(e) =>
                              setDraftScores({
                                ...draftScores,
                                [q.id]: { ...draft, catatan: e.target.value },
                              })
                            }
                            placeholder="Mis. Jawaban sudah tepat dan jelas."
                            className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-1">
                  {savedNotice ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <Check className="w-4 h-4" />
                      Nilai dan umpan balik berhasil disimpan.
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Menyimpan...' : 'Simpan Hasil Koreksi'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
