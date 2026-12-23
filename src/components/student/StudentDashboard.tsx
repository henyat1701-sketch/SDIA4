import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { GraduationCap, LogOut, UserCheck, KeyRound, Play, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ATTEMPT_STATUS_LABELS, ClassRoom, Exam, ExamAttempt, ExamItem, Subject } from '../../types/cbt';
import {
  fetchClasses,
  fetchExamItems,
  fetchExamsForStudent,
  fetchStudentAttempts,
  fetchSubjects,
} from '../../lib/firestoreApi';
import { db } from '../../lib/firebase';
import { seededShuffle, sha256Hex } from '../../lib/grading';
import { ProfileSetupModal } from '../ProfileSetupModal';
import { ExamRoom } from './ExamRoom';

export const StudentDashboard: React.FC = () => {
  const { profile, school, logout } = useAuth();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Token entry modal
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [starting, setStarting] = useState(false);

  // Active exam session
  const [activeSession, setActiveSession] = useState<{
    exam: Exam;
    items: ExamItem[];
    attempt: ExamAttempt;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [cls, sub, ex, att] = await Promise.all([
        fetchClasses(),
        fetchSubjects(),
        fetchExamsForStudent(),
        fetchStudentAttempts(profile.uid),
      ]);
      setClasses(cls);
      setSubjects(sub);
      setExams(ex);
      setAttempts(att);
      if (!profile.kelasId && cls.length > 0) {
        setShowProfileModal(true);
      }
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.nama])), [subjects]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nama])), [classes]);
  const attemptMap = useMemo(() => new Map(attempts.map((a) => [a.examId, a])), [attempts]);

  const myExams = useMemo(() => {
    if (!profile?.kelasId) return exams;
    return exams.filter((e) => e.kelasIds.includes(profile.kelasId || ''));
  }, [exams, profile?.kelasId]);

  const handleOpenExam = async (exam: Exam) => {
    if (!profile) return;
    const existing = attemptMap.get(exam.id);
    if (existing && existing.status === 'in_progress') {
      setStarting(true);
      try {
        const items = await fetchExamItems(exam.id);
        setActiveSession({ exam, items, attempt: existing });
      } finally {
        setStarting(false);
      }
      return;
    }
    setSelectedExam(exam);
    setTokenInput('');
    setTokenError('');
  };

  const handleStartWithToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !profile) return;
    setTokenError('');
    const hash = await sha256Hex(tokenInput);
    if (hash !== selectedExam.tokenHash) {
      setTokenError('Token ujian tidak sesuai. Mintalah token yang benar kepada pengawas.');
      return;
    }

    setStarting(true);
    try {
      const items = await fetchExamItems(selectedExam.id);
      if (items.length === 0) {
        setTokenError('Paket ujian ini belum memiliki butir soal.');
        setStarting(false);
        return;
      }

      const attemptId = `${selectedExam.id}_${profile.uid}`;
      const ref = doc(db, 'examAttempts', attemptId);
      const snap = await getDoc(ref);
      let attempt: ExamAttempt;

      if (snap.exists()) {
        attempt = snap.data() as ExamAttempt;
      } else {
        const baseIds = items.map((it) => it.id);
        const questionOrder = selectedExam.acakSoal
          ? seededShuffle(baseIds, attemptId)
          : baseIds;
        const optionOrderMap: Record<string, string[]> = {};
        if (selectedExam.acakOpsi) {
          items.forEach((it) => {
            if ((it.tipe === 'PG' || it.tipe === 'PGK') && it.opsi && it.opsi.length > 0) {
              optionOrderMap[it.id] = seededShuffle(
                it.opsi.map((o) => o.id),
                `${attemptId}_${it.id}`
              );
            }
          });
        }
        const maxScore = items.reduce((sum, it) => sum + (it.bobotNilai || 0), 0);
        const hasEssay = items.some((it) => it.tipe === 'ESSAY');
        const expiresAtMs = Date.now() + selectedExam.durasiMenit * 60_000;

        await setDoc(ref, {
          id: attemptId,
          examId: selectedExam.id,
          uid: profile.uid,
          namaSiswa: profile.nama,
          nomorInduk: profile.nomorInduk || '',
          kelasId: profile.kelasId || 'umum',
          subjectId: selectedExam.subjectId,
          status: 'in_progress',
          startedAt: serverTimestamp(),
          expiresAtMs,
          questionOrder,
          optionOrderMap,
          answers: {},
          doubtful: [],
          violations: 0,
          violationLogs: [],
          maxScore,
          hasEssay,
          updatedAt: serverTimestamp(),
        });

        const created = await getDoc(ref);
        attempt = created.data() as ExamAttempt;
      }

      setSelectedExam(null);
      setActiveSession({ exam: selectedExam, items, attempt });
    } catch (err) {
      setTokenError(
        err instanceof Error ? err.message : 'Gagal memulai sesi ujian.'
      );
    } finally {
      setStarting(false);
    }
  };

  if (activeSession) {
    return (
      <ExamRoom
        exam={activeSession.exam}
        items={activeSession.items}
        initialAttempt={activeSession.attempt}
        onFinished={() => {
          setActiveSession(null);
          void loadData();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <GraduationCap className="w-6 h-6 text-sky-700" />
            <span className="text-base font-bold text-slate-900">UjianKu Sekolah</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" />
              <span className="hidden sm:inline">{profile?.nama}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-sky-700">
              {school?.namaSekolah || 'Portal Peserta Ujian'}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              Daftar Ujian {profile?.kelasId ? classMap.get(profile.kelasId) || '' : 'Saya'}
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            NISN: <span className="font-mono text-slate-800">{profile?.nomorInduk || 'Belum diisi'}</span>
          </p>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Memuat daftar ujian...</div>
        ) : myExams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada ujian aktif untuk kelas Anda</p>
            <p className="mt-1 text-xs text-slate-500">
              Pastikan pilihan kelas pada profil sudah sesuai atau tunggu jadwal ujian diaktifkan guru.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myExams.map((exam) => {
              const att = attemptMap.get(exam.id);
              const isWorking = att?.status === 'in_progress';
              const isFinished = att && att.status !== 'in_progress';
              const canSeeScore =
                isFinished && exam.tampilkanNilai && att.status === 'graded' && typeof att.finalScore === 'number';

              return (
                <div key={exam.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-800">
                        {subjectMap.get(exam.subjectId) || exam.subjectId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{exam.durasiMenit} menit</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{exam.questionIds.length} soal</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{exam.judul}</h2>
                    {exam.deskripsi && (
                      <p className="text-xs text-slate-600 leading-relaxed">{exam.deskripsi}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                    {isFinished ? (
                      <div className="space-y-0.5">
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          {ATTEMPT_STATUS_LABELS[att.status]}
                        </p>
                        {canSeeScore ? (
                          <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                            Nilai: {att.finalScore?.toFixed(1)}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-500">
                            {exam.tampilkanNilai ? 'Menunggu penilaian guru' : 'Nilai disembunyikan guru'}
                          </p>
                        )}
                      </div>
                    ) : exam.status === 'aktif' ? (
                      <button
                        type="button"
                        onClick={() => void handleOpenExam(exam)}
                        disabled={starting}
                        className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        {isWorking ? 'Lanjutkan Ujian' : 'Mulai Ujian'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Ujian telah berakhir</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal Input Token */}
      {selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleStartWithToken}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-slate-900">
              <KeyRound className="w-5 h-5 text-sky-700" />
              <h2 className="text-base font-semibold">Masukkan Token Ujian</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Paket: <strong>{selectedExam.judul}</strong> ({selectedExam.durasiMenit} menit).
              Masukkan token yang diberikan guru/pengawas.
            </p>
            <input
              type="text"
              autoFocus
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
              placeholder="CONTOH: IPA123"
              className="w-full h-12 px-4 text-center font-mono text-lg tracking-widest uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            {tokenError && <p className="text-xs text-red-700">{tokenError}</p>}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={starting || !tokenInput.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {starting ? 'Memverifikasi...' : 'Masuk Ruang Ujian'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showProfileModal && (
        <ProfileSetupModal classes={classes} onClose={() => setShowProfileModal(false)} />
      )}
    </div>
  );
};
