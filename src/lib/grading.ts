import { AnswerValue, Question, QuestionKey } from '../types/cbt';

export async function sha256Hex(input: string): Promise<string> {
  const normalized = input.trim().toUpperCase();
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`;
}

export function generateExamToken(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  for (let i = 0; i < length; i++) {
    result += chars[values[i] % chars.length];
  }
  return result;
}

export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeShortAnswer(
  raw: string,
  caseSensitive = false,
  ignorePunctuation = true
): string {
  let out = raw.trim().replace(/\s+/g, ' ');
  if (ignorePunctuation) {
    out = out.replace(/[.,!?;:"']+$/g, '').trim();
  }
  if (!caseSensitive) {
    out = out.toLowerCase();
  }
  return out;
}

export interface AutoGradeResult {
  score: number;
  maxScore: number;
  isCorrect: boolean;
  needsManualReview: boolean;
}

export function gradeObjectiveQuestion(
  question: Question,
  key: QuestionKey | undefined,
  answer: AnswerValue | undefined
): AutoGradeResult {
  const maxScore = question.bobotNilai || 0;
  if (question.tipe === 'ESSAY') {
    return { score: 0, maxScore, isCorrect: false, needsManualReview: true };
  }
  if (!key || answer === undefined || answer === null || answer === '') {
    return { score: 0, maxScore, isCorrect: false, needsManualReview: false };
  }

  switch (question.tipe) {
    case 'PG': {
      const selected = typeof answer === 'string' ? answer : '';
      const ok = !!key.kunciPg && selected === key.kunciPg;
      return { score: ok ? maxScore : 0, maxScore, isCorrect: ok, needsManualReview: false };
    }

    case 'PGK': {
      const selectedArr = Array.isArray(answer) ? Array.from(new Set(answer)) : [];
      const correctArr = Array.from(new Set(key.kunciPgk || []));
      if (correctArr.length === 0) {
        return { score: 0, maxScore, isCorrect: false, needsManualReview: false };
      }
      const correctSet = new Set(correctArr);
      const truePos = selectedArr.filter((id) => correctSet.has(id)).length;
      const falsePos = selectedArr.filter((id) => !correctSet.has(id)).length;
      const allExact = truePos === correctArr.length && falsePos === 0;

      if ((question.pgkMode || 'all_or_nothing') === 'all_or_nothing') {
        return {
          score: allExact ? maxScore : 0,
          maxScore,
          isCorrect: allExact,
          needsManualReview: false,
        };
      }

      // Mode skor parsial: proporsional benar dikurangi penalti salah, minimum 0
      const rawRatio = (truePos - falsePos) / correctArr.length;
      const clampedRatio = Math.max(0, Math.min(1, rawRatio));
      const score = Math.round(clampedRatio * maxScore * 100) / 100;
      return { score, maxScore, isCorrect: allExact, needsManualReview: false };
    }

    case 'BS': {
      if ((question.bsMode || 'tunggal') === 'tunggal') {
        const val = typeof answer === 'boolean' ? answer : undefined;
        const ok = typeof key.kunciBsTunggal === 'boolean' && val === key.kunciBsTunggal;
        return { score: ok ? maxScore : 0, maxScore, isCorrect: ok, needsManualReview: false };
      }
      const ansMap = typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
      const keyMap = key.kunciBsTabel || {};
      const statements = question.pernyataan || [];
      if (statements.length === 0) {
        return { score: 0, maxScore, isCorrect: false, needsManualReview: false };
      }
      let matched = 0;
      for (const st of statements) {
        if (typeof keyMap[st.id] === 'boolean' && ansMap[st.id] === keyMap[st.id]) {
          matched += 1;
        }
      }
      const allCorrect = matched === statements.length;
      if ((question.bsPenilaian || 'per_pernyataan') === 'semua_benar') {
        return {
          score: allCorrect ? maxScore : 0,
          maxScore,
          isCorrect: allCorrect,
          needsManualReview: false,
        };
      }
      const score = Math.round((matched / statements.length) * maxScore * 100) / 100;
      return { score, maxScore, isCorrect: allCorrect, needsManualReview: false };
    }

    case 'ISIAN': {
      const studentText = typeof answer === 'string' ? answer : '';
      const normStudent = normalizeShortAnswer(
        studentText,
        !!question.isianCaseSensitive,
        question.isianAbaikanTandaBaca !== false
      );
      if (!normStudent) {
        return { score: 0, maxScore, isCorrect: false, needsManualReview: false };
      }
      const accepted = (key.kunciIsian || []).map((k) =>
        normalizeShortAnswer(k, !!question.isianCaseSensitive, question.isianAbaikanTandaBaca !== false)
      );
      const ok = accepted.includes(normStudent);
      return { score: ok ? maxScore : 0, maxScore, isCorrect: ok, needsManualReview: false };
    }

    default:
      return { score: 0, maxScore, isCorrect: false, needsManualReview: false };
  }
}

export function isQuestionAnswered(answer: AnswerValue | undefined): boolean {
  if (answer === undefined || answer === null) return false;
  if (typeof answer === 'string') return answer.trim().length > 0;
  if (typeof answer === 'boolean') return true;
  if (Array.isArray(answer)) return answer.length > 0;
  if (typeof answer === 'object') return Object.keys(answer).length > 0;
  return false;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function formatRemainingTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}
