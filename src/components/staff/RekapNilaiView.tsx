import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ATTEMPT_STATUS_LABELS,
  ClassRoom,
  Exam,
  ExamAttempt,
  QUESTION_TYPE_LABELS,
  Question,
  QuestionKey,
} from '../../types/cbt';
import { fetchAllAttemptsForExam } from '../../lib/firestoreApi';
import { downloadCsv } from '../../lib/csv';
import { gradeObjectiveQuestion } from '../../lib/grading';

interface Props {
  exams: Exam[];
  classes: ClassRoom[];
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
}

export const RekapNilaiView: React.FC<Props> = ({
  exams,
  classes,
  questions,
  questionKeys,
}) => {
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || '');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(false);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nama])), [classes]);
  const selectedExam = exams.find((e) => e.id === selectedExamId);

  useEffect(() => {
    if (!selectedExamId) {
      setAttempts([]);
      return;
    }
    setLoading(true);
    void fetchAllAttemptsForExam(selectedExamId)
      .then((list) => setAttempts(list))
      .finally(() => setLoading(false));
  }, [selectedExamId]);

  const filtered = useMemo(() => {
    return attempts
      .filter((a) => (filterKelas === 'ALL' ? true : a.kelasId === filterKelas))
      .sort((a, b) => (b.finalScore ?? -1) - (a.finalScore ?? -1));
  }, [attempts, filterKelas]);

  const stats = useMemo(() => {
    const scored = filtered.filter((a) => typeof a.finalScore === 'number');
    if (scored.length === 0) return { avg: 0, max: 0, min: 0, passed: 0, total: scored.length };
    const vals = scored.map((a) => a.finalScore as number);
    const kkm = selectedExam?.kkm ?? 75;
    return {
      avg: Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10,
      max: Math.max(...vals),
      min: Math.min(...vals),
      passed: vals.filter((v) => v >= kkm).length,
      total: vals.length,
    };
  }, [filtered, selectedExam]);

  const itemAnalysis = useMemo(() => {
    if (!selectedExam || filtered.length === 0) return [];
    const qMap = new Map(questions.map((q) => [q.id, q]));
    return selectedExam.questionIds
      .map((qid, idx) => {
        const q = qMap.get(qid);
        if (!q) return null;
        if (q.tipe === 'ESSAY') {
          const vals = filtered
            .map((a) => a.manualScores?.[qid]?.skor)
            .filter((v): v is number => typeof v === 'number');
          const avg = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
          return {
            no: idx + 1,
            tipe: q.tipe,
            teks: q.teks,
            bobot: q.bobotNilai,
            persenTuntas: q.bobotNilai > 0 ? Math.round((avg / q.bobotNilai) * 100) : 0,
            dinilai: vals.length,
          };
        }
        let correct = 0;
        filtered.forEach((a) => {
          const r = gradeObjectiveQuestion(q, questionKeys[qid], a.answers[qid]);
          if (r.isCorrect) correct++;
        });
        return {
          no: idx + 1,
          tipe: q.tipe,
          teks: q.teks,
          bobot: q.bobotNilai,
          persenTuntas: Math.round((correct / filtered.length) * 100),
          dinilai: filtered.length,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedExam, filtered, questions, questionKeys]);

  const handleExport = () => {
    const kkm = selectedExam?.kkm ?? 75;
    downloadCsv(
      `rekap-nilai-${selectedExamId || 'ujian'}.csv`,
      [
        'Nama Siswa',
        'NISN',
        'Kelas',
        'Status',
        'Skor Otomatis',
        'Skor Essay',
        'Nilai Akhir',
        'Keterangan',
        'Pelanggaran Tab',
      ],
      filtered.map((a) => [
        a.namaSiswa,
        a.nomorInduk || '',
        classMap.get(a.kelasId) || a.kelasId,
        ATTEMPT_STATUS_LABELS[a.status],
        a.autoScore ?? '',
        a.essayScore ?? '',
        a.finalScore ?? '',
        typeof a.finalScore === 'number' ? (a.finalScore >= kkm ? 'Tuntas' : 'Remedial') : '',
        a.violations,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekap Nilai &amp; Analisis Butir Soal</h1>
          <p className="text-sm text-slate-600">
            Ringkasan hasil belajar per kelas, ketuntasan KKM, dan ekspor CSV siap buka di Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Ekspor CSV / Excel
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg min-w-[260px]"
        >
          {exams.length === 0 && <option value="">Belum ada paket ujian</option>}
          {exams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.judul}
            </option>
          ))}
        </select>
        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nama}
            </option>
          ))}
        </select>
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Rata-rata Nilai', value: stats.total ? stats.avg.toFixed(1) : '—' },
          { label: 'Nilai Tertinggi', value: stats.total ? stats.max.toFixed(1) : '—' },
          { label: 'Nilai Terendah', value: stats.total ? stats.min.toFixed(1) : '—' },
          {
            label: `Tuntas (KKM ${selectedExam?.kkm ?? 75})`,
            value: stats.total ? `${stats.passed} / ${stats.total}` : '—',
          },
        ].map((m) => (
          <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">{m.label}</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabel Nilai */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="py-3 px-4">Nama Siswa</th>
              <th className="py-3 px-4">Kelas</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Otomatis</th>
              <th className="py-3 px-4 text-right">Essay</th>
              <th className="py-3 px-4 text-right">Nilai Akhir</th>
              <th className="py-3 px-4">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                  Memuat rekap nilai...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                  Belum ada data nilai untuk filter ini.
                </td>
              </tr>
            ) : (
              filtered.map((a) => {
                const kkm = selectedExam?.kkm ?? 75;
                const hasScore = typeof a.finalScore === 'number';
                const tuntas = hasScore && (a.finalScore as number) >= kkm;
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">{a.namaSiswa}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {classMap.get(a.kelasId) || a.kelasId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {ATTEMPT_STATUS_LABELS[a.status]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {typeof a.autoScore === 'number' ? a.autoScore : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {typeof a.essayScore === 'number' ? a.essayScore : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {hasScore ? (a.finalScore as number).toFixed(1) : '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-semibold ${
                        !hasScore
                          ? 'text-slate-400'
                          : tuntas
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {!hasScore ? '—' : tuntas ? 'Tuntas' : 'Remedial'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Analisis Butir Soal */}
      {itemAnalysis.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-semibold text-slate-900">Analisis Butir Soal</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {itemAnalysis.map((it) => (
              <div key={it.no} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500">
                    Soal #{it.no} · {QUESTION_TYPE_LABELS[it.tipe]} · Bobot {it.bobot}
                  </p>
                  <p className="text-sm text-slate-800 truncate">{it.teks}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 w-48">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        it.persenTuntas >= 70
                          ? 'bg-emerald-600'
                          : it.persenTuntas >= 40
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                      }`}
                      style={{ width: `${it.persenTuntas}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs tabular-nums font-semibold text-slate-800 w-10 text-right">
                    {it.persenTuntas}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
