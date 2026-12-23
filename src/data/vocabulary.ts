export type VocabId =
  | 'santa-claus'
  | 'christmas-tree'
  | 'christmas-cake'
  | 'christmas-candle'
  | 'christmas-bell'
  | 'christmas-cookies';

export interface VocabItem {
  id: VocabId;
  word: string;
  zh: string;
  phonetic: string;
  sentencePrefix: "It's" | "They're";
  sentence: string;
  syllables: string;
  imageUrl: string;
  accentHex: string;
}

/**
 * 6 fixed vocabulary cards.
 * Every round in the 3-5 minute quiz video ALWAYS uses these exact imageUrl assets
 * so students build reliable visual-word memory ("图只用一样的固定 别变来变去").
 */
export const FIXED_VOCABULARY: readonly VocabItem[] = [
  {
    id: 'santa-claus',
    word: 'Santa Claus',
    zh: '圣诞老人',
    phonetic: '/ˈsæntə klɔːz/',
    sentencePrefix: "It's",
    sentence: "It's Santa Claus!",
    syllables: 'San · ta  Claus',
    imageUrl: '/src/assets/images/vocab_santa_claus_1798014101454.jpg',
    accentHex: '#C0292D',
  },
  {
    id: 'christmas-tree',
    word: 'Christmas tree',
    zh: '圣诞树',
    phonetic: '/ˈkrɪsməs triː/',
    sentencePrefix: "It's",
    sentence: "It's a Christmas tree!",
    syllables: 'Christ · mas  tree',
    imageUrl: '/src/assets/images/vocab_christmas_tree_1798014104745.jpg',
    accentHex: '#1B5E42',
  },
  {
    id: 'christmas-cake',
    word: 'Christmas cake',
    zh: '圣诞蛋糕',
    phonetic: '/ˈkrɪsməs keɪk/',
    sentencePrefix: "It's",
    sentence: "It's a Christmas cake!",
    syllables: 'Christ · mas  cake',
    imageUrl: '/src/assets/images/vocab_christmas_cake_1798014102411.jpg',
    accentHex: '#C0292D',
  },
  {
    id: 'christmas-candle',
    word: 'Christmas candle',
    zh: '圣诞蜡烛',
    phonetic: '/ˈkrɪsməs ˈkændl/',
    sentencePrefix: "It's",
    sentence: "It's a Christmas candle!",
    syllables: 'Christ · mas  can · dle',
    imageUrl: '/src/assets/images/vocab_christmas_candle_1798014102100.jpg',
    accentHex: '#B94722',
  },
  {
    id: 'christmas-bell',
    word: 'Christmas bell',
    zh: '圣诞铃铛',
    phonetic: '/ˈkrɪsməs bel/',
    sentencePrefix: "It's",
    sentence: "It's a Christmas bell!",
    syllables: 'Christ · mas  bell',
    imageUrl: '/src/assets/images/vocab_christmas_bell_1798014102781.jpg',
    accentHex: '#B8860B',
  },
  {
    id: 'christmas-cookies',
    word: 'Christmas cookies',
    zh: '圣诞曲奇饼干',
    phonetic: '/ˈkrɪsməs ˈkʊkiz/',
    sentencePrefix: "They're",
    sentence: "They're Christmas cookies!",
    syllables: 'Christ · mas  cook · ies',
    imageUrl: '/src/assets/images/vocab_christmas_cookies_1798014101602.jpg',
    accentHex: '#9C5C24',
  },
] as const;

export interface QuizRound {
  roundIndex: number;
  vocab: VocabItem;
  startSec: number;
  questionDurationSec: number;
  answerDurationSec: number;
  totalDurationSec: number;
}

export interface QuizSettings {
  targetMinutes: number; // 3 to 5 minutes
  countdownSec: number; // default 10s
  answerHoldSec: number; // default 4.5s -> 5s
  introSec: number; // small transition pause per round included in countdown flow
  voiceEnabled: boolean;
  sfxEnabled: boolean;
  showChinese: boolean;
  showPhonetic: boolean;
  readSentence: boolean;
  speechRate: number;
  enabledIds: VocabId[];
}

export const DEFAULT_SETTINGS: QuizSettings = {
  targetMinutes: 4,
  countdownSec: 10,
  answerHoldSec: 4,
  introSec: 1,
  voiceEnabled: true,
  sfxEnabled: true,
  showChinese: true,
  showPhonetic: true,
  readSentence: true,
  speechRate: 0.88,
  enabledIds: FIXED_VOCABULARY.map((item) => item.id),
};

export const QUESTION_PROMPT_LEAD_SEC = 1; // "What's this?" clear pause before 10s visual countdown ticks down

/**
 * Generates a balanced, randomized playlist for a 3-5 minute quiz video.
 * Guarantees:
 * - Every enabled word appears equally (within +/-1 count).
 * - Never repeats the exact same word back-to-back across batches (when >= 2 words enabled).
 * - Total runtime lands right inside the teacher's chosen 3-5 minute window.
 */
export function buildQuizQueue(
  enabledIds: VocabId[],
  targetMinutes: number,
  countdownSec: number,
  answerHoldSec: number
): QuizRound[] {
  const pool = FIXED_VOCABULARY.filter((item) => enabledIds.includes(item.id));
  const activePool = pool.length > 0 ? pool : [...FIXED_VOCABULARY];

  const questionDurationSec = QUESTION_PROMPT_LEAD_SEC + countdownSec;
  const perRoundSec = questionDurationSec + answerHoldSec;
  const targetTotalSec = Math.max(180, Math.min(300, Math.round(targetMinutes * 60)));

  // Pick round count closest to targetTotalSec while staying between 3 and 5 minutes whenever possible
  let roundCount = Math.round(targetTotalSec / perRoundSec);
  const minRounds = Math.ceil(180 / perRoundSec);
  const maxRounds = Math.floor(300 / perRoundSec);
  if (minRounds <= maxRounds) {
    roundCount = Math.max(minRounds, Math.min(maxRounds, roundCount));
  }
  roundCount = Math.max(activePool.length, roundCount);

  const sequence: VocabItem[] = [];
  let lastId: VocabId | null = null;

  while (sequence.length < roundCount) {
    const batch = [...activePool];
    // Fisher-Yates shuffle
    for (let i = batch.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [batch[i], batch[j]] = [batch[j], batch[i]];
    }
    // Avoid back-to-back duplicate at batch boundary
    if (lastId && batch.length > 1 && batch[0].id === lastId) {
      const swapIdx = 1 + Math.floor(Math.random() * (batch.length - 1));
      [batch[0], batch[swapIdx]] = [batch[swapIdx], batch[0]];
    }

    for (const item of batch) {
      if (sequence.length >= roundCount) break;
      sequence.push(item);
      lastId = item.id;
    }
  }

  let cursor = 0;
  return sequence.map((vocab, index) => {
    const round: QuizRound = {
      roundIndex: index,
      vocab,
      startSec: cursor,
      questionDurationSec,
      answerDurationSec: answerHoldSec,
      totalDurationSec: perRoundSec,
    };
    cursor += perRoundSec;
    return round;
  });
}

export function formatTimeMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
