import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { createGameRoom } from '../lib/gameService';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_META,
  type QuestionCategory,
} from '../types/game';

interface CreateGameModalProps {
  onClose: () => void;
  onCreated: (roomCode: string) => void;
}

const ALL_CATEGORIES: QuestionCategory[] = ['religious', 'cultural', 'general'];
const QUESTION_COUNTS = [0, 5, 10, 15, 20, 30];

export function CreateGameModal({ onClose, onCreated }: CreateGameModalProps) {
  const [title, setTitle] = useState('مسابقة العائلة والأصدقاء');
  const [categories, setCategories] = useState<QuestionCategory[]>([
    'religious',
    'cultural',
    'general',
  ]);
  const [questionCount, setQuestionCount] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [allowLateJoin, setAllowLateJoin] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleCategory = (cat: QuestionCategory) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setError('الرجاء كتابة اسم المسابقة (حرفين على الأقل).');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const code = await createGameRoom({
        title,
        categories,
        questionCount,
        timerSeconds,
        allowLateJoin,
      });
      onCreated(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء المسابقة. حاول مجدداً.');
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C16]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-game-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#DCE3DF] overflow-hidden animate-enter pb-safe max-h-[92vh] overflow-y-auto">
        {/* Handle bar on mobile */}
        <div className="sm:hidden w-10 h-1 bg-[#DCE3DF] rounded-full mx-auto mt-3" />

        <div className="px-6 py-5 border-b border-[#E7ECE9] flex items-center justify-between">
          <div>
            <h2 id="create-game-title" className="font-display font-bold text-xl text-[#111C18]">
              إنشاء مسابقة جديدة
            </h2>
            <p className="text-xs text-[#52635C] mt-0.5">
              يمكنك تعديل أو إضافة الأسئلة بحرية قبل الضغط على «ابدأ اللعبة».
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#52635C] hover:bg-[#F4F6F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label htmlFor="game-title-input" className="block text-sm font-semibold text-[#111C18] mb-2">
              عنوان المسابقة
            </label>
            <input
              id="game-title-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: سهرة الجمعة الثقافية"
              className="w-full px-4 py-3 text-base bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] focus:bg-white min-h-[48px]"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#111C18] mb-2">
              تصنيفات الأسئلة
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {ALL_CATEGORIES.map((cat) => {
                const selected = categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`press-settle px-3 py-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 min-h-[48px] cursor-pointer ${
                      selected
                        ? 'bg-[#E7F1ED] border-[#0D473A] text-[#0B3B2E]'
                        : 'bg-white border-[#DCE3DF] text-[#52635C] hover:border-[#0D473A]/40'
                    }`}
                  >
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                    <span>{CATEGORY_META[cat].shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="question-count" className="block text-sm font-semibold text-[#111C18] mb-2">
                عدد الأسئلة
              </label>
              <select
                id="question-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full px-3.5 py-3 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[48px] tabular"
              >
                {QUESTION_COUNTS.concat([12]).sort((a, b) => a - b).map((c) => (
                  <option key={c} value={c}>
                    {c === 0 ? "إضافة يدوية فقط" : `${c} سؤال`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="timer-seconds" className="block text-sm font-semibold text-[#111C18] mb-2">
                الوقت لكل سؤال
              </label>
              <select
                id="timer-seconds"
                value={timerSeconds}
                onChange={(e) => setTimerSeconds(Number(e.target.value))}
                className="w-full px-3.5 py-3 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[48px] tabular"
              >
                <option value={0}>بدون مؤقت</option>
                <option value={15}>15 ثانية</option>
                <option value={20}>20 ثانية</option>
                <option value={30}>30 ثانية</option>
                <option value={45}>45 ثانية</option>
                <option value={60}>60 ثانية</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-[#111C18]">
                السماح بالانضمام بعد البدء
              </span>
              <span className="block text-xs text-[#52635C]">
                يمكن للمتأخرين الدخول في أي لحظة أثناء المسابقة.
              </span>
            </div>
            <input
              type="checkbox"
              checked={allowLateJoin}
              onChange={(e) => setAllowLateJoin(e.target.checked)}
              className="w-5 h-5 accent-[#0D473A] rounded shrink-0 cursor-pointer"
            />
          </label>

          {error && <p className="text-sm font-medium text-[#B91C1C]">{error}</p>}

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl border border-[#DCE3DF] text-sm font-semibold text-[#52635C] hover:bg-[#F4F6F4] min-h-[48px] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="press-settle flex-1 bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-semibold text-sm px-6 py-3 rounded-xl min-h-[48px] cursor-pointer disabled:opacity-60"
            >
              {busy ? 'جاري تجهيز الغرفة...' : 'إنشاء المسابقة الآن'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
