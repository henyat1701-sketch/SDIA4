import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'guru' | 'siswa';
export type QuestionType = 'PG' | 'PGK' | 'BS' | 'ISIAN' | 'ESSAY';
export type DifficultyLevel = 'mudah' | 'sedang' | 'sulit';
export type PgkMode = 'all_or_nothing' | 'parsial';
export type BsMode = 'tunggal' | 'tabel';
export type BsScoringMode = 'semua_benar' | 'per_pernyataan';
export type ExamStatus = 'draft' | 'aktif' | 'selesai';
export type AttemptStatus = 'in_progress' | 'submitted' | 'grading' | 'graded';
export type ViolationAction = 'peringatan' | 'auto_submit';

export interface SchoolConfig {
  namaSekolah: string;
  npsn?: string;
  jenjang: 'SD' | 'SMP' | 'SMA' | 'SMK';
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  alamat?: string;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  nama: string;
  email: string;
  role: UserRole;
  nomorInduk?: string;
  kelasId?: string;
  aktif: boolean;
  deviceLock?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RosterEntry {
  id: string;
  nama: string;
  email: string;
  role: UserRole;
  nomorInduk?: string;
  kelasId?: string;
  updatedAt?: Timestamp;
}

export interface ClassRoom {
  id: string;
  nama: string;
  tingkat: string;
  waliKelas?: string;
  tahunAjaran: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Subject {
  id: string;
  nama: string;
  kode: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuestionOption {
  id: string;
  teks: string;
  gambarUrl?: string;
}

export interface BsStatement {
  id: string;
  teks: string;
}

export interface Question {
  id: string;
  subjectId: string;
  kelasTingkat: string;
  kesulitan: DifficultyLevel;
  tipe: QuestionType;
  teks: string;
  gambarUrl?: string;
  opsi?: QuestionOption[];
  pernyataan?: BsStatement[];
  bsMode?: BsMode;
  pgkMode?: PgkMode;
  bsPenilaian?: BsScoringMode;
  isianCaseSensitive?: boolean;
  isianAbaikanTandaBaca?: boolean;
  bobotNilai: number;
  authorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuestionKey {
  questionId: string;
  tipe: QuestionType;
  kunciPg?: string;
  kunciPgk?: string[];
  kunciBsTunggal?: boolean;
  kunciBsTabel?: Record<string, boolean>;
  kunciIsian?: string[];
  rubrikEssay?: string;
  pembahasan?: string;
  authorId: string;
  updatedAt?: Timestamp;
}

export interface ExamItem {
  id: string;
  subjectId: string;
  tipe: QuestionType;
  teks: string;
  gambarUrl?: string;
  opsi?: QuestionOption[];
  pernyataan?: BsStatement[];
  bsMode?: BsMode;
  bobotNilai: number;
  urutan: number;
}

export interface Exam {
  id: string;
  judul: string;
  deskripsi?: string;
  subjectId: string;
  kelasIds: string[];
  questionIds: string[];
  durasiMenit: number;
  mulaiAt: string;
  selesaiAt: string;
  kkm: number;
  tokenHash: string;
  acakSoal?: boolean;
  acakOpsi?: boolean;
  tampilkanNilai?: boolean;
  tampilkanPembahasan?: boolean;
  wajibFullscreen?: boolean;
  maksPelanggaran?: number;
  aksiPelanggaran?: ViolationAction;
  status: ExamStatus;
  authorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExamSecret {
  examId: string;
  token: string;
  authorId: string;
  updatedAt?: Timestamp;
}

export type AnswerValue =
  | string
  | string[]
  | boolean
  | Record<string, boolean>;

export interface ViolationLog {
  tipe: string;
  waktu: string;
}

export interface ManualScoreEntry {
  skor: number;
  catatan: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  uid: string;
  namaSiswa: string;
  nomorInduk?: string;
  kelasId: string;
  subjectId: string;
  status: AttemptStatus;
  startedAt?: Timestamp;
  expiresAtMs: number;
  submittedAt?: Timestamp;
  questionOrder: string[];
  optionOrderMap?: Record<string, string[]>;
  answers: Record<string, AnswerValue>;
  doubtful: string[];
  violations: number;
  violationLogs?: ViolationLog[];
  autoScore?: number;
  manualScores?: Record<string, ManualScoreEntry>;
  essayScore?: number;
  finalScore?: number;
  maxScore: number;
  hasEssay: boolean;
  gradedBy?: string;
  gradedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  PG: 'Pilihan Ganda',
  PGK: 'PG Kompleks',
  BS: 'Benar / Salah',
  ISIAN: 'Isian Singkat',
  ESSAY: 'Essay (Uraian)',
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  mudah: 'Mudah',
  sedang: 'Sedang',
  sulit: 'Sulit',
};

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  draft: 'Draf',
  aktif: 'Aktif',
  selesai: 'Selesai',
};

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  in_progress: 'Sedang Mengerjakan',
  submitted: 'Terkumpul',
  grading: 'Menunggu Koreksi',
  graded: 'Selesai Dinilai',
};
