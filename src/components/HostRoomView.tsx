import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Flag,
  Play,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  finishGame,
  removeParticipant,
  replayGame,
  revealAndGradeQuestion,
  startOrNextQuestion,
  updateGameSettings,
} from '../lib/gameService';
import { sound } from '../lib/sound';
import {
  CATEGORY_META,
  OPTION_LETTERS,
  type AnswerDoc,
  type GameDoc,
  type HostQuestionWithKey,
  type ParticipantDoc,
  type QuestionDoc,
  type QuestionKeyDoc,
} from '../types/game';
import { BrandMark } from './BrandMark';
import { Leaderboard } from './Leaderboard';
import { QuestionManager } from './QuestionManager';
import { ShareRoomPanel } from './ShareRoomPanel';
import { VictoryPodium } from './VictoryPodium';

interface HostRoomViewProps {
  game: GameDoc;
  onBackHome: () => void;
  onCreateNew: () => void;
}

export function HostRoomView({ game, onBackHome, onCreateNew }: HostRoomViewProps) {
  const [publicQuestions, setPublicQuestions] = useState<QuestionDoc[]>([]);
  const [questionKeys, setQuestionKeys] = useState<Record<string, QuestionKeyDoc>>({});
  const [participants, setParticipants] = useState<ParticipantDoc[]>([]);
  const [currentAnswers, setCurrentAnswers] = useState<AnswerDoc[]>([]);
  const [tab, setTab] = useState<'lobby' | 'questions' | 'settings'>('lobby');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [autoReveal, setAutoReveal] = useState(false);
  const autoRevealTriggeredForRef = useRef<string>('');

  // Editable settings state (local draft)
  const [titleDraft, setTitleDraft] = useState(game.title);
  const [timerDraft, setTimerDraft] = useState(game.timerSeconds);
  const [lateJoinDraft, setLateJoinDraft] = useState(game.allowLateJoin);
  const [settingsSaved, setSettingsSaved] = useState('');

  useEffect(() => {
    setTitleDraft(game.title);
    setTimerDraft(game.timerSeconds);
    setLateJoinDraft(game.allowLateJoin);
  }, [game.title, game.timerSeconds, game.allowLateJoin]);

  // Live listener: Public questions
  useEffect(() => {
    const path = `games/${game.roomCode}/questions`;
    const q = query(collection(db, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as QuestionDoc);
        list.sort((a, b) => a.orderIndex - b.orderIndex);
        setPublicQuestions(list);
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. تحقق من الاتصال والصلاحيات.'); },
    );
  }, [game.roomCode]);

  // Live listener: Host-only private answer keys
  useEffect(() => {
    const path = `games/${game.roomCode}/questionKeys`;
    const q = query(collection(db, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const map: Record<string, QuestionKeyDoc> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as QuestionKeyDoc;
          map[data.questionId] = data;
        });
        setQuestionKeys(map);
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. تحقق من الاتصال والصلاحيات.'); },
    );
  }, [game.roomCode]);

  // Live listener: Participants
  useEffect(() => {
    const path = `games/${game.roomCode}/participants`;
    const q = collection(db, path);
    return onSnapshot(
      q,
      (snap) => {
        setParticipants(snap.docs.map((d) => d.data() as ParticipantDoc));
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. تحقق من الاتصال والصلاحيات.'); },
    );
  }, [game.roomCode]);

  // Live listener: Answers for active question & round
  useEffect(() => {
    if (!game.currentQuestionId) {
      setCurrentAnswers([]);
      return;
    }
    const path = `games/${game.roomCode}/answers`;
    const q = query(
      collection(db, path),
      where('questionId', '==', game.currentQuestionId),
      where('roundNumber', '==', game.roundNumber),

    );
    return onSnapshot(
      q,
      (snap) => {
        setCurrentAnswers(snap.docs.map((d) => d.data() as AnswerDoc));
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. تحقق من الاتصال والصلاحيات.'); },
    );
  }, [game.roomCode, game.currentQuestionId, game.roundNumber]);

  // Countdown ticker while a question is open
  useEffect(() => {
    if (game.status !== 'question_open' || game.timerSeconds <= 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [game.status, game.timerSeconds, game.currentQuestionId]);

  const mergedQuestions: HostQuestionWithKey[] = useMemo(
    () =>
      publicQuestions.filter(q => questionKeys[q.questionId]).map((q) => ({
        ...q,
        correctIndex: questionKeys[q.questionId]?.correctIndex ?? 0,
        correctText: questionKeys[q.questionId]?.correctText,
        explanation: questionKeys[q.questionId]?.explanation ?? '',
      })),
    [publicQuestions, questionKeys],
  );

  const currentQuestion = useMemo(
    () => mergedQuestions.find((q) => q.questionId === game.currentQuestionId) ?? null,
    [mergedQuestions, game.currentQuestionId],
  );

  const answeredIds = useMemo(
    () => new Set(currentAnswers.map((a) => a.participantId)),
    [currentAnswers],
  );

  const remainingSeconds =
    game.status === 'question_open' && game.timerSeconds > 0
      ? Math.max(0, Math.ceil((game.questionStartedAtMs + game.timerSeconds * 1000 - nowMs) / 1000))
      : game.timerSeconds;

  const timerProgress =
    game.status === 'question_open' && game.timerSeconds > 0
      ? Math.max(0, Math.min(100, ((game.questionStartedAtMs + game.timerSeconds * 1000 - nowMs) / (game.timerSeconds * 1000)) * 100))
      : 100;

  // Optional auto-reveal when everyone has answered
  useEffect(() => {
    if (
      !autoReveal ||
      game.status !== 'question_open' ||
      participants.length === 0 ||
      currentAnswers.length < participants.length ||
      busy ||
      autoRevealTriggeredForRef.current === `${game.roundNumber}_${game.currentQuestionId}`
    ) {
      return;
    }
    autoRevealTriggeredForRef.current = `${game.roundNumber}_${game.currentQuestionId}`;
    void handleRevealAnswer();
  });

  const handleToggleMute = () => {
    const next = !muted;
    sound.setMuted(next);
    setMuted(next);
  };

  const handleStartGame = async () => {
    if (mergedQuestions.length === 0) {
      setErrorMsg('أضف سؤالاً واحداً على الأقل قبل بدء اللعبة.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      sound.playQuestionOpen();
      await startOrNextQuestion(game.roomCode, 0, mergedQuestions[0].questionId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر بدء اللعبة.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevealAnswer = async () => {
    if (busy || game.status !== 'question_open') return;
    setBusy(true);
    setErrorMsg('');
    try {
      sound.playCorrect();
      await revealAndGradeQuestion(game, participants);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر كشف الإجابة.');
    } finally {
      setBusy(false);
    }
  };

  const handleNextQuestion = async () => {
    const nextIdx = game.currentQuestionIndex + 1;
    if (nextIdx >= mergedQuestions.length) {
      await handleFinishGame();
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      sound.playQuestionOpen();
      await startOrNextQuestion(game.roomCode, nextIdx, mergedQuestions[nextIdx].questionId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر الانتقال للسؤال التالي.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinishGame = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      sound.playVictory();
      await finishGame(game.roomCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر إنهاء المسابقة.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplay = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await replayGame(game, participants);
      setTab('lobby');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّرت إعادة اللعبة.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveParticipant = async (participantId: string) => {
    try {
      await removeParticipant(game.roomCode, participantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّرت إزالة المشارك.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      await updateGameSettings(game.roomCode, {
        title: titleDraft,
        timerSeconds: timerDraft,
        allowLateJoin: lateJoinDraft,
      });
      setSettingsSaved('تم حفظ الإعدادات.');
      setTimeout(() => setSettingsSaved(''), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر حفظ الإعدادات.');
    } finally {
      setBusy(false);
    }
  };

  const isLastQuestion = game.currentQuestionIndex >= mergedQuestions.length - 1;

  return (
    <div className="min-h-screen bg-[#F4F6F4] flex flex-col">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE3DF] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#52635C] hover:bg-[#F4F6F4] shrink-0 cursor-pointer"
              aria-label="العودة للرئيسية"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <BrandMark size="sm" />
            <span className="hidden sm:inline text-[#DCE3DF]">|</span>
            <span className="hidden sm:inline text-sm font-semibold text-[#111C18] truncate">
              {game.title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              dir="ltr"
              className="font-mono text-xs font-bold text-[#0B3B2E] bg-[#E7F1ED] px-2.5 py-1.5 rounded-lg tabular"
            >
              {game.roomCode}
            </span>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#52635C] hover:bg-[#F4F6F4] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-safe">
        {errorMsg && (
          <div className="mb-5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm font-medium rounded-xl px-4 py-3">
            {errorMsg}
          </div>
        )}

        {/* ==================== PHASE: WAITING LOBBY ==================== */}
        {game.status === 'waiting' && (
          <div className="space-y-6 animate-enter">
            {/* Title + Primary Start CTA Banner */}
            <div className="bg-[#0B3B2E] text-white rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-[#E7D49A] mb-1.5">
                  لوحة تحكم المضيف · الجولة {game.roundNumber}
                </p>
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl mb-2">
                  {game.title}
                </h1>
                <p className="text-sm text-[#DCEBE5] tabular">
                  {participants.length} مشارك في الانتظار · {mergedQuestions.length} سؤال جاهز · لا تبدأ اللعبة إلا بضغطتك
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={busy || mergedQuestions.length === 0}
                  onClick={handleStartGame}
                  className="press-settle inline-flex items-center justify-center gap-2.5 bg-[#D4A12A] hover:bg-[#C19122] text-[#111C18] font-display font-extrabold text-base px-8 py-4 rounded-xl min-h-[54px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-5 h-5 fill-current" />
                  ابدأ اللعبة
                </button>
              </div>
            </div>

            {/* Segmented control for Lobby / Questions / Settings */}
            <div className="flex items-center gap-1 p-1 bg-[#E5EAE7] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setTab('lobby')}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'lobby' ? 'bg-white text-[#0B3B2E] shadow-xs' : 'text-[#52635C] hover:text-[#111C18]'
                }`}
              >
                المشاركون والمشاركة ({participants.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('questions')}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'questions' ? 'bg-white text-[#0B3B2E] shadow-xs' : 'text-[#52635C] hover:text-[#111C18]'
                }`}
              >
                الأسئلة ({mergedQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'settings' ? 'bg-white text-[#0B3B2E] shadow-xs' : 'text-[#52635C] hover:text-[#111C18]'
                }`}
              >
                <Settings2 className="w-4 h-4" />
                الإعدادات
              </button>
            </div>

            {tab === 'lobby' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <ShareRoomPanel roomCode={game.roomCode} title={game.title} />

                  <div className="bg-white border border-[#DCE3DF] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#111C18]">
                        إعدادات سريعة قبل البدء
                      </h3>
                      <p className="text-xs text-[#52635C] mt-0.5 tabular">
                        المؤقت: {game.timerSeconds > 0 ? `${game.timerSeconds} ثانية لكل سؤال` : 'بدون مؤقت'} · الانضمام المتأخر: {game.allowLateJoin ? 'مسموح' : 'مغلق بعد البدء'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('questions')}
                      className="text-sm font-semibold text-[#0B3B2E] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      مراجعة الأسئلة ←
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <Leaderboard
                    participants={participants}
                    canRemove
                    onRemoveParticipant={handleRemoveParticipant}
                    title="المشاركون المنضمّون"
                  />
                </div>
              </div>
            )}

            {tab === 'questions' && (
              <QuestionManager
                roomCode={game.roomCode}
                categories={game.categories}
                questions={mergedQuestions}
              />
            )}

            {tab === 'settings' && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-[#DCE3DF] rounded-2xl p-6 max-w-xl space-y-5"
              >
                <h3 className="font-display font-bold text-lg text-[#111C18]">إعدادات المسابقة</h3>
                <div>
                  <label className="block text-sm font-semibold text-[#111C18] mb-1.5">
                    عنوان المسابقة
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#111C18] mb-1.5">
                    الوقت المحدد لكل سؤال
                  </label>
                  <select
                    value={timerDraft}
                    onChange={(e) => setTimerDraft(Number(e.target.value))}
                    className="w-full px-4 py-2.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[44px]"
                  >
                    <option value={0}>بدون مؤقت</option>
                    <option value={15}>15 ثانية</option>
                    <option value={20}>20 ثانية</option>
                    <option value={30}>30 ثانية</option>
                    <option value={45}>45 ثانية</option>
                    <option value={60}>60 ثانية</option>
                  </select>
                </div>
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span className="text-sm font-semibold text-[#111C18]">
                    السماح بالانضمام بعد بدء اللعبة
                  </span>
                  <input
                    type="checkbox"
                    checked={lateJoinDraft}
                    onChange={(e) => setLateJoinDraft(e.target.checked)}
                    className="w-5 h-5 accent-[#0D473A] cursor-pointer"
                  />
                </label>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-medium text-[#0B3B2E]">{settingsSaved}</span>
                  <button
                    type="submit"
                    disabled={busy}
                    className="press-settle bg-[#0D473A] hover:bg-[#0B3B2E] text-white text-sm font-semibold px-6 py-2.5 rounded-xl min-h-[44px] cursor-pointer disabled:opacity-50"
                  >
                    حفظ التغييرات
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ==================== PHASE: QUESTION OPEN / REVEAL ==================== */}
        {(game.status === 'question_open' || game.status === 'question_reveal') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-enter">
            {/* Active Question Stage */}
            <div className="lg:col-span-8 space-y-5">
              {/* Top progress metadata + Timer */}
              <div className="bg-white border border-[#DCE3DF] rounded-2xl overflow-hidden">
                {game.status === 'question_open' && game.timerSeconds > 0 && (
                  <div className="h-1.5 bg-[#E7ECE9] w-full">
                    <div
                      className={`h-full transition-all duration-200 ${
                        remainingSeconds <= 5 ? 'bg-[#B91C1C]' : 'bg-[#0D473A]'
                      }`}
                      style={{ width: `${timerProgress}%` }}
                    />
                  </div>
                )}

                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635C] mb-5 tabular">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0B3B2E]">
                        السؤال {game.currentQuestionIndex + 1} من {mergedQuestions.length}
                      </span>
                      {currentQuestion && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={CATEGORY_META[currentQuestion.category].colorClass}>
                            {CATEGORY_META[currentQuestion.category].label}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {game.status === 'question_open' ? 'مفتوح للإجابة' : 'تم كشف الإجابة'}
                      </span>
                    </div>

                    {game.status === 'question_open' && game.timerSeconds > 0 && (
                      <span
                        className={`font-mono font-bold text-base ${
                          remainingSeconds <= 5 ? 'text-[#B91C1C]' : 'text-[#0B3B2E]'
                        }`}
                      >
                        {remainingSeconds} ث
                      </span>
                    )}
                  </div>

                  <h2 className="font-display font-bold text-xl sm:text-2xl lg:text-3xl text-[#111C18] leading-snug mb-7">
                    {currentQuestion?.text || 'جاري تحميل السؤال...'}
                  </h2>

                  {currentQuestion?.options.length === 0 && <div className="space-y-2 bg-[#F4F6F4] p-4 rounded-xl">
                    <p className="font-semibold">إجابات المشاركين الكتابية</p>
                    {currentAnswers.map(a => <p key={a.answerId} className="text-sm">{participants.find(p => p.participantId === a.participantId)?.name || 'مشارك'}: {a.answerText}</p>)}
                  </div>}
                  {/* 4 Options grid */}
                  {currentQuestion && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {currentQuestion.options.map((opt, idx) => {
                        const isRevealed = game.status === 'question_reveal';
                        const isCorrect =
                          isRevealed && idx === game.revealedCorrectIndex;
                        const count = isRevealed ? game.lastOptionCounts[idx] ?? 0 : 0;
                        const pct =
                          isRevealed && game.lastRoundTotalAnswers > 0
                            ? Math.round((count / game.lastRoundTotalAnswers) * 100)
                            : 0;

                        return (
                          <div
                            key={idx}
                            className={`relative rounded-xl border p-4 overflow-hidden transition-colors ${
                              isCorrect
                                ? 'bg-[#E7F1ED] border-[#0D473A]'
                                : 'bg-[#FAFBF9] border-[#DCE3DF]'
                            }`}
                          >
                            {isRevealed && (
                              <div
                                className={`absolute inset-y-0 right-0 ${
                                  isCorrect ? 'bg-[#0D473A]/12' : 'bg-[#52635C]/8'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            )}
                            <div className="relative flex items-center gap-3">
                              <span
                                className={`w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-sm shrink-0 ${
                                  isCorrect
                                    ? 'bg-[#0D473A] text-white'
                                    : 'bg-white border border-[#DCE3DF] text-[#52635C]'
                                }`}
                              >
                                {isCorrect ? <Check className="w-4 h-4" /> : OPTION_LETTERS[idx]}
                              </span>
                              <span className="font-semibold text-sm sm:text-base text-[#111C18] flex-1">
                                {opt}
                              </span>
                              {isRevealed && (
                                <span className="font-mono text-xs font-semibold text-[#52635C] tabular shrink-0">
                                  {count} ({pct}%)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Explanation on reveal */}
                  {game.status === 'question_reveal' && game.revealedExplanation && (
                    <div className="mt-5 pt-5 border-t border-[#E7ECE9] text-sm text-[#374841] leading-relaxed">
                      <strong className="text-[#0B3B2E]">معلومة: </strong>
                      {game.revealedExplanation}
                    </div>
                  )}
                </div>
              </div>

              {/* Host Controls Bar */}
              <div className="bg-white border border-[#DCE3DF] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-[#52635C] tabular">
                  {game.status === 'question_open' ? (
                    <div className="space-y-1">
                      <p>
                        أجاب <strong className="text-[#0B3B2E]">{currentAnswers.length}</strong> من أصل{' '}
                        <strong>{participants.length}</strong> مشاركين
                      </p>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoReveal}
                          onChange={(e) => setAutoReveal(e.target.checked)}
                          className="accent-[#0D473A]"
                        />
                        <span>كشف الإجابة تلقائياً عند إجابة الجميع</span>
                      </label>
                    </div>
                  ) : (
                    <p>
                      <strong className="text-[#0B3B2E]">{game.lastRoundCorrectCount}</strong> إجابات صحيحة من أصل{' '}
                      <strong>{game.lastRoundTotalAnswers}</strong> إجابة · أُضيفت نقطة واحدة لكل إجابة صحيحة
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {game.status === 'question_open' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRevealAnswer}
                      className="press-settle inline-flex items-center justify-center gap-2 bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-display font-bold text-sm px-6 py-3 rounded-xl min-h-[48px] whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <Eye className="w-4 h-4" />
                      {busy ? 'جاري احتساب النقاط...' : 'كشف الإجابة واحتساب النقاط'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleNextQuestion}
                      className="press-settle inline-flex items-center justify-center gap-2 bg-[#D4A12A] hover:bg-[#C19122] text-[#111C18] font-display font-bold text-sm px-6 py-3 rounded-xl min-h-[48px] whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {isLastQuestion ? (
                        <>
                          <Flag className="w-4 h-4" />
                          إعلان النتائج النهائية
                        </>
                      ) : (
                        <>
                          السؤال التالي
                          <ArrowLeft className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Answered status tracker while open */}
              {game.status === 'question_open' && participants.length > 0 && (
                <div className="bg-white border border-[#DCE3DF] rounded-2xl p-5">
                  <h3 className="font-display font-bold text-sm text-[#111C18] mb-3">
                    حالة إجابات المشاركين
                  </h3>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    {participants.map((p) => {
                      const done = answeredIds.has(p.participantId);
                      return (
                        <span
                          key={p.participantId}
                          className={`inline-flex items-center gap-1.5 ${
                            done ? 'text-[#0B3B2E] font-semibold' : 'text-[#73857E]'
                          }`}
                        >
                          {done && <Check className="w-3.5 h-3.5" />}
                          {p.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Subtle quick management row */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#52635C] px-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFinishGame}
                  className="hover:text-[#0B3B2E] hover:underline cursor-pointer"
                >
                  إنهاء المسابقة الآن وإظهار الترتيب
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1 hover:text-[#0B3B2E] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  إعادة تعيين الجولة
                </button>
              </div>
            </div>

            {/* Side Live Leaderboard */}
            <div className="lg:col-span-4 space-y-5">
              <Leaderboard
                participants={participants}
                showRoundBadge={game.status === 'question_reveal'}
                canRemove
                onRemoveParticipant={handleRemoveParticipant}
              />
            </div>
          </div>
        )}

        {/* ==================== PHASE: FINISHED ==================== */}
        {game.status === 'finished' && (
          <VictoryPodium
            title={game.title}
            participants={participants}
            isHost
            busy={busy}
            onReplay={handleReplay}
            onCreateNew={onCreateNew}
            onBackHome={onBackHome}
          />
        )}
      </main>
    </div>
  );
}
