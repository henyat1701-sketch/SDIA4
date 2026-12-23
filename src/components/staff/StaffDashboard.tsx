import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  Activity,
  FileCheck2,
  BarChart3,
  Database,
  LogOut,
  GraduationCap,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ClassRoom,
  Exam,
  ExamAttempt,
  ExamSecret,
  QUESTION_TYPE_LABELS,
  Question,
  QuestionKey,
  QuestionType,
  RosterEntry,
  Subject,
  UserProfile,
} from '../../types/cbt';
import {
  fetchClasses,
  fetchExamSecrets,
  fetchExamsForStaff,
  fetchQuestionKeys,
  fetchQuestions,
  fetchRecentAttemptsForStaff,
  fetchRoster,
  fetchSubjects,
  fetchUsers,
  seedInitialSchoolData,
} from '../../lib/firestoreApi';
import { BankSoalView } from './BankSoalView';
import { PaketUjianView } from './PaketUjianView';
import { MonitoringView } from './MonitoringView';
import { KoreksiView } from './KoreksiView';
import { RekapNilaiView } from './RekapNilaiView';
import { DataMasterView } from './DataMasterView';

type NavKey = 'ringkasan' | 'bank' | 'paket' | 'monitoring' | 'koreksi' | 'rekap' | 'master';

const NAV_ITEMS: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { key: 'bank', label: 'Bank Soal', icon: BookOpen },
  { key: 'paket', label: 'Paket Ujian', icon: ClipboardList },
  { key: 'monitoring', label: 'Monitoring Live', icon: Activity },
  { key: 'koreksi', label: 'Koreksi Essay', icon: FileCheck2 },
  { key: 'rekap', label: 'Rekap Nilai', icon: BarChart3 },
  { key: 'master', label: 'Data Master', icon: Database },
];

export const StaffDashboard: React.FC = () => {
  const { profile, school, logout, refreshSchool } = useAuth();
  const [nav, setNav] = useState<NavKey>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionKeys, setQuestionKeys] = useState<Record<string, QuestionKey>>({});
  const [exams, setExams] = useState<Exam[]>([]);
  const [examSecrets, setExamSecrets] = useState<Record<string, ExamSecret>>({});
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, sub, qs, qk, ex, exs, usr, att] = await Promise.all([
        fetchClasses(),
        fetchSubjects(),
        fetchQuestions(),
        fetchQuestionKeys(),
        fetchExamsForStaff(),
        fetchExamSecrets(),
        fetchUsers(),
        fetchRecentAttemptsForStaff(),
      ]);
      setClasses(cls);
      setSubjects(sub);
      setQuestions(qs);
      setQuestionKeys(qk);
      setExams(ex);
      setExamSecrets(exs);
      setUsers(usr);
      setAttempts(att);
      if (isAdmin) {
        const r = await fetchRoster();
        setRoster(r);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeed = async () => {
    if (!confirm('Isi data contoh awal (1 kelas, 1 mapel IPA, 5 soal lengkap semua tipe, dan 1 paket ujian aktif dengan token IPA123)?')) {
      return;
    }
    setSeeding(true);
    try {
      await seedInitialSchoolData();
      await refreshSchool();
      await loadAll();
    } finally {
      setSeeding(false);
    }
  };

  const pendingEssayCount = attempts.filter(
    (a) => a.status === 'submitted' || a.status === 'grading'
  ).length;
  const activeExamsCount = exams.filter((e) => e.status === 'aktif').length;

  const typeCounts: Record<QuestionType, number> = { PG: 0, PGK: 0, BS: 0, ISIAN: 0, ESSAY: 0 };
  questions.forEach((q) => {
    typeCounts[q.tipe] = (typeCounts[q.tipe] || 0) + 1;
  });

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5 shrink-0">
        <GraduationCap className="w-6 h-6 text-sky-700 shrink-0" />
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          UjianKu Sekolah
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = nav === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setNav(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-sky-50 text-sky-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{profile?.nama}</p>
          <p className="text-xs text-slate-500 capitalize">
            {profile?.role} · {school?.namaSekolah || 'Belum diatur'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 h-9 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">UjianKu Sekolah</span>
          <span className="text-xs text-slate-500 capitalize">{profile?.role}</span>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {loading ? (
            <div className="py-20 text-center text-sm text-slate-500">
              Memuat ruang kerja sekolah...
            </div>
          ) : nav === 'ringkasan' ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    Selamat datang, {profile?.nama?.split(' ')[0]}
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {school?.namaSekolah || 'Sekolah'} · Tahun Ajaran {school?.tahunAjaran || '2026/2027'}
                  </p>
                </div>
                {isAdmin && classes.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleSeed()}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    {seeding ? 'Mengisi...' : 'Muat Paket Contoh (5 Tipe Soal)'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Butir Soal', value: questions.length, target: 'bank' as NavKey },
                  { label: 'Paket Ujian Aktif', value: activeExamsCount, target: 'paket' as NavKey },
                  { label: 'Perlu Koreksi / Hitung', value: pendingEssayCount, target: 'koreksi' as NavKey },
                  { label: 'Pengguna Terdaftar', value: users.length, target: 'master' as NavKey },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setNav(stat.target)}
                    className="bg-white border border-slate-200 hover:border-sky-300 rounded-xl p-5 text-left transition-colors cursor-pointer"
                  >
                    <p className="text-xs text-slate-500">{stat.label}</p>
                    <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900">
                      {stat.value}
                    </p>
                  </button>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-sm font-semibold text-slate-900 mb-4">
                  Distribusi 5 Tipe Soal di Bank Soal
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                  {(['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'] as QuestionType[]).map((t) => (
                    <div key={t} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-600">{QUESTION_TYPE_LABELS[t]}</p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {typeCounts[t]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Langkah Cepat</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Buat soal PG, PG Kompleks, Benar/Salah, Isian Singkat, atau Essay, lalu terbitkan paket ujian dengan token masuk.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setNav('bank')}
                    className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Buka Bank Soal
                  </button>
                  <button
                    type="button"
                    onClick={() => setNav('paket')}
                    className="px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Kelola Paket Ujian
                  </button>
                </div>
              </div>
            </div>
          ) : nav === 'bank' ? (
            <BankSoalView
              questions={questions}
              questionKeys={questionKeys}
              subjects={subjects}
              onRefresh={loadAll}
            />
          ) : nav === 'paket' ? (
            <PaketUjianView
              exams={exams}
              examSecrets={examSecrets}
              subjects={subjects}
              classes={classes}
              questions={questions}
              onRefresh={loadAll}
            />
          ) : nav === 'monitoring' ? (
            <MonitoringView
              exams={exams}
              classes={classes}
              questions={questions}
              questionKeys={questionKeys}
              isAdmin={isAdmin}
            />
          ) : nav === 'koreksi' ? (
            <KoreksiView exams={exams} questions={questions} questionKeys={questionKeys} />
          ) : nav === 'rekap' ? (
            <RekapNilaiView
              exams={exams}
              classes={classes}
              questions={questions}
              questionKeys={questionKeys}
            />
          ) : (
            <DataMasterView
              isAdmin={isAdmin}
              school={school}
              classes={classes}
              subjects={subjects}
              users={users}
              roster={roster}
              onRefresh={loadAll}
              onRefreshSchool={refreshSchool}
            />
          )}
        </main>
      </div>
    </div>
  );
};
