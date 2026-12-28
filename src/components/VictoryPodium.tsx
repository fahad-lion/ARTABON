import { useState } from 'react';
import { Plus, RotateCcw, Trophy } from 'lucide-react';
import { Leaderboard, sortParticipants } from './Leaderboard';
import { getAvatarClasses, type ParticipantDoc } from '../types/game';

interface VictoryPodiumProps {
  title: string;
  participants: ParticipantDoc[];
  currentParticipantId?: string | null;
  isHost: boolean;
  onReplay?: () => void;
  onCreateNew?: () => void;
  onBackHome: () => void;
  busy?: boolean;
}

const TROPHY_IMAGE = '/src/assets/images/artabon_trophy_gold_1798406032020.jpg';

export function VictoryPodium({
  title,
  participants,
  currentParticipantId,
  isHost,
  onReplay,
  onCreateNew,
  onBackHome,
  busy = false,
}: VictoryPodiumProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const sorted = sortParticipants(participants);
  const winner = sorted[0];
  const top3 = sorted.slice(0, 3);
  const myRank = currentParticipantId
    ? sorted.findIndex((p) => p.participantId === currentParticipantId) + 1
    : 0;
  const me = currentParticipantId
    ? sorted.find((p) => p.participantId === currentParticipantId)
    : undefined;

  return (
    <div className="space-y-6 animate-enter">
      {/* Winner Hero Card */}
      <div className="bg-[#0B3B2E] text-white rounded-3xl overflow-hidden border border-[#145C4B]">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 relative bg-[#082920] min-h-[220px] flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={TROPHY_IMAGE}
                alt="كأس ارطبون الذهبي"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover md:absolute md:inset-0"
              />
            ) : (
              <Trophy className="w-20 h-20 text-[#D4A12A]" />
            )}
          </div>

          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#E7D49A] mb-2">
              انتهت مسابقة {title}
            </p>
            {winner ? (
              <>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl leading-tight mb-2">
                  {winner.name}
                </h2>
                <p className="text-base text-[#DCEBE5] mb-5 tabular">
                  المركز الأول برصيد <strong className="text-[#FBF4E0]">{winner.score}</strong>{' '}
                  {winner.score === 1 ? 'نقطة' : 'نقاط'} · {winner.correctCount} إجابات صحيحة
                </p>
              </>
            ) : (
              <h2 className="font-display font-bold text-2xl mb-4">
                اكتملت المسابقة
              </h2>
            )}

            {me && myRank > 0 && (
              <div className="text-sm text-[#E7D49A] pt-4 border-t border-white/15 mb-5 tabular">
                ترتيبك النهائي: المركز <strong>{myRank}</strong> برصيد <strong>{me.score}</strong> نقطة
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {isHost && onReplay && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onReplay}
                  className="press-settle inline-flex items-center justify-center gap-2 bg-[#D4A12A] hover:bg-[#C19122] text-[#111C18] font-display font-bold text-sm px-5 py-3 rounded-xl min-h-[48px] cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" />
                  إعادة اللعبة
                </button>
              )}

              {isHost && onCreateNew && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onCreateNew}
                  className="press-settle inline-flex items-center justify-center gap-2 bg-white hover:bg-[#E7F1ED] text-[#0B3B2E] font-semibold text-sm px-5 py-3 rounded-xl min-h-[48px] cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  مسابقة جديدة
                </button>
              )}

              <button
                type="button"
                onClick={onBackHome}
                className="press-settle inline-flex items-center justify-center bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-5 py-3 rounded-xl min-h-[48px] cursor-pointer"
              >
                الصفحة الرئيسية
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Top 3 Summary Strip */}
      {top3.length >= 2 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {top3.map((p, idx) => {
            const avatar = getAvatarClasses(p.avatarColor);
            const rankLabels = ['المركز الأول', 'المركز الثاني', 'المركز الثالث'];
            return (
              <div
                key={p.participantId}
                className="bg-white border border-[#DCE3DF] rounded-2xl p-5 flex items-center gap-4"
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-display font-bold text-lg shrink-0 ${avatar.bg} ${avatar.text}`}
                >
                  {p.name.trim().charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#8F6508]">{rankLabels[idx]}</p>
                  <p className="font-display font-bold text-base text-[#111C18] truncate">{p.name}</p>
                  <p className="text-xs text-[#52635C] tabular mt-0.5">{p.score} نقطة</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full final standings */}
      <Leaderboard participants={participants} currentParticipantId={currentParticipantId} title="النتائج النهائية الكاملة" />
    </div>
  );
}
