import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  Clock,
  Minus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { db, ensureParticipantAuth } from '../lib/firebase';
import {
  clearStoredParticipantId,
  getStoredParticipantId,
  joinGameRoom,
  submitAnswer,
} from '../lib/gameService';
import { sound } from '../lib/sound';
import {
  AVATAR_COLORS,
  BLUEPRINT_LIMITS,
  CATEGORY_META,
  OPTION_LETTERS,
  type AnswerDoc,
  type AvatarColor,
  type GameDoc,
  type ParticipantDoc,
  type QuestionDoc,
} from '../types/game';
import { BrandMark } from './BrandMark';
import { Leaderboard } from './Leaderboard';
import { VictoryPodium } from './VictoryPodium';

interface ParticipantRoomViewProps {
  game: GameDoc;
  onBackHome: () => void;
}

export function ParticipantRoomView({ game, onBackHome }: ParticipantRoomViewProps) {
  const [participantId, setParticipantId] = useState<string | null>(() =>
    null,
  );
  const [participants, setParticipants] = useState<ParticipantDoc[]>([]);
  const [participantsLoaded, setParticipantsLoaded] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<QuestionDoc | null>(null);
  const [myAnswer, setMyAnswer] = useState<AnswerDoc | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [textAnswer, setTextAnswer] = useState('');
  const [colorPick, setColorPick] = useState<AvatarColor>('emerald');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevStatusRef = useRef<GameDoc['status']>(game.status);
  const prevQuestionIdRef = useRef<string>(game.currentQuestionId);

  useEffect(() => {
    let cancelled = false;
    ensureParticipantAuth().then(user => {
      if (!cancelled && getStoredParticipantId(game.roomCode) === `p_${user.uid}`) {
        setParticipantId(`p_${user.uid}`);
      }
    }).catch(() => { if (!cancelled) setErrorMsg('تعذّر اتصال المشارك. تحقق من تفعيل الدخول المجهول في Firebase.'); });
    return () => { cancelled = true; };
  }, [game.roomCode]);

  // Live listener: Participants (for lobby + live leaderboard)
  useEffect(() => {
    const path = `games/${game.roomCode}/participants`;
    const q = collection(db, path);
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ParticipantDoc);
        setParticipants(list);
        setParticipantsLoaded(true);
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل أسماء المشاركين.'); },
    );
  }, [game.roomCode]);

  const me = useMemo(
    () => (participantId ? participants.find((p) => p.participantId === participantId) ?? null : null),
    [participants, participantId],
  );

  // If stored participant was removed by host, reset local join gate cleanly
  useEffect(() => {
    if (participantsLoaded && participantId && !me && !busy) {
      clearStoredParticipantId(game.roomCode);
      setParticipantId(null);
    }
  }, [participantsLoaded, participantId, me, game.roomCode, busy]);

  // Live listener: Active public question document (contains NO correctIndex!)
  useEffect(() => {
    if (!game.currentQuestionId) {
      setActiveQuestion(null);
      return;
    }
    setActiveQuestion(null);
    const path = `games/${game.roomCode}/questions/${game.currentQuestionId}`;
    return onSnapshot(
      doc(db, 'games', game.roomCode, 'questions', game.currentQuestionId),
      (snap) => {
        setActiveQuestion(snap.exists() ? (snap.data() as QuestionDoc) : null);
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. حاول تحديث الصفحة.'); },
    );
  }, [game.roomCode, game.currentQuestionId]);

  // Live listener: This participant's deterministic answer doc for current question/round
  useEffect(() => {
    if (!participantId || !game.currentQuestionId) {
      setMyAnswer(null);
      return;
    }
    setMyAnswer(null);
    setTextAnswer("");
    const answerId = `${game.roundNumber}_${game.currentQuestionId}_${participantId}`;
    const path = `games/${game.roomCode}/answers/${answerId}`;
    return onSnapshot(
      doc(db, 'games', game.roomCode, 'answers', answerId),
      (snap) => {
        setMyAnswer(snap.exists() ? (snap.data() as AnswerDoc) : null);
      },
      (err) => { console.error(err); setErrorMsg('تعذّر تحميل بيانات المسابقة. حاول تحديث الصفحة.'); },
    );
  }, [game.roomCode, game.currentQuestionId, game.roundNumber, participantId]);

  // Subtle sound cues on state transitions
  useEffect(() => {
    if (!me) return;
    if (
      game.status === 'question_open' &&
      (prevStatusRef.current !== 'question_open' || prevQuestionIdRef.current !== game.currentQuestionId)
    ) {
      sound.playQuestionOpen();
    } else if (game.status === 'question_reveal' && prevStatusRef.current === 'question_open') {
      if (myAnswer && me.lastAnswerCorrect) {
        sound.playCorrect();
      } else {
        sound.playWrong();
      }
    } else if (game.status === 'finished' && prevStatusRef.current !== 'finished') {
      sound.playVictory();
    }
    prevStatusRef.current = game.status;
    prevQuestionIdRef.current = game.currentQuestionId;
  }, [game.status, game.currentQuestionId, game.revealedCorrectIndex, me, myAnswer]);

  // Synced countdown ticker
  useEffect(() => {
    if (game.status !== 'question_open' || game.timerSeconds <= 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [game.status, game.timerSeconds, game.currentQuestionId]);

  const remainingSeconds =
    game.status === 'question_open' && game.timerSeconds > 0
      ? Math.max(0, Math.ceil((game.questionStartedAtMs + game.timerSeconds * 1000 - nowMs) / 1000))
      : game.timerSeconds;

  const timerProgress =
    game.status === 'question_open' && game.timerSeconds > 0
      ? Math.max(0, Math.min(100, ((game.questionStartedAtMs + game.timerSeconds * 1000 - nowMs) / (game.timerSeconds * 1000)) * 100))
      : 100;

  const timeExpired = game.status === 'question_open' && game.timerSeconds > 0 && remainingSeconds <= 0;

  const handleToggleMute = () => {
    const next = !muted;
    sound.setMuted(next);
    setMuted(next);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim().length < BLUEPRINT_LIMITS.PARTICIPANT_NAME_MIN) {
      setErrorMsg('اكتب اسمك للانضمام إلى المسابقة.');
      return;
    }
    if (game.status === 'finished' || (game.status !== 'waiting' && !game.allowLateJoin)) {
      setErrorMsg('عذراً، لقد بدأت المسابقة وأغلق المضيف الانضمام المتأخر.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const joined = await joinGameRoom(game.roomCode, nameInput, colorPick);
      sound.playTap();
      setParticipants(prev => prev.some(p => p.participantId === joined.participantId) ? prev : [...prev, joined]);
      setParticipantId(joined.participantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر الانضمام حالياً. حاول مجدداً.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectOption = async (idx: number, typed?: string) => {
    if (!participantId || !game.currentQuestionId || myAnswer || busy || timeExpired) return;
    if (game.status !== 'question_open' || activeQuestion?.questionId !== game.currentQuestionId) return;
    setBusy(true);
    setErrorMsg('');
    try {
      sound.playTap();
      await submitAnswer(
        game.roomCode,
        game.roundNumber,
        game.currentQuestionId,
        participantId,
        idx,
        typed,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر إرسال الإجابة.');
    } finally {
      setBusy(false);
    }
  };

  const canJoinNow = game.status !== 'finished' && (game.status === 'waiting' || game.allowLateJoin);

  return (
    <div className="min-h-screen bg-[#F4F6F4] flex flex-col">
      {/* Compact mobile-friendly sticky header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE3DF] pt-safe">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              aria-label="العودة للرئيسية"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#52635C] hover:bg-[#F4F6F4] shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <BrandMark size="sm" />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {me && (
              <span className="text-xs font-bold text-[#0B3B2E] tabular">
                {me.score} نقطة
              </span>
            )}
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

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 pb-safe">
        {errorMsg && (
          <div className="mb-5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm font-medium rounded-xl px-4 py-3">
            {errorMsg}
          </div>
        )}

        {/* ==================== JOIN GATE (Name entry only, zero login!) ==================== */}
        {!me && (
          <div className="max-w-md mx-auto mt-4 sm:mt-10 animate-enter">
            <div className="bg-white border border-[#DCE3DF] rounded-3xl p-6 sm:p-8">
              <p className="text-xs font-semibold text-[#8F6508] mb-2">
                دعوة مسابقة · رمز {game.roomCode}
              </p>
              <h1 className="font-display font-extrabold text-2xl text-[#111C18] mb-2">
                {game.title}
              </h1>
              <p className="text-sm text-[#52635C] mb-6 tabular">
                بإشراف {game.hostName} · {participants.length} مشارك في الغرفة
              </p>

              {!canJoinNow ? (
                <div className="bg-[#FAFBF9] border border-[#DCE3DF] rounded-2xl p-5 text-center text-sm text-[#52635C]">
                  لقد بدأت هذه المسابقة وأغلق المضيف الانضمام المتأخر.
                </div>
              ) : (
                <form onSubmit={handleJoin} className="space-y-5">
                  <div>
                    <label
                      htmlFor="participant-name-input"
                      className="block text-sm font-semibold text-[#111C18] mb-2"
                    >
                      اكتب اسمك للظهور في الترتيب
                    </label>
                    <input
                      id="participant-name-input"
                      type="text"
                      autoFocus
                      maxLength={BLUEPRINT_LIMITS.PARTICIPANT_NAME_MAX}
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="مثال: فهد، سارة، أبو عبدالله"
                      className="w-full px-4 py-3.5 text-base bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] focus:bg-white min-h-[52px]"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#52635C] mb-2.5">
                      اختر لونك
                    </span>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {AVATAR_COLORS.map((c) => {
                        const selected = colorPick === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setColorPick(c.id)}
                            aria-label={c.label}
                            className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform cursor-pointer ${c.bg} ${
                              selected ? 'ring-2 ring-offset-2 ring-[#0B3B2E] scale-105' : 'opacity-80 hover:opacity-100'
                            }`}
                          >
                            {selected && <Check className="w-4 h-4 text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="press-settle w-full bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-display font-bold text-base py-3.5 rounded-xl min-h-[54px] cursor-pointer disabled:opacity-60"
                  >
                    {busy ? 'جاري الدخول...' : 'انضم إلى اللعبة'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ==================== JOINED: WAITING LOBBY ==================== */}
        {me && game.status === 'waiting' && (
          <div className="space-y-6 animate-enter">
            <div className="bg-[#0B3B2E] text-white rounded-3xl p-6 sm:p-8 text-center">
              <Clock className="w-9 h-9 text-[#D4A12A] mx-auto mb-3" />
              <h1 className="font-display font-extrabold text-2xl mb-2">
                أهلاً بك يا {me.name}
              </h1>
              <p className="text-sm text-[#DCEBE5] max-w-md mx-auto leading-relaxed">
                أنت الآن داخل مسابقة «{game.title}». في انتظار المضيف ({game.hostName}) للضغط على زر «ابدأ اللعبة».
              </p>
            </div>

            <Leaderboard
              participants={participants}
              currentParticipantId={me.participantId}
              title="المشاركون في الغرفة"
            />
          </div>
        )}

        {/* ==================== JOINED: QUESTION OPEN / REVEAL ==================== */}
        {me && (game.status === 'question_open' || game.status === 'question_reveal') && (
          <div className="space-y-5 animate-enter">
            {/* Reveal Feedback Banner */}
            {game.status === 'question_reveal' && (
              <div
                className={`rounded-2xl p-4 sm:p-5 border flex items-center gap-3.5 ${
                  myAnswer && me.lastAnswerCorrect
                    ? 'bg-[#E7F1ED] border-[#0D473A] text-[#0B3B2E]'
                    : myAnswer
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                      : 'bg-white border-[#DCE3DF] text-[#52635C]'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shrink-0">
                  {myAnswer && me.lastAnswerCorrect ? (
                    <Check className="w-5 h-5 text-[#0B3B2E]" />
                  ) : myAnswer ? (
                    <X className="w-5 h-5 text-[#B91C1C]" />
                  ) : (
                    <Minus className="w-5 h-5 text-[#52635C]" />
                  )}
                </div>
                <div>
                  <p className="font-display font-bold text-base">
                    {myAnswer && me.lastAnswerCorrect
                      ? 'إجابة صحيحة · +1 نقطة'
                      : myAnswer
                        ? 'إجابة غير صحيحة · 0 نقطة'
                        : 'لم تُرسل إجابة في هذا السؤال · 0 نقطة'}
                  </p>
                  <p className="text-xs opacity-85 mt-0.5 tabular">
                    رصيدك الحالي: {me.score} {me.score === 1 ? 'نقطة' : 'نقاط'}
                  </p>
                </div>
              </div>
            )}

            {/* Question Card */}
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

              <div className="p-5 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635C] mb-4 tabular">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0B3B2E]">
                      السؤال {game.currentQuestionIndex + 1} من {game.totalQuestions || '—'}
                    </span>
                    {activeQuestion && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={CATEGORY_META[activeQuestion.category].colorClass}>
                          {CATEGORY_META[activeQuestion.category].label}
                        </span>
                      </>
                    )}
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

                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#111C18] leading-snug mb-6">
                  {activeQuestion?.text || 'جاري تحميل السؤال...'}
                </h2>

                {activeQuestion?.options.length === 0 && (
                  <form className="space-y-3" onSubmit={e => { e.preventDefault(); if(textAnswer.trim()) void handleSelectOption(-1, textAnswer); }}>
                    <label className="block font-semibold">إجابتك الكتابية</label>
                    <input className="w-full border border-[#DCE3DF] rounded-xl p-4 bg-[#FAFBF9]" value={myAnswer?.answerText ?? textAnswer} onChange={e => setTextAnswer(e.target.value)} maxLength={120} disabled={Boolean(myAnswer) || busy || timeExpired || game.status !== 'question_open'} placeholder="اكتب إجابتك هنا"/>
                    {game.status === 'question_open' && !myAnswer && <button type="submit" disabled={!textAnswer.trim() || busy || timeExpired} className="w-full p-3 bg-[#0D473A] text-white rounded-xl font-bold disabled:opacity-50">إرسال الإجابة</button>}
                  </form>
                )}
                {activeQuestion && activeQuestion.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeQuestion.options.map((opt, idx) => {
                      const isSelected = myAnswer?.selectedIndex === idx;
                      const isRevealed = game.status === 'question_reveal';
                      const isCorrect = isRevealed && idx === game.revealedCorrectIndex;
                      const isWrongSelected = isRevealed && isSelected && !isCorrect;

                      let boxClass =
                        'bg-[#FAFBF9] border-[#DCE3DF] text-[#111C18] hover:border-[#0D473A] hover:bg-[#E7F1ED]/50';
                      let badgeClass = 'bg-white border border-[#DCE3DF] text-[#52635C]';

                      if (isCorrect) {
                        boxClass = 'bg-[#E7F1ED] border-[#0D473A] text-[#0B3B2E]';
                        badgeClass = 'bg-[#0D473A] text-white border border-[#0D473A]';
                      } else if (isWrongSelected) {
                        boxClass = 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]';
                        badgeClass = 'bg-[#DC2626] text-white border border-[#DC2626]';
                      } else if (isSelected) {
                        boxClass = 'bg-[#0B3B2E] border-[#0B3B2E] text-white';
                        badgeClass = 'bg-[#D4A12A] text-[#111C18] border border-[#D4A12A]';
                      }

                      const locked = Boolean(myAnswer) || busy || timeExpired || isRevealed || activeQuestion.questionId !== game.currentQuestionId;

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={locked}
                          onClick={() => handleSelectOption(idx)}
                          className={`press-settle w-full text-right rounded-xl border-2 p-4 min-h-[60px] flex items-center gap-3.5 transition-colors ${boxClass} ${
                            locked ? 'cursor-default' : 'cursor-pointer'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-sm shrink-0 ${badgeClass}`}
                          >
                            {isCorrect ? (
                              <Check className="w-4 h-4" />
                            ) : isWrongSelected ? (
                              <X className="w-4 h-4" />
                            ) : (
                              OPTION_LETTERS[idx]
                            )}
                          </span>
                          <span className="font-semibold text-base leading-snug flex-1">
                            {opt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Post-answer lock message */}
                {game.status === 'question_open' && myAnswer && (
                  <p className="text-center text-sm font-semibold text-[#0B3B2E] mt-5 pt-4 border-t border-[#E7ECE9]">
                    تم إرسال إجابتك · في انتظار المضيف لكشف النتيجة
                  </p>
                )}

                {game.status === 'question_open' && !myAnswer && timeExpired && (
                  <p className="text-center text-sm font-semibold text-[#B91C1C] mt-5 pt-4 border-t border-[#E7ECE9]">
                    انتهى الوقت · في انتظار المضيف لكشف الإجابة الصحيحة
                  </p>
                )}

                {/* Explanation on reveal */}
                {game.status === 'question_reveal' && game.revealedExplanation && (
                  <div className="mt-5 pt-4 border-t border-[#E7ECE9] text-sm text-[#374841] leading-relaxed">
                    <strong className="text-[#0B3B2E]">معلومة: </strong>
                    {game.revealedExplanation}
                  </div>
                )}
              </div>
            </div>

            {/* Always-live Leaderboard below question */}
            <Leaderboard
              participants={participants}
              currentParticipantId={me.participantId}
              showRoundBadge={game.status === 'question_reveal'}
            />
          </div>
        )}

        {/* ==================== JOINED: FINISHED ==================== */}
        {me && game.status === 'finished' && (
          <VictoryPodium
            title={game.title}
            participants={participants}
            currentParticipantId={me.participantId}
            isHost={false}
            onBackHome={onBackHome}
          />
        )}
      </main>
    </div>
  );
}
