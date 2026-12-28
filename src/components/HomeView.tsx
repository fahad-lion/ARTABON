import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  Globe,
  Landmark,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_META,
  type GameDoc,
} from '../types/game';

interface HomeViewProps {
  user: User | null;
  authReady: boolean;
  hostGames: GameDoc[];
  loadingGames: boolean;
  onCreateClick: () => void;
  onJoinCode: (code: string) => void;
  onOpenHostRoom: (code: string) => void;
  onDeleteRoom: (code: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  authError?: string;
}

const STATUS_LABELS: Record<GameDoc['status'], string> = {
  waiting: 'بانتظار البدء',
  question_open: 'جارية الآن',
  question_reveal: 'عرض الإجابة',
  finished: 'منتهية',
};

const HERO_IMAGE = '/src/assets/images/artabon_hero_majlis_1798406031244.jpg';

export function HomeView({
  user,
  authReady,
  hostGames,
  loadingGames,
  onCreateClick,
  onJoinCode,
  onOpenHostRoom,
  onDeleteRoom,
  onSignIn,
  onSignOut,
  authError,
}: HomeViewProps) {
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!BLUEPRINT_LIMITS.ROOM_CODE_PATTERN.test(cleaned)) {
      setJoinError('أدخل رمز الغرفة المكوّن من 6 أحرف أو أرقام.');
      return;
    }
    setJoinError('');
    onJoinCode(cleaned);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F4] flex flex-col">
      {/* Top Bar Contract: 3 zones (BrandMark — concise nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 bg-[#F4F6F4]/92 backdrop-blur-md border-b border-[#DCE3DF] pt-safe">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="shrink-0">
            <BrandMark size="md" showLatin />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52635C]">
            <a href="#categories" className="hover:text-[#0B3B2E] transition-colors whitespace-nowrap shrink-0">
              التصنيفات
            </a>
            <a href="#how-it-works" className="hover:text-[#0B3B2E] transition-colors whitespace-nowrap shrink-0">
              طريقة اللعب
            </a>
            {user && (
              <a href="#my-games" className="hover:text-[#0B3B2E] transition-colors whitespace-nowrap shrink-0">
                مسابقاتي
              </a>
            )}
          </nav>

          <button
            type="button"
            onClick={onCreateClick}
            className="press-settle inline-flex items-center justify-center gap-2 bg-[#0D473A] hover:bg-[#0B3B2E] text-white text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء لعبة</span>
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-5 pt-8 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Copy & Primary Actions */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#8F6508] mb-3">
                منصة مسابقات مباشرة · دينية · ثقافية · عامة
              </p>
              <h1
                className="font-display font-extrabold text-[#111C18] leading-[1.2] tracking-tight mb-5"
                style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.35rem)', textWrap: 'balance' }}
              >
                اجمع الأهل والأصدقاء في مسابقة مباشرة باسم ارطبون
              </h1>
              <p className="text-base text-[#52635C] leading-[1.75] max-w-xl mb-8">
                أنشئ غرفة مسابقات خلال ثوانٍ وأرسل الرابط لجميع المشاركين. يدخلون بأسمائهم مباشرة دون تحميل أي تطبيق، وأنت وحدك تتحكم بالبدء والأسئلة والنتائج مع ترتيب نقاط لحظي.
              </p>

              {/* Host Primary CTA */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-7">
                <button
                  type="button"
                  onClick={onCreateClick}
                  className="press-settle inline-flex items-center justify-center gap-2.5 bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-display font-bold text-base px-7 py-3.5 rounded-xl min-h-[52px] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  إنشاء لعبة جديدة (مضيف)
                </button>

                {authReady && user && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="press-settle inline-flex items-center justify-center gap-2 bg-white hover:bg-[#E7ECE9] text-[#52635C] border border-[#DCE3DF] text-sm font-semibold px-4 py-3.5 rounded-xl min-h-[52px] whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    خروج
                  </button>
                )}
              </div>

              {authError && (
                <p className="text-sm font-medium text-[#B91C1C] mb-4">{authError}</p>
              )}

              {/* Join by Room Code form */}
              <div className="border-t border-[#DCE3DF] pt-6 max-w-md">
                <form onSubmit={handleJoinSubmit} className="space-y-2">
                  <label htmlFor="room-code-input" className="block text-xs font-semibold text-[#111C18]">
                    لديك رمز مسابقة؟ انضم كمشارك
                  </label>
                  <div className="flex items-stretch gap-2">
                    <input
                      id="room-code-input"
                      type="text"
                      dir="ltr"
                      maxLength={6}
                      value={joinInput}
                      onChange={(e) => {
                        setJoinInput(e.target.value.toUpperCase());
                        if (joinError) setJoinError('');
                      }}
                      placeholder="AB7K2M"
                      className="flex-1 bg-white border border-[#DCE3DF] rounded-xl px-4 py-2.5 font-mono text-base font-semibold tracking-[0.18em] text-center uppercase text-[#0B3B2E] focus:outline-none focus:border-[#0D473A] min-h-[48px]"
                    />
                    <button
                      type="submit"
                      className="press-settle inline-flex items-center justify-center gap-1.5 bg-[#111C18] hover:bg-[#0B3B2E] text-white text-sm font-semibold px-5 py-2.5 rounded-xl min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      دخول
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  </div>
                  {joinError && <p className="text-xs font-medium text-[#B91C1C]">{joinError}</p>}
                </form>
              </div>
            </div>

            {/* Majlis Editorial Image */}
            <div className="lg:col-span-6 relative rounded-3xl overflow-hidden bg-[#0B3B2E] min-h-[260px] lg:min-h-[440px]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="مجلس عربي عصري مهيأ لأمسية مسابقات ارطبون"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
                />
              ) : (
                <div className="w-full h-full majlis-pattern flex items-center justify-center p-10">
                  <BrandMark size="lg" tone="light" showLatin />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#08241C]/85 via-[#08241C]/20 to-transparent flex items-end p-6 sm:p-8">
                <div className="text-white">
                  <p className="text-xs text-[#E7D49A] font-medium mb-1">
                    كل إجابة صحيحة = نقطة واحدة
                  </p>
                  <p className="font-display font-bold text-lg sm:text-xl leading-snug">
                    يعمل بسلاسة على الآيفون والأندرويد والكمبيوتر
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Host Saved Games Dashboard (only visible when signed in) */}
        {authReady && user && (
          <section id="my-games" className="max-w-6xl mx-auto px-5 pb-14">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display font-bold text-2xl text-[#111C18]">
                  مسابقاتي
                </h2>
                <p className="text-sm text-[#52635C] mt-1">
                  مرحباً {user.displayName || user.email} · يمكنك استكمال أي مسابقة أو إعادة تشغيلها
                </p>
              </div>
              <button
                type="button"
                onClick={onCreateClick}
                className="press-settle inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3B2E] hover:underline cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                مسابقة جديدة
              </button>
            </div>

            {loadingGames ? (
              <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6 text-sm text-[#52635C]">
                جاري تحميل مسابقاتك المحفوظة...
              </div>
            ) : hostGames.length === 0 ? (
              <div className="bg-white border border-[#DCE3DF] rounded-2xl p-8 text-center">
                <p className="text-sm text-[#52635C] mb-4">لم تنشئ أي مسابقة بعد.</p>
                <button
                  type="button"
                  onClick={onCreateClick}
                  className="press-settle bg-[#0D473A] hover:bg-[#0B3B2E] text-white text-sm font-semibold px-5 py-2.5 rounded-xl min-h-[44px] cursor-pointer"
                >
                  إنشاء أول مسابقة
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {hostGames.map((g) => (
                  <div
                    key={g.roomCode}
                    className="bg-white border border-[#DCE3DF] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#52635C] mb-2">
                        <span className="font-mono font-semibold text-[#0B3B2E]" dir="ltr">
                          {g.roomCode}
                        </span>
                        <span>{STATUS_LABELS[g.status]}</span>
                      </div>
                      <h3 className="font-display font-bold text-base text-[#111C18] truncate">
                        {g.title}
                      </h3>
                      <p className="text-xs text-[#52635C] mt-1 tabular">
                        {g.totalQuestions} سؤال · الجولة {g.roundNumber}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#EEF2F0]">
                      {confirmDeleteCode === g.roomCode ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteCode(null);
                              onDeleteRoom(g.roomCode);
                            }}
                            className="press-settle flex-1 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold py-2.5 rounded-xl min-h-[42px] cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCode(null)}
                            className="press-settle px-4 bg-[#F4F6F4] hover:bg-[#E7ECE9] text-[#52635C] text-xs font-semibold py-2.5 rounded-xl min-h-[42px] cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenHostRoom(g.roomCode)}
                            className="press-settle flex-1 bg-[#E7F1ED] hover:bg-[#0D473A] hover:text-white text-[#0B3B2E] text-sm font-semibold py-2.5 rounded-xl min-h-[42px] transition-colors cursor-pointer"
                          >
                            إدارة المسابقة
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCode(g.roomCode)}
                            aria-label={`حذف ${g.title}`}
                            className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Categories Section */}
        <section id="categories" className="max-w-6xl mx-auto px-5 py-12 border-t border-[#DCE3DF]">
          <div className="mb-8">
            <h2 className="font-display font-bold text-2xl text-[#111C18]">
              ثلاثة مجالات معرفية متجددة
            </h2>
            <p className="text-sm text-[#52635C] mt-1">
              66 سؤالاً عربياً جاهزاً في البنك مع إمكانية إضافة وتعديل أسئلتك الخاصة داخل كل غرفة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6">
              <Landmark className="w-6 h-6 text-[#0B3B2E] mb-4" aria-hidden="true" />
              <h3 className="font-display font-bold text-lg text-[#111C18] mb-2">
                {CATEGORY_META.religious.label}
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                {CATEGORY_META.religious.description}
              </p>
            </div>

            <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6">
              <BookOpen className="w-6 h-6 text-[#B8860B] mb-4" aria-hidden="true" />
              <h3 className="font-display font-bold text-lg text-[#111C18] mb-2">
                {CATEGORY_META.cultural.label}
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                {CATEGORY_META.cultural.description}
              </p>
            </div>

            <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6">
              <Globe className="w-6 h-6 text-[#1E3A5F] mb-4" aria-hidden="true" />
              <h3 className="font-display font-bold text-lg text-[#111C18] mb-2">
                {CATEGORY_META.general.label}
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                {CATEGORY_META.general.description}
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-5 py-12 border-t border-[#DCE3DF]">
          <h2 className="font-display font-bold text-2xl text-[#111C18] mb-8">
            كيف تعمل المسابقة؟
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <span className="font-mono text-sm font-semibold text-[#8F6508] block mb-2">01</span>
              <h3 className="font-display font-bold text-base text-[#111C18] mb-1.5">
                المضيف ينشئ الغرفة
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                اختر التصنيفات وعدد الأسئلة والمؤقت، ثم عدّل الأسئلة أو أضف أسئلتك الخاصة كما تريد.
              </p>
            </div>

            <div>
              <span className="font-mono text-sm font-semibold text-[#8F6508] block mb-2">02</span>
              <h3 className="font-display font-bold text-base text-[#111C18] mb-1.5">
                الجميع يدخلون بالرابط
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                يفتح المشاركون الرابط على الآيفون أو الأندرويد ويكتبون أسماءهم فقط دون أي تسجيل.
              </p>
            </div>

            <div>
              <span className="font-mono text-sm font-semibold text-[#8F6508] block mb-2">03</span>
              <h3 className="font-display font-bold text-base text-[#111C18] mb-1.5">
                نقطة لكل إجابة صحيحة
              </h3>
              <p className="text-sm text-[#52635C] leading-relaxed">
                تبدأ اللعبة بضغطة المضيف فقط، وتُحتسب نقطة واحدة لكل إجابة صحيحة مع ترتيب فوري للجميع.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#DCE3DF] bg-white py-6 px-5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#52635C]">
          <div className="flex items-center gap-3">
            <BrandMark size="sm" />
            <span>·</span>
            <span>مسابقات الأهل والأصدقاء المباشرة</span>
          </div>
          {!user && authReady && (
            <button
              type="button"
              onClick={onSignIn}
              className="font-semibold text-[#0B3B2E] hover:underline cursor-pointer"
            >
              دخول المضيف بحساب Google
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
