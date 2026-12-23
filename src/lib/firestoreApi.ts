import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ClassRoom,
  Exam,
  ExamAttempt,
  ExamItem,
  ExamSecret,
  Question,
  QuestionKey,
  RosterEntry,
  SchoolConfig,
  Subject,
  UserProfile,
} from '../types/cbt';
import { OperationType, auth, db, handleFirestoreError, storage } from './firebase';
import { generateExamToken, gradeObjectiveQuestion, makeId, sha256Hex } from './grading';

// ---------------- Storage Helper ----------------
export async function uploadQuestionImage(questionId: string, file: File): Promise<string> {
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 2 MB.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const storageRef = ref(storage, `questions/${questionId}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// ---------------- School Config ----------------
export async function saveSchoolConfig(config: Omit<SchoolConfig, 'updatedAt'>): Promise<void> {
  const path = 'schools/config';
  try {
    await setDoc(doc(db, 'schools', 'config'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------- Classes ----------------
export async function fetchClasses(): Promise<ClassRoom[]> {
  try {
    const snap = await getDocs(query(collection(db, 'classes'), limit(100)));
    return snap.docs
      .map((d) => d.data() as ClassRoom)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classes');
  }
}

export async function saveClass(cls: {
  id?: string;
  nama: string;
  tingkat: string;
  waliKelas?: string;
  tahunAjaran: string;
}): Promise<string> {
  const id = cls.id || makeId('kls');
  const path = `classes/${id}`;
  try {
    const refDoc = doc(db, 'classes', id);
    if (cls.id) {
      await updateDoc(refDoc, {
        nama: cls.nama.trim(),
        tingkat: cls.tingkat.trim(),
        waliKelas: (cls.waliKelas || '').trim(),
        tahunAjaran: cls.tahunAjaran.trim(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        id,
        nama: cls.nama.trim(),
        tingkat: cls.tingkat.trim(),
        waliKelas: (cls.waliKelas || '').trim(),
        tahunAjaran: cls.tahunAjaran.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteClass(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${id}`);
  }
}

// ---------------- Subjects ----------------
export async function fetchSubjects(): Promise<Subject[]> {
  try {
    const snap = await getDocs(query(collection(db, 'subjects'), limit(100)));
    return snap.docs
      .map((d) => d.data() as Subject)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }
}

export async function saveSubject(subj: { id?: string; nama: string; kode: string }): Promise<string> {
  const id = subj.id || makeId('mpl');
  const path = `subjects/${id}`;
  try {
    const refDoc = doc(db, 'subjects', id);
    if (subj.id) {
      await updateDoc(refDoc, {
        nama: subj.nama.trim(),
        kode: subj.kode.trim().toUpperCase(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        id,
        nama: subj.nama.trim(),
        kode: subj.kode.trim().toUpperCase(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubject(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `subjects/${id}`);
  }
}

// ---------------- Users & Roster (Staff) ----------------
export async function fetchUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUser(
  uid: string,
  patch: Partial<Pick<UserProfile, 'nama' | 'role' | 'nomorInduk' | 'kelasId' | 'aktif' | 'deviceLock'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchRoster(): Promise<RosterEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'roster'), limit(300)));
    return snap.docs
      .map((d) => d.data() as RosterEntry)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roster');
  }
}

export async function saveRosterEntry(entry: Omit<RosterEntry, 'id' | 'updatedAt'> & { id?: string }): Promise<string> {
  const safeId = entry.id || makeId('rst');
  try {
    await setDoc(doc(db, 'roster', safeId), {
      id: safeId,
      nama: entry.nama.trim().slice(0, 120),
      email: entry.email.trim().toLowerCase().slice(0, 160),
      role: entry.role,
      nomorInduk: (entry.nomorInduk || '').trim().slice(0, 40),
      kelasId: (entry.kelasId || '').trim().slice(0, 128),
      updatedAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `roster/${safeId}`);
  }
}

export async function deleteRosterEntry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'roster', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `roster/${id}`);
  }
}

