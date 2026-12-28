import { Check, Minus, Trophy, UserX } from 'lucide-react';
import { getAvatarClasses, type ParticipantDoc } from '../types/game';

interface LeaderboardProps {
  participants: ParticipantDoc[];
  currentParticipantId?: string | null;
  showRoundBadge?: boolean;
  canRemove?: boolean;
  onRemoveParticipant?: (participantId: string) => void;
  title?: string;
}

export function sortParticipants(list: ParticipantDoc[]): ParticipantDoc[] {
  return [...list].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.name.localeCompare(b.name, 'ar');
  });
}

export function Leaderboard({
  participants,
  currentParticipantId,
  showRoundBadge = false,
  canRemove = false,
  onRemoveParticipant,
  title = 'الترتيب المباشر',
}: LeaderboardProps) {
  const sorted = sortParticipants(participants);

  if (sorted.length === 0) {
    return (
      <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6 text-center">
        <h3 className="font-display font-bold text-base text-[#111C18] mb-1.5">{title}</h3>
        <p className="text-sm text-[#52635C]">لا يوجد مشاركون بعد. شارك الرابط ليبدأ الأهل والأصدقاء بالانضمام.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#DCE3DF] rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7ECE9]">
        <h3 className="font-display font-bold text-base text-[#111C18]">{title}</h3>
        <span className="text-xs text-[#52635C] tabular">
          {sorted.length} {sorted.length === 1 ? 'مشارك' : 'مشاركين'}
        </span>
      </div>

      <ul className="divide-y divide-[#EEF2F0]">
        {sorted.map((p, idx) => {
          const rank = idx + 1;
          const isMe = currentParticipantId === p.participantId;
          const avatar = getAvatarClasses(p.avatarColor);
          const initial = p.name.trim().charAt(0) || '؟';

          return (
            <li
              key={p.participantId}
              className={`flex items-center gap-3.5 px-5 py-3.5 transition-colors ${
                isMe ? 'bg-[#E7F1ED]/70' : 'bg-white'
              }`}
            >
              {/* Rank number */}
              <div className="w-7 text-center shrink-0">
                {rank === 1 && p.score > 0 ? (
                  <Trophy className="w-4 h-4 text-[#B8860B] mx-auto" aria-label="المركز الأول" />
                ) : (
                  <span className="font-mono text-sm font-semibold text-[#52635C] tabular">
                    {rank}
                  </span>
                )}
              </div>

              {/* Avatar initial */}
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-sm shrink-0 ${avatar.bg} ${avatar.text}`}
                aria-hidden="true"
              >
                {initial}
              </div>

              {/* Name & subtle meta */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-sm text-[#111C18] truncate">
                    {p.name}
                  </span>
                  {isMe && (
                    <span className="text-xs text-[#0B3B2E] font-medium shrink-0">· أنت</span>
                  )}
                </div>
                <div className="text-xs text-[#52635C] flex items-center gap-1.5 mt-0.5 tabular">
                  <span>{p.correctCount} صحيحة</span>
                  {showRoundBadge && (
                    <>
                      <span aria-hidden="true">·</span>
                      {p.lastAnswerCorrect ? (
                        <span className="inline-flex items-center gap-0.5 text-[#0B3B2E] font-medium">
                          <Check className="w-3.5 h-3.5" />
                          +1
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[#64748B]">
                          <Minus className="w-3 h-3" />
                          0
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Score */}
              <div className="text-left shrink-0 pl-1">
                <span className="font-display font-bold text-lg text-[#0B3B2E] tabular">
                  {p.score}
                </span>
                <span className="text-xs text-[#52635C] mr-1">نقطة</span>
              </div>

              {/* Optional host kick button */}
              {canRemove && onRemoveParticipant && (
                <button
                  type="button"
                  onClick={() => onRemoveParticipant(p.participantId)}
                  title={`إزالة ${p.name}`}
                  aria-label={`إزالة ${p.name}`}
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors shrink-0 cursor-pointer"
                >
                  <UserX className="w-4 h-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
