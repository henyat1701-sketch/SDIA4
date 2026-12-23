import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  X,
  AlertTriangle,
  CheckCircle2,
  Wifi,
  WifiOff,
  Maximize2,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { AnswerValue, Exam, ExamAttempt, ExamItem, QUESTION_TYPE_LABELS, ViolationLog } from '../../types/cbt';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { countWords, formatRemainingTime, isQuestionAnswered } from '../../lib/grading';

interface Props {
  exam: Exam;
  items: ExamItem[];
  initialAttempt: ExamAttempt;
  onFinished: () => void;
}

export const ExamRoom: React.FC<Props> = ({ exam, items, initialAttempt, onFinished }) => {
  const localKey = `cbt_draft_${initialAttempt.id}`;
  const itemMap = new Map(items.map((it) => [it.id, it]));
  const orderedIds =
    initialAttempt.questionOrder.length > 0
      ? initialAttempt.questionOrder
      : items.map((it) => it.id);

  // Pulihkan draf lokal bila lebih baru (tahan koneksi putus)
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() => {
    try {
      const saved = localStorage.getItem(localKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { answers?: Record<string, AnswerValue> };
        return { ...initialAttempt.answers, ...(parsed.answers || {}) };
      }
    } catch {
      // ignore storage errors
    }
    return initialAttempt.answers || {};
  });

  const [doubtful, setDoubtful] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(localKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { doubtful?: string[] };
        if (Array.isArray(parsed.doubtful)) return parsed.doubtful;
      }
    } catch {
      // ignore
    }
    return initialAttempt.doubtful || [];
  });

  const [currentIdx, setCurrentIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [syncLabel, setSyncLabel] = useState('Tersimpan');
  const [violations, setViolations] = useState(initialAttempt.violations || 0);
  const [violationLogs, setViolationLogs] = useState<ViolationLog[]>(
    initialAttempt.violationLogs || []
  );
  const [violationBanner, setViolationBanner] = useState('');
  const [remainingSec, setRemainingSec] = useState(() =>
    Math.max(0, Math.floor((initialAttempt.expiresAtMs - Date.now()) / 1000))
  );

  const answersRef = useRef(answers);
  const doubtfulRef = useRef(doubtful);
  const violationsRef = useRef(violations);
  const logsRef = useRef(violationLogs);
  const finishedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  answersRef.current = answers;
  doubtfulRef.current = doubtful;
  violationsRef.current = violations;
  logsRef.current = violationLogs;

  const persistLocal = useCallback(
    (nextAns: Record<string, AnswerValue>, nextDoubt: string[]) => {
      try {
        localStorage.setItem(
          localKey,
          JSON.stringify({ answers: nextAns, doubtful: nextDoubt, savedAt: Date.now() })
        );
      } catch {
        // ignore quota errors
      }
    },
    [localKey]
  );

  const flushToFirestore = useCallback(async () => {
    if (finishedRef.current || !navigator.onLine) {
      setSyncLabel(navigator.onLine ? 'Tersimpan' : 'Tersimpan lokal');
      return;
    }
    setSyncLabel('Menyimpan...');
    try {
      await updateDoc(doc(db, 'examAttempts', initialAttempt.id), {
        answers: answersRef.current,
        doubtful: doubtfulRef.current,
        violations: violationsRef.current,
        violationLogs: logsRef.current.slice(-50),
        updatedAt: serverTimestamp(),
      });
      setSyncLabel('Tersimpan');
    } catch {
      setSyncLabel('Tersimpan lokal');
    }
  }, [initialAttempt.id]);

  const scheduleSync = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSyncLabel('Menyimpan...');
    saveTimerRef.current = window.setTimeout(() => {
      void flushToFirestore();
    }, 1200);
  }, [flushToFirestore]);

  const handleSubmit = useCallback(
    async (reason?: string) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setSubmitting(true);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      const path = `examAttempts/${initialAttempt.id}`;
      try {
        await updateDoc(doc(db, 'examAttempts', initialAttempt.id), {
          answers: answersRef.current,
          doubtful: doubtfulRef.current,
          violations: violationsRef.current,
          violationLogs: logsRef.current.slice(-50),
          status: 'submitted',
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        try {
          localStorage.removeItem(localKey);
        } catch {
          // ignore
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
        void reason;
        onFinished();
      } catch (err) {
        finishedRef.current = false;
        setSubmitting(false);
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [initialAttempt.id, localKey, onFinished]
  );

  // Pantau status koneksi
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void flushToFirestore();
    };
    const onOffline = () => {
      setOnline(false);
      setSyncLabel('Tersimpan lokal');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushToFirestore]);

  // Countdown timer berbasis expiresAtMs (ditetapkan dari server saat mulai)
  useEffect(() => {
    const id = window.setInterval(() => {
      const sec = Math.max(0, Math.floor((initialAttempt.expiresAtMs - Date.now()) / 1000));
      setRemainingSec(sec);
      if (sec <= 0 && !finishedRef.current) {
        void handleSubmit('time_up');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [initialAttempt.expiresAtMs, handleSubmit]);

  // Anti-curang ringan: deteksi pindah tab / jendela
  useEffect(() => {
    const recordViolation = (tipe: string) => {
      if (finishedRef.current) return;
      const nextCount = violationsRef.current + 1;
      const nextLogs = [
        ...logsRef.current,
        { tipe, waktu: new Date().toLocaleTimeString('id-ID') },
      ].slice(-50);
      setViolations(nextCount);
      setViolationLogs(nextLogs);
      violationsRef.current = nextCount;
      logsRef.current = nextLogs;

      const maks = exam.maksPelanggaran ?? 3;
      setViolationBanner(
        `Peringatan (${nextCount}/${maks}): Terdeteksi meninggalkan halaman ujian. Harap tetap fokus.`
      );
      scheduleSync();

      if (exam.aksiPelanggaran === 'auto_submit' && nextCount >= maks) {
        void handleSubmit('max_violations');
      }
    };

    const onVisibility = () => {
      if (document.hidden) recordViolation('Pindah tab');
    };
    const onBlur = () => {
      if (!document.hidden) recordViolation('Keluar jendela');
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [exam.aksiPelanggaran, exam.maksPelanggaran, handleSubmit, scheduleSync]);

  const activeId = orderedIds[currentIdx];
  const activeItem = itemMap.get(activeId);

  const setAnswerFor = (qid: string, val: AnswerValue) => {
    const next = { ...answers, [qid]: val };
    setAnswers(next);
    persistLocal(next, doubtful);
    scheduleSync();
  };

  const toggleDoubtful = (qid: string) => {
    const next = doubtful.includes(qid)
      ? doubtful.filter((id) => id !== qid)
      : [...doubtful, qid];
    setDoubtful(next);
    persistLocal(answers, next);
    scheduleSync();
  };

  const requestFullscreen = () => {
    void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const answeredCount = orderedIds.filter((id) => isQuestionAnswered(answers[id])).length;
  const unansweredCount = orderedIds.length - answeredCount;
  const isCriticalTime = remainingSec < 300;

  const getOrderedOptions = (item: ExamItem) => {
    const raw = item.opsi || [];
    const order = initialAttempt.optionOrderMap?.[item.id];
    if (!order || order.length === 0) return raw;
    const map = new Map(raw.map((o) => [o.id, o]));
    return order.map((id) => map.get(id)).filter((o): o is NonNullable<typeof o> => !!o);
  };

  const navigatorGrid = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Navigasi Soal</h3>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {answeredCount}/{orderedIds.length}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {orderedIds.map((qid, idx) => {
          const isCurrent = idx === currentIdx;
          const isDoubt = doubtful.includes(qid);
          const isAns = isQuestionAnswered(answers[qid]);
          let style = 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50';
          if (isDoubt) style = 'bg-amber-500 border-amber-500 text-white';
          else if (isAns) style = 'bg-emerald-700 border-emerald-700 text-white';
          if (isCurrent) style += ' ring-2 ring-sky-600 ring-offset-1';

          return (
            <button
              key={qid}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setDrawerOpen(false);
              }}
              className={`h-10 rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${style}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs text-slate-600">
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-emerald-700 inline-block" /> Terjawab
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Ragu-ragu
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" /> Belum
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 rounded ring-2 ring-sky-600 inline-block" /> Aktif
        </span>
      </div>

      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="w-full h-10 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
      >
        Selesai &amp; Kumpulkan
      </button>
    </div>
  );

  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Header Tetap (Ringkas <= 15% tinggi layar HP) */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 truncate">{exam.judul}</p>
          <p className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            {online ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Wifi className="w-3 h-3" /> {syncLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700">
                <WifiOff className="w-3 h-3" /> Offline · Tersimpan lokal
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {exam.wajibFullscreen && !document.fullscreenElement && (
            <button
              type="button"
              onClick={requestFullscreen}
              className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              title="Masuk layar penuh"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <div
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg font-mono text-sm font-semibold tabular-nums border ${
              isCriticalTime
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-slate-100 border-slate-200 text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            {formatRemainingTime(remainingSec)}
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden h-9 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="font-mono tabular-nums">{currentIdx + 1}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="hidden sm:inline-flex h-9 px-3.5 items-center text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Selesai
          </button>
        </div>
      </header>

      {violationBanner && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            {violationBanner}
          </span>
          <button
            type="button"
            onClick={() => setViolationBanner('')}
            className="text-amber-800 hover:underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Konten Utama */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-9 bg-white border border-slate-200 rounded-xl p-5 sm:p-8 flex flex-col min-h-[420px]">
          {!activeItem ? (
            <p className="text-sm text-slate-500">Soal tidak ditemukan.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    Soal {currentIdx + 1} dari {orderedIds.length}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-medium text-sky-800">
                    {QUESTION_TYPE_LABELS[activeItem.tipe]}
                  </span>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Bobot {activeItem.bobotNilai}
                </span>
              </div>

              <div className="py-6 space-y-5 flex-1 cbt-no-select">
                <p className="text-base sm:text-lg text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {activeItem.teks}
                </p>

                {activeItem.gambarUrl && (
                  <div className="max-w-lg rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={activeItem.gambarUrl}
                      alt="Ilustrasi soal"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto object-contain max-h-80"
                    />
                  </div>
                )}

                {/* 1. Pilihan Ganda (PG) */}
                {activeItem.tipe === 'PG' && (
                  <div className="space-y-2.5">
                    {getOrderedOptions(activeItem).map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const selected = answers[activeItem.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAnswerFor(activeItem.id, opt.id)}
                          className={`w-full text-left p-4 rounded-lg border flex items-start gap-3 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-sky-50 border-sky-600 text-slate-900'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-md text-xs font-mono font-semibold flex items-center justify-center shrink-0 border ${
                              selected
                                ? 'bg-sky-700 border-sky-700 text-white'
                                : 'bg-slate-50 border-slate-300 text-slate-700'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-sm sm:text-base leading-relaxed pt-0.5">{opt.teks}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2. Pilihan Ganda Kompleks (PGK) */}
                {activeItem.tipe === 'PGK' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500">Pilih lebih dari satu jawaban yang benar:</p>
                    {getOrderedOptions(activeItem).map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const currentArr = Array.isArray(answers[activeItem.id])
                        ? (answers[activeItem.id] as string[])
                        : [];
                      const checked = currentArr.includes(opt.id);
                      const toggle = () => {
                        const next = checked
                          ? currentArr.filter((id) => id !== opt.id)
                          : [...currentArr, opt.id];
                        setAnswerFor(activeItem.id, next);
                      };
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={toggle}
                          className={`w-full text-left p-4 rounded-lg border flex items-start gap-3 transition-colors cursor-pointer ${
                            checked
                              ? 'bg-sky-50 border-sky-600 text-slate-900'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            readOnly
                            className="mt-1 w-4 h-4 accent-sky-700 pointer-events-none"
                          />
                          <span className="text-sm sm:text-base leading-relaxed">
                            <span className="font-mono font-semibold mr-2">{letter}.</span>
                            {opt.teks}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 3. Benar atau Salah */}
                {activeItem.tipe === 'BS' &&
                  ((activeItem.bsMode || 'tunggal') === 'tunggal' ? (
                    <div className="grid grid-cols-2 gap-3 max-w-md">
                      {[
                        { label: 'Benar', value: true },
                        { label: 'Salah', value: false },
                      ].map((opt) => {
                        const active = answers[activeItem.id] === opt.value;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setAnswerFor(activeItem.id, opt.value)}
                            className={`h-14 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                              active
                                ? opt.value
                                  ? 'bg-emerald-700 border-emerald-700 text-white'
                                  : 'bg-red-700 border-red-700 text-white'
                                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="py-3 px-4">Pernyataan</th>
                            <th className="py-3 px-3 text-center w-24">Benar</th>
                            <th className="py-3 px-3 text-center w-24">Salah</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(activeItem.pernyataan || []).map((st, idx) => {
                            const mapAns =
                              typeof answers[activeItem.id] === 'object' &&
                              !Array.isArray(answers[activeItem.id])
                                ? (answers[activeItem.id] as Record<string, boolean>)
                                : {};
                            const val = mapAns[st.id];
                            return (
                              <tr key={st.id}>
                                <td className="py-3 px-4 text-slate-800 leading-relaxed">
                                  <span className="font-mono text-xs text-slate-400 mr-2">
                                    {idx + 1}.
                                  </span>
                                  {st.teks}
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAnswerFor(activeItem.id, { ...mapAns, [st.id]: true })
                                    }
                                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                                      val === true
                                        ? 'bg-emerald-700 border-emerald-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                                    }`}
                                  >
                                    Benar
                                  </button>
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAnswerFor(activeItem.id, { ...mapAns, [st.id]: false })
                                    }
                                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                                      val === false
                                        ? 'bg-red-700 border-red-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                                    }`}
                                  >
                                    Salah
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}

                {/* 4. Isian Singkat */}
                {activeItem.tipe === 'ISIAN' && (
                  <div className="max-w-md space-y-1.5">
                    <label className="block text-xs font-medium text-slate-600">
                      Jawaban Singkat Anda
                    </label>
                    <input
                      type="text"
                      value={typeof answers[activeItem.id] === 'string' ? (answers[activeItem.id] as string) : ''}
                      onChange={(e) => setAnswerFor(activeItem.id, e.target.value)}
                      placeholder="Ketik jawaban singkat di sini..."
                      className="w-full h-12 px-4 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 select-text"
                    />
                  </div>
                )}

                {/* 5. Essay (Uraian) */}
                {activeItem.tipe === 'ESSAY' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-600">
                      Uraian Jawaban Anda
                    </label>
                    <textarea
                      rows={7}
                      value={typeof answers[activeItem.id] === 'string' ? (answers[activeItem.id] as string) : ''}
                      onChange={(e) => setAnswerFor(activeItem.id, e.target.value)}
                      placeholder="Tuliskan jawaban lengkap dan jelas..."
                      className="w-full p-4 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 select-text leading-relaxed"
                    />
                    <p className="text-xs text-slate-500 font-mono tabular-nums text-right">
                      {countWords(
                        typeof answers[activeItem.id] === 'string'
                          ? (answers[activeItem.id] as string)
                          : ''
                      )}{' '}
                      kata ·{' '}
                      {typeof answers[activeItem.id] === 'string'
                        ? (answers[activeItem.id] as string).length
                        : 0}{' '}
                      karakter
                    </p>
                  </div>
                )}
              </div>

              {/* Footer Navigasi */}
              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  disabled={currentIdx === 0}
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Sebelumnya
                </button>

                <button
                  type="button"
                  onClick={() => toggleDoubtful(activeItem.id)}
                  className={`inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium rounded-lg border cursor-pointer transition-colors ${
                    doubtful.includes(activeItem.id)
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'bg-white border-amber-400 text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  Ragu-ragu
                </button>

                {currentIdx < orderedIds.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(orderedIds.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
                  >
                    Berikutnya
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Selesai Ujian
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        {/* Sidebar Navigasi Desktop */}
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 sticky top-20">
          {navigatorGrid}
        </aside>
      </main>

      {/* Drawer Navigasi Mobile */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div className="fixed inset-0 bg-slate-950/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-5 overflow-y-auto z-10 border-l border-slate-200">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {navigatorGrid}
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Pengumpulan */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Kumpulkan Ujian?</h2>
            <p className="text-sm text-slate-600">
              Setelah dikumpulkan, jawaban tidak dapat diubah lagi. Periksa ringkasan Anda:
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-800">
                  {answeredCount}
                </p>
                <p className="text-xs text-emerald-700">Terjawab</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-xl font-bold font-mono tabular-nums text-amber-800">
                  {doubtful.length}
                </p>
                <p className="text-xs text-amber-700">Ragu-ragu</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-100 border border-slate-200">
                <p className="text-xl font-bold font-mono tabular-nums text-slate-800">
                  {unansweredCount}
                </p>
                <p className="text-xs text-slate-600">Belum</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Kembali Kerjakan
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit('manual')}
                disabled={submitting}
                className="px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {submitting ? 'Mengirim...' : 'Ya, Kumpulkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
