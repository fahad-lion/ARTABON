import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { normalizeText } from './answerText';
import { pickRandomQuestions } from '../data/questionBank';
import {
  BLUEPRINT_LIMITS,
  type AnswerDoc,
  type AvatarColor,
  type GameDoc,
  type ParticipantDoc,
  type QuestionBankItem,
  type QuestionCategory,
  type QuestionDoc,
  type QuestionKeyDoc,
} from '../types/game';
import { auth, db, ensureParticipantAuth, handleFirestoreError, OperationType } from './firebase';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(alphabet: string, length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateRoomCode(): string {
  return randomChars(ROOM_ALPHABET, 6);
}

export function generateQuestionId(): string {
  return `q_${randomChars('abcdefghijklmnopqrstuvwxyz0123456789', 12)}`;
}

export function generateParticipantId(): string {
  return `p_${randomChars('abcdefghijklmnopqrstuvwxyz0123456789', 16)}`;
}

export function getStoredParticipantId(roomCode: string): string | null {
  try {
    return localStorage.getItem(`artabon_p_${roomCode}`);
  } catch {
    return null;
  }
}

export function storeParticipantId(roomCode: string, participantId: string) {
  try {
    localStorage.setItem(`artabon_p_${roomCode}`, participantId);
  } catch {
    // Ignore storage quota issues
  }
}

export function clearStoredParticipantId(roomCode: string) {
  try {
    localStorage.removeItem(`artabon_p_${roomCode}`);
  } catch {
    // Ignore
  }
}

export function getInviteUrl(roomCode: string): string {
  if (typeof window === 'undefined') return `?room=${roomCode}`;
  const url = new URL(import.meta.env.VITE_PUBLIC_APP_URL || window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', roomCode);
  return url.toString();
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function getHostGames(): Promise<GameDoc[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'games';
  try {
    const q = query(
      collection(db, path),
      where('hostUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GameDoc);
  } catch (error) {
    // If orderBy index isn't ready yet, retry without orderBy and sort client-side
    try {
      const fallbackQ = query(
        collection(db, path),
        where('hostUid', '==', uid),
        limit(20),
      );
      const snap = await getDocs(fallbackQ);
      const items = snap.docs.map((d) => d.data() as GameDoc);
      items.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      return items;
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export interface CreateGameOptions {
  title: string;
  categories: QuestionCategory[];
  questionCount: number;
  timerSeconds: number;
  allowLateJoin: boolean;
}

export async function createGameRoom(options: CreateGameOptions): Promise<string> {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('يجب تسجيل دخول المضيف أولاً.');

  const title = clampString(options.title, BLUEPRINT_LIMITS.TITLE_MAX);
  if (title.length < BLUEPRINT_LIMITS.TITLE_MIN) {
    throw new Error('الرجاء إدخال عنوان لا يقل عن حرفين.');
  }

  const hostName = clampString(
    user.displayName || user.email?.split('@')[0] || 'المضيف',
    BLUEPRINT_LIMITS.HOST_NAME_MAX,
  );

  const categories: QuestionCategory[] =
    options.categories.length > 0 ? options.categories.slice(0, 3) : ['religious', 'cultural', 'general'];

  const timerSeconds = (BLUEPRINT_LIMITS.TIMER_OPTIONS as readonly number[]).includes(options.timerSeconds)
    ? options.timerSeconds
    : 30;

  const pickedQuestions: QuestionBankItem[] = pickRandomQuestions(categories, options.questionCount);

  // Pick a guaranteed unused room code (up to 5 tries)
  let roomCode = generateRoomCode();
  for (let i = 0; i < 5; i++) {
    const existingSnap = await getDoc(doc(db, 'games', roomCode));
    if (!existingSnap.exists()) break;
    if (i === 4) throw new Error("تعذّر إنشاء رمز غرفة فريد. حاول مرة أخرى.");
    roomCode = generateRoomCode();
  }

  const gamePath = `games/${roomCode}`;
  try {
    // 1. Create parent game doc FIRST so subcollection security rules see hostUid
    await setDoc(doc(db, 'games', roomCode), {
      roomCode,
      title,
      hostUid: user.uid,
      hostName,
      status: 'waiting',
      categories,
      timerSeconds,
      allowLateJoin: Boolean(options.allowLateJoin),
      totalQuestions: pickedQuestions.length,
      currentQuestionIndex: -1,
      currentQuestionId: '',
      questionStartedAtMs: 0,
      revealedCorrectIndex: -1,
      revealedExplanation: '',
      lastGradedQuestionId: '',
      lastOptionCounts: [0, 0, 0, 0],
      lastRoundTotalAnswers: 0,
      lastRoundCorrectCount: 0,
      roundNumber: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, gamePath);
  }

  // 2. Seed selected bank questions + private answer keys in one atomic batch
  if (pickedQuestions.length > 0) {
    const batch = writeBatch(db);
    pickedQuestions.forEach((item, index) => {
      const qid = generateQuestionId();
      batch.set(doc(db, 'games', roomCode, 'questions', qid), {
        questionId: qid,
        text: clampString(item.text, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
        category: item.category,
        options: item.options.map((opt) => clampString(opt, BLUEPRINT_LIMITS.OPTION_MAX)) as [
          string,
          string,
          string,
          string,
        ],
        orderIndex: index,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'games', roomCode, 'questionKeys', qid), {
        questionId: qid,
        correctIndex: item.correctIndex,
        explanation: clampString(item.explanation, BLUEPRINT_LIMITS.EXPLANATION_MAX),
        createdAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${gamePath}/questions`);
    }
  }

  return roomCode;
}

export async function updateGameSettings(
  roomCode: string,
  patch: Partial<Pick<GameDoc, 'title' | 'categories' | 'timerSeconds' | 'allowLateJoin'>>,
) {
  const path = `games/${roomCode}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) {
    const t = clampString(patch.title, BLUEPRINT_LIMITS.TITLE_MAX);
    if (t.length >= BLUEPRINT_LIMITS.TITLE_MIN) cleanPatch.title = t;
  }
  if (patch.categories !== undefined && patch.categories.length > 0) {
    cleanPatch.categories = patch.categories.slice(0, 3);
  }
  if (patch.timerSeconds !== undefined) {
    cleanPatch.timerSeconds = patch.timerSeconds;
  }
  if (patch.allowLateJoin !== undefined) {
    cleanPatch.allowLateJoin = Boolean(patch.allowLateJoin);
  }

  try {
    await updateDoc(doc(db, 'games', roomCode), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface QuestionInput {
  text: string;
  category: QuestionCategory;
  options: [string, string, string, string] | [];
  correctIndex: number;
  correctText?: string;
  explanation: string;
}

export async function addQuestionToRoom(
  roomCode: string,
  input: QuestionInput,
  currentCount: number,
): Promise<string> {
  if (currentCount >= BLUEPRINT_LIMITS.MAX_QUESTIONS) throw new Error('الحد الأقصى 100 سؤال.');
  const qid = generateQuestionId();
  const path = `games/${roomCode}/questions/${qid}`;
  const cleanOptions = input.options.map((opt) => clampString(opt, BLUEPRINT_LIMITS.OPTION_MAX)) as [
    string,
    string,
    string,
    string,
  ];
  const cleanText = clampString(input.text, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX);
  const cleanExp = clampString(input.explanation, BLUEPRINT_LIMITS.EXPLANATION_MAX);

  const batch = writeBatch(db);
  batch.set(doc(db, 'games', roomCode, 'questions', qid), {
    questionId: qid,
    text: cleanText,
    category: input.category,
    options: input.correctIndex === -1 ? [] : cleanOptions,
    orderIndex: Math.min(Math.max(-1, ...(await getDocs(collection(db, "games", roomCode, "questions"))).docs.map(d => (d.data() as QuestionDoc).orderIndex)) + 1, 99),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'games', roomCode, 'questionKeys', qid), {
    questionId: qid,
    correctIndex: input.correctIndex === -1 ? -1 : Math.max(0, Math.min(3, Math.round(input.correctIndex))),
    correctText: input.correctIndex === -1 ? clampString(input.correctText || "", 120) : "",
    explanation: cleanExp,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'games', roomCode), {
    totalQuestions: Math.min(currentCount + 1, 100),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return qid;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateQuestionInRoom(
  roomCode: string,
  questionId: string,
  input: QuestionInput,
  orderIndex: number,
) {
  const path = `games/${roomCode}/questions/${questionId}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'games', roomCode, 'questions', questionId), {
    text: clampString(input.text, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
    category: input.category,
    options: (input.correctIndex === -1 ? [] : input.options.map((opt) => clampString(opt, BLUEPRINT_LIMITS.OPTION_MAX))) as [
      string,
      string,
      string,
      string,
    ],
    orderIndex,
  });
  batch.update(doc(db, 'games', roomCode, 'questionKeys', questionId), {
    correctIndex: input.correctIndex === -1 ? -1 : Math.max(0, Math.min(3, Math.round(input.correctIndex))),
    correctText: input.correctIndex === -1 ? clampString(input.correctText || "", 120) : "",
    explanation: clampString(input.explanation, BLUEPRINT_LIMITS.EXPLANATION_MAX),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuestionFromRoom(
  roomCode: string,
  questionId: string,
  remainingCount: number,
) {
  const path = `games/${roomCode}/questions/${questionId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'games', roomCode, 'questions', questionId));
  batch.delete(doc(db, 'games', roomCode, 'questionKeys', questionId));
  const docs = await getDocs(collection(db, 'games', roomCode, 'questions'));
  docs.docs.filter(d => d.id !== questionId)
    .sort((a,b) => a.data().orderIndex - b.data().orderIndex)
    .forEach((d, index) => { if (d.data().orderIndex !== index) batch.update(d.ref, {orderIndex: index}); });
  batch.update(doc(db, 'games', roomCode), {
    totalQuestions: Math.max(0, remainingCount),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addBankQuestionsToRoom(
  roomCode: string,
  categories: QuestionCategory[],
  countToAdd: number,
  existingQuestions: QuestionDoc[],
): Promise<number> {
  const existingTexts = existingQuestions.map((q) => q.text);
  const picked = pickRandomQuestions(categories, Math.min(countToAdd, 100 - existingQuestions.length), existingTexts);
  if (picked.length === 0) return 0;

  const baseOrder = existingQuestions.length;
  const batch = writeBatch(db);
  picked.forEach((item, idx) => {
    const qid = generateQuestionId();
    batch.set(doc(db, 'games', roomCode, 'questions', qid), {
      questionId: qid,
      text: clampString(item.text, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
      category: item.category,
      options: item.options.map((o) => clampString(o, BLUEPRINT_LIMITS.OPTION_MAX)) as [
        string,
        string,
        string,
        string,
      ],
      orderIndex: Math.min(baseOrder + idx, 99),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'games', roomCode, 'questionKeys', qid), {
      questionId: qid,
      correctIndex: item.correctIndex,
      explanation: clampString(item.explanation, BLUEPRINT_LIMITS.EXPLANATION_MAX),
      createdAt: serverTimestamp(),
    });
  });

  batch.update(doc(db, 'games', roomCode), {
    totalQuestions: Math.min(baseOrder + picked.length, 100),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return picked.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `games/${roomCode}/questions`);
  }
}

export async function joinGameRoom(
  roomCode: string,
  rawName: string,
  avatarColor: AvatarColor,
): Promise<ParticipantDoc> {
  const name = clampString(rawName, BLUEPRINT_LIMITS.PARTICIPANT_NAME_MAX);
  if (name.length < BLUEPRINT_LIMITS.PARTICIPANT_NAME_MIN) {
    throw new Error('يرجى كتابة اسمك للانضمام.');
  }

  const user = await ensureParticipantAuth();
  const participantId = `p_${user.uid}`;
  const existing = await getDoc(doc(db, 'games', roomCode, 'participants', participantId));
  if (existing.exists()) {
    storeParticipantId(roomCode, participantId);
    return existing.data() as ParticipantDoc;
  }
  const path = `games/${roomCode}/participants/${participantId}`;
  const payload = {
    participantId,
    name,
    avatarColor,
    score: 0,
    correctCount: 0,
    answeredCount: 0,
    lastAnswerCorrect: false,
    joinedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'games', roomCode, 'participants', participantId), payload);
    storeParticipantId(roomCode, participantId);
    return {
      ...payload,
      joinedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeParticipant(roomCode: string, participantId: string) {
  const path = `games/${roomCode}/participants/${participantId}`;
  try {
    await deleteDoc(doc(db, 'games', roomCode, 'participants', participantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitAnswer(
  roomCode: string,
  roundNumber: number,
  questionId: string,
  participantId: string,
  selectedIndex: number,
  answerText?: string,
) {
  const user = await ensureParticipantAuth();
  if (participantId !== `p_${user.uid}`) throw new Error('أعد الانضمام باسمك أولاً.');
  const answerId = `${roundNumber}_${questionId}_${participantId}`;
  const path = `games/${roomCode}/answers/${answerId}`;
  try {
    await setDoc(doc(db, 'games', roomCode, 'answers', answerId), {
      answerId,
      questionId,
      participantId,
      selectedIndex,
      ...(selectedIndex === -1 ? {answerText: clampString(answerText || "", 120)} : {}),
      roundNumber,
      submittedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startOrNextQuestion(
  roomCode: string,
  nextIndex: number,
  questionId: string,
) {
  const path = `games/${roomCode}`;
  try {
    await updateDoc(doc(db, 'games', roomCode), {
      status: 'question_open',
      currentQuestionIndex: nextIndex,
      currentQuestionId: questionId,
      questionStartedAtMs: Date.now(),
      revealedCorrectIndex: -1,
      revealedExplanation: '',
      lastOptionCounts: [0, 0, 0, 0],
      lastRoundTotalAnswers: 0,
      lastRoundCorrectCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revealAndGradeQuestion(
  game: GameDoc,
  participants: ParticipantDoc[],
) {
  if (game.status !== 'question_open' || !game.currentQuestionId) return;
  const { roomCode, currentQuestionId, roundNumber } = game;
  if (game.lastGradedQuestionId === currentQuestionId) return;

  let correctIndex: number | undefined;
  let explanation: string | undefined;
  let correctText = "";

  if (correctIndex === undefined || explanation === undefined) {
    const keyPath = `games/${roomCode}/questionKeys/${currentQuestionId}`;
    try {
      const keySnap = await getDoc(doc(db, 'games', roomCode, 'questionKeys', currentQuestionId));
      if (!keySnap.exists()) throw new Error('لم يتم العثور على مفتاح الإجابة لهذا السؤال.');
      const keyData = keySnap.data() as QuestionKeyDoc;
      correctIndex = keyData.correctIndex;
      explanation = keyData.explanation;
      correctText = keyData.correctText || "";
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, keyPath);
    }
  }

  // Fetch all submitted answers for this question and round
  const answersPath = `games/${roomCode}/answers`;
  let roundAnswers: AnswerDoc[] = [];
  try {
    const ansQuery = query(
      collection(db, 'games', roomCode, 'answers'),
      where('questionId', '==', currentQuestionId),
      where('roundNumber', '==', roundNumber),

    );
    const ansSnap = await getDocs(ansQuery);
    roundAnswers = ansSnap.docs.map((d) => d.data() as AnswerDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, answersPath);
  }

  participants = (await getDocs(collection(db, 'games', roomCode, 'participants'))).docs.map(d => d.data() as ParticipantDoc);
  const participantIds = new Set(participants.map(p => p.participantId));
  roundAnswers = roundAnswers.filter(a => participantIds.has(a.participantId));
  const isCorrectAnswer = (ans: AnswerDoc) => correctIndex === -1 ? ans.selectedIndex === -1 && normalizeText(ans.answerText || "") === normalizeText(correctText) && Boolean(normalizeText(correctText)) : ans.selectedIndex === correctIndex;
  const answerByParticipant = new Map<string, AnswerDoc>();
  const optionCounts: [number, number, number, number] = [0, 0, 0, 0];
  let correctCountThisRound = 0;

  for (const ans of roundAnswers) {
    answerByParticipant.set(ans.participantId, ans);
    if (ans.selectedIndex >= 0 && ans.selectedIndex <= 3) {
      optionCounts[ans.selectedIndex] += 1;
    }
    if (isCorrectAnswer(ans)) {
      correctCountThisRound += 1;
    }
  }

  // Commit game reveal + strictly +1 point for each correct participant atomically
  const batch = writeBatch(db);
  batch.update(doc(db, 'games', roomCode), {
    status: 'question_reveal',
    revealedCorrectIndex: correctIndex,
    revealedExplanation: clampString(correctIndex === -1 ? "الإجابة الصحيحة: " + correctText + (explanation ? " · " + explanation : "") : explanation || "", BLUEPRINT_LIMITS.EXPLANATION_MAX),
    lastGradedQuestionId: currentQuestionId,
    lastOptionCounts: optionCounts,
    lastRoundTotalAnswers: roundAnswers.length,
    lastRoundCorrectCount: correctCountThisRound,
    updatedAt: serverTimestamp(),
  });

  for (const p of participants) {
    const ans = answerByParticipant.get(p.participantId);
    const pRef = doc(db, 'games', roomCode, 'participants', p.participantId);
    if (ans) {
      const isCorrect = isCorrectAnswer(ans);
      batch.update(pRef, {
        score: p.score + (isCorrect ? 1 : 0),
        correctCount: p.correctCount + (isCorrect ? 1 : 0),
        answeredCount: p.answeredCount + 1,
        lastAnswerCorrect: isCorrect,
      });
    } else if (p.lastAnswerCorrect) {
      batch.update(pRef, {
        lastAnswerCorrect: false,
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `games/${roomCode}`);
  }
}

export async function finishGame(roomCode: string) {
  const path = `games/${roomCode}`;
  try {
    await updateDoc(doc(db, 'games', roomCode), {
      status: 'finished',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replayGame(game: GameDoc, participants: ParticipantDoc[]) {
  const { roomCode, roundNumber } = game;
  if (roundNumber >= 100) throw new Error('تم بلوغ حد الإعادات. أنشئ غرفة جديدة.');
  const path = `games/${roomCode}`;

  // First reset game state and participant scores in a single atomic batch
  const batch = writeBatch(db);
  batch.update(doc(db, 'games', roomCode), {
    status: 'waiting',
    currentQuestionIndex: -1,
    currentQuestionId: '',
    questionStartedAtMs: 0,
    revealedCorrectIndex: -1,
    revealedExplanation: '',
    lastGradedQuestionId: '',
    lastOptionCounts: [0, 0, 0, 0],
    lastRoundTotalAnswers: 0,
    lastRoundCorrectCount: 0,
    roundNumber: Math.min(roundNumber + 1, 100),
    updatedAt: serverTimestamp(),
  });

  for (const p of participants) {
    batch.update(doc(db, 'games', roomCode, 'participants', p.participantId), {
      score: 0,
      correctCount: 0,
      answeredCount: 0,
      lastAnswerCorrect: false,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }


}

export async function deleteGameRoom(roomCode: string) {
  const path = `games/${roomCode}`;
  try {
    // Clean up subcollections first (questions, keys, participants, answers)
    for (const sub of ['questions', 'questionKeys', 'participants', 'answers']) {
      while (true) {
        const snap = await getDocs(query(collection(db, 'games', roomCode, sub), limit(400)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    await deleteDoc(doc(db, 'games', roomCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkRoomExists(roomCode: string): Promise<GameDoc | null> {
  const normalized = roomCode.trim().toUpperCase();
  if (!BLUEPRINT_LIMITS.ROOM_CODE_PATTERN.test(normalized)) return null;
  const path = `games/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'games', normalized));
    return snap.exists() ? (snap.data() as GameDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
