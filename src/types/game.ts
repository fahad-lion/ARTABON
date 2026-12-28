import type { Timestamp } from 'firebase/firestore';

export type QuestionCategory = 'religious' | 'cultural' | 'general';

export type GameStatus = 'waiting' | 'question_open' | 'question_reveal' | 'finished';

export type AvatarColor =
  | 'emerald'
  | 'gold'
  | 'navy'
  | 'teal'
  | 'slate'
  | 'amber'
  | 'burgundy';

export const BLUEPRINT_LIMITS = {
  ROOM_CODE_PATTERN: /^[A-Z0-9]{6}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  TITLE_MIN: 2,
  TITLE_MAX: 80,
  HOST_NAME_MAX: 50,
  QUESTION_TEXT_MIN: 4,
  QUESTION_TEXT_MAX: 260,
  OPTION_MAX: 120,
  EXPLANATION_MAX: 300,
  PARTICIPANT_NAME_MIN: 1,
  PARTICIPANT_NAME_MAX: 30,
  TIMER_OPTIONS: [0, 15, 20, 30, 45, 60] as const,
  MAX_QUESTIONS: 100,
} as const;

export const CATEGORY_META: Record<
  QuestionCategory,
  { label: string; shortLabel: string; description: string; colorClass: string }
> = {
  religious: {
    label: 'أسئلة دينية',
    shortLabel: 'دينية',
    description: 'القرآن الكريم، السيرة النبوية، الفقه والثقافة الإسلامية.',
    colorClass: 'text-[#0B3B2E]',
  },
  cultural: {
    label: 'أسئلة ثقافية',
    shortLabel: 'ثقافية',
    description: 'التاريخ العربي، الأدب، الجغرافيا والتراث الأصيل.',
    colorClass: 'text-[#8F6508]',
  },
  general: {
    label: 'معلومات عامة',
    shortLabel: 'عامة',
    description: 'العلوم، العالم الحديث، الرياضة والذكاء العام.',
    colorClass: 'text-[#1E3A5F]',
  },
};

export const AVATAR_COLORS: { id: AvatarColor; label: string; bg: string; text: string }[] = [
  { id: 'emerald', label: 'زمردي', bg: 'bg-[#0D473A]', text: 'text-white' },
  { id: 'gold', label: 'ذهبي', bg: 'bg-[#B8860B]', text: 'text-white' },
  { id: 'navy', label: 'كحلي', bg: 'bg-[#1D3557]', text: 'text-white' },
  { id: 'teal', label: 'فيروزي', bg: 'bg-[#155E63]', text: 'text-white' },
  { id: 'slate', label: 'رمادي داكن', bg: 'bg-[#334155]', text: 'text-white' },
  { id: 'amber', label: 'عنبر', bg: 'bg-[#9A5B13]', text: 'text-white' },
  { id: 'burgundy', label: 'عنّابي', bg: 'bg-[#6B2737]', text: 'text-white' },
];

export const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'] as const;

export interface GameDoc {
  roomCode: string;
  title: string;
  hostUid: string;
  hostName: string;
  status: GameStatus;
  categories: QuestionCategory[];
  timerSeconds: number;
  allowLateJoin: boolean;
  totalQuestions: number;
  currentQuestionIndex: number;
  currentQuestionId: string;
  questionStartedAtMs: number;
  revealedCorrectIndex: number;
  revealedExplanation: string;
  lastGradedQuestionId: string;
  lastOptionCounts: [number, number, number, number];
  lastRoundTotalAnswers: number;
  lastRoundCorrectCount: number;
  roundNumber: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface QuestionDoc {
  questionId: string;
  text: string;
  category: QuestionCategory;
  options: [string, string, string, string] | [];
  orderIndex: number;
  createdAt: Timestamp | null;
}

export interface QuestionKeyDoc {
  questionId: string;
  correctIndex: number;
  correctText?: string;
  explanation: string;
  createdAt: Timestamp | null;
}

export interface HostQuestionWithKey extends QuestionDoc {
  correctIndex: number;
  correctText?: string;
  explanation: string;
}

export interface ParticipantDoc {
  participantId: string;
  name: string;
  avatarColor: AvatarColor;
  score: number;
  correctCount: number;
  answeredCount: number;
  lastAnswerCorrect: boolean;
  joinedAt: Timestamp | null;
}

export interface AnswerDoc {
  answerId: string;
  questionId: string;
  participantId: string;
  selectedIndex: number;
  answerText?: string;
  roundNumber: number;
  submittedAt: Timestamp | null;
}

export interface QuestionBankItem {
  id: string;
  text: string;
  category: QuestionCategory;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export function getAvatarClasses(color: AvatarColor): { bg: string; text: string } {
  const found = AVATAR_COLORS.find((c) => c.id === color);
  return found ? { bg: found.bg, text: found.text } : { bg: 'bg-[#0D473A]', text: 'text-white' };
}