// ---------------- Questions & Secret Keys ----------------
export async function fetchQuestions(): Promise<Question[]> {
  try {
    const snap = await getDocs(query(collection(db, 'questions'), limit(200)));
    return snap.docs.map((d) => d.data() as Question);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'questions');
  }
}

export async function fetchQuestionKeys(): Promise<Record<string, QuestionKey>> {
  try {
    const snap = await getDocs(query(collection(db, 'questionKeys'), limit(200)));
    const map: Record<string, QuestionKey> = {};
    snap.docs.forEach((d) => {
      map[d.id] = d.data() as QuestionKey;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'questionKeys');
  }
}

export async function saveQuestionAndKey(
  questionInput: Omit<Question, 'id' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
  keyInput: Omit<QuestionKey, 'questionId' | 'authorId' | 'updatedAt'>
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum login.');
  const id = questionInput.id || makeId('qst');
  const qRef = doc(db, 'questions', id);
  const kRef = doc(db, 'questionKeys', id);

  try {
    const batch = writeBatch(db);
    const cleanQuestion: Record<string, unknown> = {
      id,
      subjectId: questionInput.subjectId,
      kelasTingkat: questionInput.kelasTingkat,
      kesulitan: questionInput.kesulitan,
      tipe: questionInput.tipe,
      teks: questionInput.teks.trim().slice(0, 4000),
      bobotNilai: Number(questionInput.bobotNilai) || 1,
      authorId: uid,
      updatedAt: serverTimestamp(),
    };
    if (questionInput.gambarUrl) cleanQuestion.gambarUrl = questionInput.gambarUrl.trim();
    if (questionInput.opsi && questionInput.opsi.length > 0) cleanQuestion.opsi = questionInput.opsi;
    if (questionInput.pernyataan && questionInput.pernyataan.length > 0) {
      cleanQuestion.pernyataan = questionInput.pernyataan;
    }
    if (questionInput.bsMode) cleanQuestion.bsMode = questionInput.bsMode;
    if (questionInput.pgkMode) cleanQuestion.pgkMode = questionInput.pgkMode;
    if (questionInput.bsPenilaian) cleanQuestion.bsPenilaian = questionInput.bsPenilaian;
    if (typeof questionInput.isianCaseSensitive === 'boolean') {
      cleanQuestion.isianCaseSensitive = questionInput.isianCaseSensitive;
    }
    if (typeof questionInput.isianAbaikanTandaBaca === 'boolean') {
      cleanQuestion.isianAbaikanTandaBaca = questionInput.isianAbaikanTandaBaca;
    }

    if (questionInput.id) {
      const existingSnap = await getDoc(qRef);
      cleanQuestion.createdAt = existingSnap.exists()
        ? existingSnap.data().createdAt
        : serverTimestamp();
      cleanQuestion.authorId = existingSnap.exists() ? existingSnap.data().authorId : uid;
    } else {
      cleanQuestion.createdAt = serverTimestamp();
    }

    const cleanKey: Record<string, unknown> = {
      questionId: id,
      tipe: keyInput.tipe,
      authorId: uid,
      updatedAt: serverTimestamp(),
    };
    if (keyInput.kunciPg !== undefined) cleanKey.kunciPg = keyInput.kunciPg;
    if (keyInput.kunciPgk !== undefined) cleanKey.kunciPgk = keyInput.kunciPgk;
    if (typeof keyInput.kunciBsTunggal === 'boolean') cleanKey.kunciBsTunggal = keyInput.kunciBsTunggal;
    if (keyInput.kunciBsTabel !== undefined) cleanKey.kunciBsTabel = keyInput.kunciBsTabel;
    if (keyInput.kunciIsian !== undefined) cleanKey.kunciIsian = keyInput.kunciIsian;
    if (keyInput.rubrikEssay !== undefined) cleanKey.rubrikEssay = keyInput.rubrikEssay;
    if (keyInput.pembahasan !== undefined) cleanKey.pembahasan = keyInput.pembahasan;

    batch.set(qRef, cleanQuestion);
    batch.set(kRef, cleanKey);
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `questions/${id}`);
  }
}

