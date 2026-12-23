# Spesifikasi Keamanan Firestore — UjianKu Sekolah (CBT)

## 1. Data Invariants
1. **Isolasi Kunci Jawaban:** Dokumen di `/questionKeys/{questionId}` dan `/examSecrets/{examId}` tidak pernah dapat dibaca atau ditulis oleh pengguna dengan peran `siswa`.
2. **Integritas Peran (Anti Privilege Escalation):** Pengguna baru yang membuat dokumen `/users/{uid}` hanya boleh menetapkan `role: 'siswa'` (kecuali email terverifikasi yang telah ditetapkan sebagai admin awal). Siswa tidak boleh mengubah `role` atau `aktif`.
3. **Keterikatan Ujian Aktif:** Dokumen `/examAttempts/{attemptId}` wajib memiliki `id == examId + '_' + uid`, `uid == request.auth.uid`, serta mereferensikan `/exams/{examId}` yang benar-benar ada dan berstatus `'aktif'`.
4. **Penguncian Status Terminal:** Setelah siswa mengumpulkan ujian (`status == 'submitted'`, `'grading'`, atau `'graded'`), siswa tidak dapat mengubah jawaban, menambah pelanggaran, atau membuka kembali ujian. Hanya `guru`/`admin` yang dapat memperbarui nilai dan status koreksi.
5. **Integritas Skor:** Siswa tidak dapat mengisi atau memodifikasi `autoScore`, `manualScores`, `essayScore`, `finalScore`, `gradedBy`, atau `gradedAt`.
6. **Validasi Waktu & ID:** Semua ID dokumen wajib memenuhi `^[a-zA-Z0-9_\-]+$` (<= 200 karakter untuk `attemptId`, <= 128 untuk lainnya), dan timestamp `createdAt`/`updatedAt`/`startedAt` wajib cocok dengan `request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Role Escalation Create:** Siswa membuat `/users/{uid}` dengan `role: "admin"` -> **PERMISSION_DENIED**.
2. **Role Escalation Update:** Siswa mengubah `role: "guru"` di dokumen `/users/{uid}` miliknya -> **PERMISSION_DENIED**.
3. **Answer Key Read Leak:** Siswa melakukan `get` atau `list` pada `/questionKeys/{questionId}` -> **PERMISSION_DENIED**.
4. **Plaintext Token Read Leak:** Siswa membaca `/examSecrets/{examId}` -> **PERMISSION_DENIED**.
5. **Question Bank Read Leak:** Siswa melakukan `list` pada `/questions` -> **PERMISSION_DENIED**.
6. **Cross-User Attempt Read:** Siswa A membaca atau melakukan `list` `/examAttempts` milik Siswa B -> **PERMISSION_DENIED**.
7. **Score Tampering:** Siswa mengubah `finalScore: 100` atau `autoScore: 100` saat update jawaban di `/examAttempts/{attemptId}` -> **PERMISSION_DENIED**.
8. **Post-Submit Edit:** Siswa mengubah `answers` setelah `status == "submitted"` -> **PERMISSION_DENIED**.
9. **Shadow Field Injection:** Pengguna menyisipkan field tak dikenal `isVerified: true` pada `create` di `/users/{uid}` atau `/examAttempts/{attemptId}` -> **PERMISSION_DENIED**.
10. **ID Poisoning:** Penyerang membuat dokumen dengan ID 1.5KB atau karakter ilegal `../admin` -> **PERMISSION_DENIED**.
11. **Client Timestamp Forgery:** Siswa membuat `/examAttempts/{attemptId}` dengan `startedAt` mundur 2 jam -> **PERMISSION_DENIED**.
12. **Unverified Admin Spoofing:** Pengguna dengan `email: "pipinsupriyadi73@guru.sd.belajar.id"` namun `email_verified: false` mencoba menulis `/classes` -> **PERMISSION_DENIED**.
