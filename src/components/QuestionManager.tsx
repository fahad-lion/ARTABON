import { useState } from 'react';
import { Check, Pencil, Plus, Shuffle, Trash2, X } from 'lucide-react';
import {
  addBankQuestionsToRoom,
  addQuestionToRoom,
  deleteQuestionFromRoom,
  updateQuestionInRoom,
} from '../lib/gameService';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_META,
  OPTION_LETTERS,
  type HostQuestionWithKey,
  type QuestionCategory,
} from '../types/game';

interface QuestionManagerProps {
  roomCode: string;
  categories: QuestionCategory[];
  questions: HostQuestionWithKey[];
  disabled?: boolean;
}

interface DraftQuestion {
  text: string;
  category: QuestionCategory;
  options: [string, string, string, string];
  correctIndex: number;
  correctText: string;
  explanation: string;
}

const EMPTY_DRAFT: DraftQuestion = {
  text: '',
  category: 'general',
  options: ['', '', '', ''],
  correctIndex: 0,
  correctText: "",
  explanation: '',
};

export function QuestionManager({
  roomCode,
  categories,
  questions,
  disabled = false,
}: QuestionManagerProps) {
  const [filterCat, setFilterCat] = useState<'all' | QuestionCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<DraftQuestion>({
    ...EMPTY_DRAFT,
    category: categories[0] || 'general',
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const filtered =
    filterCat === 'all' ? questions : questions.filter((q) => q.category === filterCat);

  const openNewForm = () => {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, category: categories[0] || 'general' });
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (q: HostQuestionWithKey) => {
    setEditingId(q.questionId);
    setDraft({
      text: q.text,
      category: q.category,
      options: q.options.length ? [...q.options] as [string, string, string, string] : ["", "", "", ""],
      correctIndex: q.correctIndex,
      correctText: q.correctText || "",
      explanation: q.explanation,
    });
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.text.trim().length < BLUEPRINT_LIMITS.QUESTION_TEXT_MIN) {
      setFormError('اكتب نص السؤال (4 أحرف على الأقل).');
      return;
    }
    if (draft.correctIndex >= 0 && draft.options.some((opt) => opt.trim().length === 0)) {
      setFormError('يرجى تعبئة الخيارات الأربعة كاملة.');
      return;
    }

    if (draft.correctIndex === -1 && !draft.correctText.trim()) { setFormError('اكتب الإجابة الصحيحة.'); return; }
    setBusy(true);
    setFormError('');
    try {
      if (editingId) {
        const existing = questions.find((q) => q.questionId === editingId);
        await updateQuestionInRoom(roomCode, editingId, draft, existing?.orderIndex ?? 0);
        setNotice('تم تحديث السؤال بنجاح.');
      } else {
        await addQuestionToRoom(roomCode, draft, questions.length);
        setNotice('تمت إضافة السؤال إلى المسابقة.');
      }
      setShowForm(false);
      setEditingId(null);
      setTimeout(() => setNotice(''), 2500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر حفظ السؤال.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (qid: string) => {
    setBusy(true);
    try {
      await deleteQuestionFromRoom(roomCode, qid, questions.length - 1);
      setNotice('تم حذف السؤال.');
      setTimeout(() => setNotice(''), 2000);
    } catch (err) { setNotice(err instanceof Error ? err.message : 'تعذّر حذف السؤال.'); } finally {
      setBusy(false);
    }
  };

  const handleAddFromBank = async (count: number) => {
    setBusy(true);
    setFormError('');
    try {
      const added = await addBankQuestionsToRoom(roomCode, categories, count, questions);
      if (added === 0) {
        setNotice('تمت إضافة جميع أسئلة بنك الأسئلة المتاحة لهذه التصنيفات.');
      } else {
        setNotice(`تمت إضافة ${added} أسئلة جديدة من بنك ارطبون.`);
      }
      setTimeout(() => setNotice(''), 3000);
    } catch (err) { setNotice(err instanceof Error ? err.message : 'تعذّر إضافة الأسئلة.'); } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE3DF] rounded-2xl overflow-hidden">
      {/* Header & actions */}
      <div className="px-5 py-4 border-b border-[#E7ECE9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base text-[#111C18]">
            أسئلة المسابقة
          </h3>
          <p className="text-xs text-[#52635C] mt-0.5 tabular">
            {questions.length} سؤال جاهز · الإجابة الصحيحة مخفية عن المشاركين حتى تكشفها
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || disabled}
            onClick={() => handleAddFromBank(5)}
            className="press-settle inline-flex items-center gap-1.5 bg-[#F4F6F4] hover:bg-[#E7F1ED] text-[#111C18] border border-[#DCE3DF] text-xs font-semibold px-3.5 py-2 rounded-xl min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Shuffle className="w-3.5 h-3.5" />
            أضف 5 من البنك
          </button>
          <button
            type="button"
            disabled={busy || disabled}
            onClick={openNewForm}
            className="press-settle inline-flex items-center gap-1.5 bg-[#0D473A] hover:bg-[#0B3B2E] text-white text-xs font-semibold px-3.5 py-2 rounded-xl min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            سؤال جديد
          </button>
        </div>
      </div>

      {/* Interactive category filter tabs */}
      <div className="px-5 py-3 border-b border-[#EEF2F0] flex flex-wrap items-center justify-between gap-2 bg-[#FAFBF9]">
        <div className="flex items-center gap-1 p-1 bg-[#EAEFED] rounded-lg">
          {(['all', 'religious', 'cultural', 'general'] as const).map((cat) => {
            const isActive = filterCat === cat;
            const label = cat === 'all' ? 'الكل' : CATEGORY_META[cat].shortLabel;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0B3B2E] shadow-xs'
                    : 'text-[#52635C] hover:text-[#111C18]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {notice && <span className="text-xs font-medium text-[#0B3B2E]">{notice}</span>}
      </div>

      {/* Inline Add / Edit Form */}
      {showForm && (
        <form onSubmit={handleSave} className="p-5 border-b border-[#DCE3DF] bg-[#F8FAF9] space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#111C18]">
              {editingId ? 'تعديل السؤال' : 'إضافة سؤال مخصص'}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#52635C] hover:bg-[#E7ECE9] cursor-pointer"
              aria-label="إغلاق النموذج"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#111C18] mb-1.5">نص السؤال</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.QUESTION_TEXT_MAX}
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                placeholder="مثال: ما هي عاصمة المملكة الأردنية الهاشمية؟"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111C18] mb-1.5">التصنيف</label>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as QuestionCategory })}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[44px]"
              >
                <option value="religious">دينية</option>
                <option value="cultural">ثقافية</option>
                <option value="general">عامة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2">نوع السؤال</label>
            <select value={draft.correctIndex === -1 ? 'text' : 'choice'} onChange={e => setDraft({...draft, correctIndex: e.target.value === 'text' ? -1 : 0})} className="w-full p-3 border border-[#DCE3DF] rounded-xl bg-white">
              <option value="choice">اختيار من متعدد</option><option value="text">إجابة كتابية</option>
            </select>
          </div>
          {draft.correctIndex === -1 ? <div>
            <label className="block text-xs font-semibold mb-2">الإجابة الصحيحة</label>
            <input value={draft.correctText} maxLength={120} onChange={e => setDraft({...draft, correctText:e.target.value})} className="w-full p-3 border border-[#DCE3DF] rounded-xl bg-white" placeholder="الإجابة التي يحصل المشارك عند مطابقتها على نقطة"/>
          </div> : <div>
            <span className="block text-xs font-semibold text-[#111C18] mb-2">
              الخيارات الأربعة (اختر الإجابة الصحيحة)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {([0, 1, 2, 3] as const).map((idx) => {
                const isCorrect = draft.correctIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 p-2 rounded-xl border transition-colors ${
                      isCorrect
                        ? 'bg-[#E7F1ED] border-[#0D473A]'
                        : 'bg-white border-[#DCE3DF]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, correctIndex: idx })}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-sm shrink-0 cursor-pointer ${
                        isCorrect
                          ? 'bg-[#0D473A] text-white'
                          : 'bg-[#F4F6F4] text-[#52635C] hover:bg-[#E7ECE9]'
                      }`}
                      title="تحديد كإجابة صحيحة"
                      aria-label={`تحديد الخيار ${OPTION_LETTERS[idx]} كإجابة صحيحة`}
                    >
                      {isCorrect ? <Check className="w-4 h-4" /> : OPTION_LETTERS[idx]}
                    </button>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.OPTION_MAX}
                      value={draft.options[idx]}
                      onChange={(e) => {
                        const next = [...draft.options] as [string, string, string, string];
                        next[idx] = e.target.value;
                        setDraft({ ...draft, options: next });
                      }}
                      placeholder={`الخيار ${OPTION_LETTERS[idx]}`}
                      className="w-full bg-transparent text-sm focus:outline-none min-h-[36px]"
                    />
                  </div>
                );
              })}
            </div>
          </div>}

          <div>
            <label className="block text-xs font-semibold text-[#111C18] mb-1.5">
              معلومة أو شرح بعد الكشف (اختياري)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.EXPLANATION_MAX}
              value={draft.explanation}
              onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
              placeholder="تظهر للمشاركين بعد كشف الإجابة الصحيحة"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE3DF] rounded-xl focus:outline-none focus:border-[#0D473A] min-h-[44px]"
            />
          </div>

          {formError && <p className="text-xs font-medium text-[#B91C1C]">{formError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 text-sm font-semibold text-[#52635C] hover:text-[#111C18] rounded-xl min-h-[44px] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="press-settle px-5 py-2.5 text-sm font-semibold bg-[#0D473A] hover:bg-[#0B3B2E] text-white rounded-xl min-h-[44px] cursor-pointer disabled:opacity-50"
            >
              {busy ? 'جاري الحفظ...' : editingId ? 'حفظ التعديل' : 'إضافة السؤال'}
            </button>
          </div>
        </form>
      )}

      {/* Question List */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#52635C]">
          لا توجد أسئلة في هذا التصنيف حالياً. اضغط «أضف 5 من البنك» أو «سؤال جديد».
        </div>
      ) : (
        <ul className="divide-y divide-[#EEF2F0] max-h-[440px] overflow-y-auto">
          {filtered.map((q, idx) => (
            <li key={q.questionId} className="px-5 py-4 flex items-start gap-3.5">
              <span className="font-mono text-xs font-semibold text-[#52635C] pt-1 w-6 shrink-0 tabular">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm text-[#111C18] leading-snug">{q.text}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52635C] mt-1.5">
                  <span className={`font-medium ${CATEGORY_META[q.category].colorClass}`}>
                    {CATEGORY_META[q.category].shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    الصحيحة:{' '}
                    <strong className="text-[#0B3B2E]">
                      {q.correctIndex === -1 ? q.correctText : q.options[q.correctIndex] || '—'}
                    </strong>
                  </span>
                </div>
              </div>
              {!disabled && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditForm(q)}
                    aria-label="تعديل السؤال"
                    className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[#52635C] hover:text-[#0B3B2E] hover:bg-[#E7F1ED] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(q.questionId)}
                    aria-label="حذف السؤال"
                    className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[#52635C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