export async function deleteQuestionAndKey(questionId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'questions', questionId));
    batch.delete(doc(db, 'questionKeys', questionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `questions/${questionId}`);
  }
}

// ---------------- Exams & Safe Items Snapshot ----------------
export async function fetchExamsForStaff(): Promise<Exam[]> {
  try {
    const snap = await getDocs(query(collection(db, 'exams'), limit(100)));
    return snap.docs.map((d) => d.data() as Exam);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams');
  }
}

export async function fetchExamsForStudent(): Promise<Exam[]> {
  try {
    const q = query(
      collection(db, 'exams'),
      where('status', 'in', ['aktif', 'selesai']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Exam);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams');
  }
}

export async function fetchExamSecrets(): Promise<Record<string, ExamSecret>> {
  try {
    const snap = await getDocs(query(collection(db, 'examSecrets'), limit(100)));
    const map: Record<string, ExamSecret> = {};
    snap.docs.forEach((d) => {
      map[d.id] = d.data() as ExamSecret;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'examSecrets');
  }
}

export async function fetchExamItems(examId: string): Promise<ExamItem[]> {
  const path = `exams/${examId}/items`;
  try {
    const snap = await getDocs(query(collection(db, 'exams', examId, 'items'), limit(100)));
    return snap.docs
      .map((d) => d.data() as ExamItem)
      .sort((a, b) => a.urutan - b.urutan);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveExam(
  input: Omit<Exam, 'id' | 'tokenHash' | 'authorId' | 'createdAt' | 'updatedAt'> & { id?: string },
  plainToken: string,
  allQuestions: Question[]
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum login.');
  const id = input.id || makeId('exm');
  const token = (plainToken.trim() || generateExamToken(6)).toUpperCase();
  const tokenHash = await sha256Hex(token);

  try {
    const eRef = doc(db, 'exams', id);
    const sRef = doc(db, 'examSecrets', id);

    let createdAtField: unknown = serverTimestamp();
    let authorIdField = uid;
    if (input.id) {
      const existing = await getDoc(eRef);
      if (existing.exists()) {
        createdAtField = existing.data().createdAt;
        authorIdField = existing.data().authorId;
      }
    }

    const batch = writeBatch(db);
    batch.set(eRef, {
      id,
      judul: input.judul.trim().slice(0, 160),
      deskripsi: (input.deskripsi || '').trim().slice(0, 500),
      subjectId: input.subjectId,
      kelasIds: input.kelasIds,
      questionIds: input.questionIds,
      durasiMenit: Number(input.durasiMenit) || 60,
      mulaiAt: input.mulaiAt,
      selesaiAt: input.selesaiAt,
      kkm: Number(input.kkm) || 70,
      tokenHash,
      acakSoal: !!input.acakSoal,
      acakOpsi: !!input.acakOpsi,
      tampilkanNilai: !!input.tampilkanNilai,
      tampilkanPembahasan: !!input.tampilkanPembahasan,
      wajibFullscreen: !!input.wajibFullscreen,
      maksPelanggaran: Number(input.maksPelanggaran) || 3,
      aksiPelanggaran: input.aksiPelanggaran || 'peringatan',
      status: input.status,
      authorId: authorIdField,
      createdAt: createdAtField,
      updatedAt: serverTimestamp(),
    });

    batch.set(sRef, {
      examId: id,
      token,
      authorId: uid,
      updatedAt: serverTimestamp(),
    });

    // Sync student-safe snapshot items (strictly without answer keys)
    const existingItemsSnap = await getDocs(collection(db, 'exams', id, 'items'));
    const keepIds = new Set(input.questionIds);
    existingItemsSnap.docs.forEach((d) => {
      if (!keepIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    const qMap = new Map(allQuestions.map((q) => [q.id, q]));
    input.questionIds.forEach((qid, index) => {
      const q = qMap.get(qid);
      if (!q) return;
      const itemData: Record<string, unknown> = {
        id: q.id,
        subjectId: q.subjectId,
        tipe: q.tipe,
        teks: q.teks,
        bobotNilai: q.bobotNilai,
        urutan: index,
      };
      if (q.gambarUrl) itemData.gambarUrl = q.gambarUrl;
      if (q.opsi && q.opsi.length > 0) itemData.opsi = q.opsi;
      if (q.pernyataan && q.pernyataan.length > 0) itemData.pernyataan = q.pernyataan;
      if (q.bsMode) itemData.bsMode = q.bsMode;
      batch.set(doc(db, 'exams', id, 'items', q.id), itemData);
    });

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exams/${id}`);
  }
}

export async function updateExamStatus(examId: string, status: Exam['status'], allQuestions?: Question[]): Promise<void> {
  try {
    await updateDoc(doc(db, 'exams', examId), {
      status,
      updatedAt: serverTimestamp(),
    });
    void allQuestions;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exams/${examId}`);
  }
}

export async function deleteExam(examId: string): Promise<void> {
  try {
    const itemsSnap = await getDocs(collection(db, 'exams', examId, 'items'));
    const batch = writeBatch(db);
    itemsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'exams', examId));
    batch.delete(doc(db, 'examSecrets', examId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `exams/${examId}`);
  }
}

// ---------------- Attempts & Grading ----------------
export async function fetchStudentAttempts(uid: string): Promise<ExamAttempt[]> {
  try {
    const q = query(collection(db, 'examAttempts'), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamAttempt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'examAttempts');
  }
}

export async function fetchAllAttemptsForExam(examId: string): Promise<ExamAttempt[]> {
  try {
    const q = query(collection(db, 'examAttempts'), where('examId', '==', examId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamAttempt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'examAttempts');
  }
}

export async function fetchRecentAttemptsForStaff(): Promise<ExamAttempt[]> {
  try {
    const snap = await getDocs(query(collection(db, 'examAttempts'), limit(200)));
    return snap.docs.map((d) => d.data() as ExamAttempt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'examAttempts');
  }
}

export async function autoGradeAttempt(
  attempt: ExamAttempt,
  questions: Question[],
  keys: Record<string, QuestionKey>
): Promise<{ autoScore: number; essayScore: number; finalScore: number; status: ExamAttempt['status'] }> {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  let autoScore = 0;
  let essayCount = 0;
  let gradedEssayCount = 0;
  let essayScore = 0;
  let maxScore = 0;

  const manualScores = attempt.manualScores || {};
  for (const qid of attempt.questionOrder) {
    const q = qMap.get(qid);
    if (!q) continue;
    maxScore += q.bobotNilai || 0;
    if (q.tipe === 'ESSAY') {
      essayCount += 1;
      if (manualScores[qid] !== undefined) {
        gradedEssayCount += 1;
        essayScore += Number(manualScores[qid].skor) || 0;
      }
    } else {
      const res = gradeObjectiveQuestion(q, keys[qid], attempt.answers[qid]);
      autoScore += res.score;
    }
  }

  autoScore = Math.round(autoScore * 100) / 100;
  essayScore = Math.round(essayScore * 100) / 100;
  const effectiveMax = maxScore > 0 ? maxScore : attempt.maxScore;
  const finalScore =
    effectiveMax > 0
      ? Math.round(((autoScore + essayScore) / effectiveMax) * 100 * 10) / 10
      : 0;
  const allEssayDone = essayCount === 0 || gradedEssayCount >= essayCount;
  const nextStatus: ExamAttempt['status'] = allEssayDone ? 'graded' : 'grading';

  try {
    await updateDoc(doc(db, 'examAttempts', attempt.id), {
      autoScore,
      essayScore,
      finalScore,
      status: nextStatus,
      gradedBy: auth.currentUser?.uid || '',
      gradedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { autoScore, essayScore, finalScore, status: nextStatus };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `examAttempts/${attempt.id}`);
  }
}

export async function saveManualScoresAndGrade(
  attempt: ExamAttempt,
  questions: Question[],
  keys: Record<string, QuestionKey>,
  manualScores: Record<string, { skor: number; catatan: string }>
): Promise<void> {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  let autoScore = 0;
  let essayScore = 0;
  let maxScore = 0;
  let essayCount = 0;
  let gradedEssayCount = 0;

  for (const qid of attempt.questionOrder) {
    const q = qMap.get(qid);
    if (!q) continue;
    maxScore += q.bobotNilai || 0;
    if (q.tipe === 'ESSAY') {
      essayCount += 1;
      if (manualScores[qid] !== undefined) {
        gradedEssayCount += 1;
        essayScore += Math.max(0, Math.min(q.bobotNilai, Number(manualScores[qid].skor) || 0));
      }
    } else {
      if (manualScores[qid] !== undefined) {
        autoScore += Math.max(0, Math.min(q.bobotNilai, Number(manualScores[qid].skor) || 0));
      } else {
        autoScore += gradeObjectiveQuestion(q, keys[qid], attempt.answers[qid]).score;
      }
    }
  }

  autoScore = Math.round(autoScore * 100) / 100;
  essayScore = Math.round(essayScore * 100) / 100;
  const effectiveMax = maxScore > 0 ? maxScore : attempt.maxScore;
  const finalScore =
    effectiveMax > 0
      ? Math.round(((autoScore + essayScore) / effectiveMax) * 100 * 10) / 10
      : 0;
  const nextStatus: ExamAttempt['status'] =
    essayCount === 0 || gradedEssayCount >= essayCount ? 'graded' : 'grading';

  try {
    await updateDoc(doc(db, 'examAttempts', attempt.id), {
      autoScore,
      manualScores,
      essayScore,
      finalScore,
      status: nextStatus,
      gradedBy: auth.currentUser?.uid || '',
      gradedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `examAttempts/${attempt.id}`);
  }
}

export async function resetStudentAttempt(attemptId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'examAttempts', attemptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `examAttempts/${attemptId}`);
  }
}

// ---------------- Explicit Demo Seeder (Staff action only, <= 10 docs) ----------------
export async function seedInitialSchoolData(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Harus login sebagai Admin/Guru.');

  await saveSchoolConfig({
    namaSekolah: 'SD Negeri Nusantara 01',
    npsn: '20109988',
    jenjang: 'SD',
    tahunAjaran: '2026/2027',
    semester: 'Ganjil',
    alamat: 'Jl. Pendidikan No. 12, Jakarta',
  });

  const klsId = 'kls-6a';
  const mplId = 'mpl-ipa';
  await setDoc(doc(db, 'classes', klsId), {
    id: klsId,
    nama: 'Kelas VI-A',
    tingkat: '6',
    waliKelas: 'Pipin Supriyadi, S.Pd.',
    tahunAjaran: '2026/2027',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'subjects', mplId), {
    id: mplId,
    nama: 'Ilmu Pengetahuan Alam',
    kode: 'IPA',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 5 contoh soal mencakup PG, PGK, BS, ISIAN, ESSAY
  const q1Id = await saveQuestionAndKey(
    {
      id: 'q-sample-pg',
      subjectId: mplId,
      kelasTingkat: '6',
      kesulitan: 'mudah',
      tipe: 'PG',
      teks: 'Bagian tumbuhan yang berfungsi menyerap air dan zat hara dari dalam tanah adalah ...',
      opsi: [
        { id: 'a', teks: 'Daun' },
        { id: 'b', teks: 'Akar' },
        { id: 'c', teks: 'Batang' },
        { id: 'd', teks: 'Bunga' },
      ],
      bobotNilai: 15,
    },
    {
      tipe: 'PG',
      kunciPg: 'b',
      pembahasan: 'Akar memiliki rambut akar yang memperluas bidang penyerapan air dan mineral dari tanah.',
    }
  );

  const q2Id = await saveQuestionAndKey(
    {
      id: 'q-sample-pgk',
      subjectId: mplId,
      kelasTingkat: '6',
      kesulitan: 'sedang',
      tipe: 'PGK',
      teks: 'Pilihlah semua sumber energi terbarukan di bawah ini!',
      opsi: [
        { id: 'a', teks: 'Sinar matahari' },
        { id: 'b', teks: 'Batu bara' },
        { id: 'c', teks: 'Angin' },
        { id: 'd', teks: 'Minyak bumi' },
        { id: 'e', teks: 'Aliran air sungai' },
      ],
      pgkMode: 'parsial',
      bobotNilai: 20,
    },
    {
      tipe: 'PGK',
      kunciPgk: ['a', 'c', 'e'],
      pembahasan: 'Matahari, angin, dan air terus diperbarui oleh alam, sedangkan batu bara dan minyak bumi terbatas.',
    }
  );

  const q3Id = await saveQuestionAndKey(
    {
      id: 'q-sample-bs',
      subjectId: mplId,
      kelasTingkat: '6',
      kesulitan: 'sedang',
      tipe: 'BS',
      bsMode: 'tabel',
      bsPenilaian: 'per_pernyataan',
      teks: 'Tentukan Benar atau Salah untuk setiap pernyataan tentang perubahan wujud benda berikut:',
      pernyataan: [
        { id: 'p1', teks: 'Es batu yang dibiarkan di ruang terbuka mengalami proses mencair.' },
        { id: 'p2', teks: 'Air mendidih berubah menjadi uap disebut peristiwa menyublim.' },
        { id: 'p3', teks: 'Embun di pagi hari pada daun adalah contoh peristiwa mengembun.' },
      ],
      bobotNilai: 20,
    },
    {
      tipe: 'BS',
      kunciBsTabel: { p1: true, p2: false, p3: true },
      pembahasan: 'Air menjadi uap disebut menguap, bukan menyublim.',
    }
  );

  const q4Id = await saveQuestionAndKey(
    {
      id: 'q-sample-isian',
      subjectId: mplId,
      kelasTingkat: '6',
      kesulitan: 'mudah',
      tipe: 'ISIAN',
      teks: 'Gas yang diperlukan tumbuhan hijau untuk melakukan proses fotosintesis adalah ...',
      isianCaseSensitive: false,
      isianAbaikanTandaBaca: true,
      bobotNilai: 15,
    },
    {
      tipe: 'ISIAN',
      kunciIsian: ['karbon dioksida', 'karbondioksida', 'co2'],
      pembahasan: 'Tumbuhan menyerap karbon dioksida (CO2) dan air dengan bantuan cahaya matahari.',
    }
  );

  const q5Id = await saveQuestionAndKey(
    {
      id: 'q-sample-essay',
      subjectId: mplId,
      kelasTingkat: '6',
      kesulitan: 'sulit',
      tipe: 'ESSAY',
      teks: 'Jelaskan 2 cara sederhana yang dapat kamu lakukan di sekolah untuk menghemat energi listrik!',
      bobotNilai: 30,
    },
    {
      tipe: 'ESSAY',
      rubrikEssay:
        'Skor 30: Menyebutkan 2 cara konkret beserta alasan singkat (mis. mematikan lampu saat siang, mematikan kipas/proyektor saat pulang, mencabut kabel tidak terpakai). Skor 15: Hanya 1 cara tepat. Skor 0: Kosong atau tidak relevan.',
      pembahasan: 'Contoh jawaban: mematikan lampu saat ruangan cukup cahaya matahari dan mematikan perangkat elektronik seusai digunakan.',
    }
  );

  const allSample = await fetchQuestions();
  await saveExam(
    {
      id: 'exm-sample-ipa',
      judul: 'Sumatif Tengah Semester — IPA Kelas VI',
      deskripsi: 'Paket contoh mencakup PG, PG Kompleks, Benar/Salah, Isian Singkat, dan Essay.',
      subjectId: mplId,
      kelasIds: [klsId],
      questionIds: [q1Id, q2Id, q3Id, q4Id, q5Id],
      durasiMenit: 45,
      mulaiAt: new Date(Date.now() - 3600_000).toISOString().slice(0, 16),
      selesaiAt: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16),
      kkm: 75,
      acakSoal: false,
      acakOpsi: true,
      tampilkanNilai: true,
      tampilkanPembahasan: false,
      wajibFullscreen: false,
      maksPelanggaran: 3,
      aksiPelanggaran: 'peringatan',
      status: 'aktif',
    },
    'IPA123',
    allSample
  );
}
