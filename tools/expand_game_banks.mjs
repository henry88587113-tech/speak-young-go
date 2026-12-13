/**
 * expand_game_banks.mjs — 일반 게임 기본 문제 확장
 *  · WORD_POOLS: 초급 +20 · 중급 +20 · 고급 +15
 *  · SENTENCES(문장 나열) +12 · FILL_BLANKS(빈칸) +12
 */
import fs from 'node:fs';

const path = 'src/lib/gameData.js';
let src = fs.readFileSync(path, 'utf8');
if (src.includes('apple2')) throw new Error('이미 확장된 파일');

const wordLine = (en, ko, emoji) => `    { en: "${en}", ko: "${ko}", emoji: "${emoji}" },`;

const beginnerExtra = [
  ['orange', '오렌지', '🍊'], ['banana2', '', ''], // placeholder 제거용
].filter((w) => w[0] !== 'banana2');

const beginner = [
  ['orange', '오렌지', '🍊'], ['grape', '포도', '🍇'], ['strawberry', '딸기', '🍓'],
  ['cake', '케이크', '🎂'], ['juice', '주스', '🧃'], ['cup', '컵', '🥤'],
  ['spoon', '숟가락', '🥄'], ['table', '탁자', '🪑'], ['chair', '의자', '💺'],
  ['door', '문', '🚪'], ['window', '창문', '🪟'], ['hat', '모자', '👒'],
  ['shoes', '신발', '👟'], ['coat', '코트', '🧥'], ['ball', '공', '⚽'],
  ['toy', '장난감', '🧸'], ['park', '공원', '🏞️'], ['store', '가게', '🏪'],
  ['hospital', '병원', '🏥'], ['river', '강', '🏞️'],
];

const intermediate = [
  ['knowledge2', '', ''], // placeholder
].filter(() => false);

const inter = [
  ['ability', '능력', '💪'], ['activity', '활동', '🏃'], ['advice', '조언', '💬'],
  ['agreement', '동의', '🤝'], ['attention', '주의', '👀'], ['balance', '균형', '⚖️'],
  ['benefit', '이익', '🎁'], ['condition', '상태', '📋'], ['culture', '문화', '🎭'],
  ['decision', '결정', '✅'], ['effort', '노력', '🔥'], ['energy', '에너지', '⚡'],
  ['future', '미래', '🔮'], ['health', '건강', '🍎'], ['journey', '여정', '🧭'],
  ['language', '언어', '🗣️'], ['method', '방법', '🛠️'], ['progress', '진전', '📈'],
  ['purpose', '목적', '🎯'], ['tradition', '전통', '🏮'],
];

const advanced = [
  ['alternative', '대안', '🔀'], ['assumption', '가정', '💭'], ['authority', '권위', '🏛️'],
  ['capability', '역량', '🧩'], ['consequence2', '', ''], // placeholder
].filter((w) => w[0] !== 'consequence2').concat([
  ['consequence', '결과', '➡️'], ['constraint', '제약', '⛓️'], ['criterion', '기준', '📏'],
  ['dimension', '차원', '📐'], ['emphasis', '강조', '❗'], ['framework', '체계', '🏗️'],
  ['implication', '함의', '🔍'], ['initiative', '주도권', '🚀'], ['innovation', '혁신', '💡'],
  ['interpretation', '해석', '📖'], ['mechanism', '작동 방식', '⚙️'], ['priority', '우선순위', '🥇'],
  ['proportion', '비율', '📊'], ['strategy', '전략', '♟️'],
]);

function insertAfterPoolBody(js, key, lines) {
  const start = js.indexOf(`  ${key}: [`);
  if (start < 0) throw new Error(`pool not found: ${key}`);
  const end = js.indexOf('\n  ],', start);
  if (end < 0) throw new Error(`pool end not found: ${key}`);
  return js.slice(0, end) + '\n' + lines.join('\n') + js.slice(end);
}

src = insertAfterPoolBody(src, 'beginner', beginner.map((w) => wordLine(...w)));
src = insertAfterPoolBody(src, 'intermediate', inter.map((w) => wordLine(...w)));
src = insertAfterPoolBody(src, 'advanced', advanced.map((w) => wordLine(...w)));

const sentenceExtra = [
  { id: 'sentenceorder_011', level: 1, words: ['I', 'like', 'to', 'draw', 'pictures'], ko: '나는 그림 그리기를 좋아한다' },
  { id: 'sentenceorder_012', level: 1, words: ['My', 'father', 'cooks', 'dinner', 'every', 'night'], ko: '아버지는 매일 저녁 요리를 하신다' },
  { id: 'sentenceorder_013', level: 1, words: ['The', 'dog', 'is', 'under', 'the', 'table'], ko: '강아지가 탁자 아래에 있다' },
  { id: 'sentenceorder_014', level: 2, words: ['We', 'visited', 'the', 'museum', 'last', 'weekend'], ko: '우리는 지난 주말에 박물관을 방문했다' },
  { id: 'sentenceorder_015', level: 2, words: ['She', 'was', 'reading', 'a', 'book', 'when', 'I', 'called'], ko: '내가 전화했을 때 그녀는 책을 읽고 있었다' },
  { id: 'sentenceorder_016', level: 2, words: ['Do', 'you', 'know', 'how', 'to', 'get', 'there'], ko: '거기 가는 방법을 아니?' },
  { id: 'sentenceorder_017', level: 3, words: ['He', 'has', 'just', 'finished', 'his', 'project'], ko: '그는 방금 프로젝트를 끝냈다' },
  { id: 'sentenceorder_018', level: 3, words: ['The', 'meeting', 'will', 'be', 'held', 'next', 'Monday'], ko: '회의는 다음 주 월요일에 열릴 것이다' },
  { id: 'sentenceorder_019', level: 3, words: ['I', 'would', 'rather', 'stay', 'home', 'tonight'], ko: '나는 오늘 밤에 집에 있는 게 낫겠다' },
  { id: 'sentenceorder_020', level: 4, words: ['What', 'matters', 'most', 'is', 'how', 'we', 'respond'], ko: '가장 중요한 것은 우리가 어떻게 대응하느냐다' },
  { id: 'sentenceorder_021', level: 4, words: ['The', 'more', 'you', 'practice', 'the', 'better', 'you', 'become'], ko: '연습할수록 더 나아진다' },
  { id: 'sentenceorder_022', level: 4, words: ['Not', 'only', 'did', 'she', 'win', 'but', 'she', 'also', 'helped', 'others'], ko: '그녀는 우승했을 뿐 아니라 다른 사람들도 도왔다' },
];

const fillExtra = [
  { id: 'fillblank_011', level: 1, sentence: 'My sister ___ a new bike.', answer: 'has', options: ['has', 'have', 'is', 'are'] },
  { id: 'fillblank_012', level: 1, sentence: 'We ___ to the zoo last Sunday.', answer: 'went', options: ['went', 'go', 'goes', 'going'] },
  { id: 'fillblank_013', level: 1, sentence: 'There ___ some milk in the fridge.', answer: 'is', options: ['is', 'are', 'am', 'be'] },
  { id: 'fillblank_014', level: 2, sentence: 'He is interested ___ science.', answer: 'in', options: ['in', 'on', 'at', 'for'] },
  { id: 'fillblank_015', level: 2, sentence: 'If it ___ tomorrow, we will stay home.', answer: 'rains', options: ['rains', 'will rain', 'rained', 'raining'] },
  { id: 'fillblank_016', level: 2, sentence: 'She has lived here ___ 2019.', answer: 'since', options: ['since', 'for', 'from', 'during'] },
  { id: 'fillblank_017', level: 2, sentence: 'I am looking forward ___ meeting you.', answer: 'to', options: ['to', 'for', 'at', 'with'] },
  { id: 'fillblank_018', level: 3, sentence: 'The report must ___ by Friday.', answer: 'be finished', options: ['be finished', 'finish', 'finishing', 'finished'] },
  { id: 'fillblank_019', level: 3, sentence: 'She asked me ___ I had seen the movie.', answer: 'if', options: ['if', 'that', 'what', 'which'] },
  { id: 'fillblank_020', level: 3, sentence: 'Neither of the answers ___ correct.', answer: 'is', options: ['is', 'are', 'were', 'be'] },
  { id: 'fillblank_021', level: 4, sentence: 'Hardly ___ he arrived when the show began.', answer: 'had', options: ['had', 'has', 'did', 'was'] },
  { id: 'fillblank_022', level: 4, sentence: 'The proposal, ___ was rejected last year, has been revised.', answer: 'which', options: ['which', 'that', 'what', 'who'] },
];

const sentenceLines = sentenceExtra.map(
  (s) => `  { question_id: "${s.id}", level: ${s.level}, words: [${s.words.map((w) => JSON.stringify(w)).join(', ')}], ko: "${s.ko}" },`,
);
const fillLines = fillExtra.map(
  (f) => `  { question_id: "${f.id}", level: ${f.level}, sentence: ${JSON.stringify(f.sentence)}, answer: ${JSON.stringify(f.answer)}, options: [${f.options.map((o) => JSON.stringify(o)).join(', ')}] },`,
);

const sEnd = src.indexOf('\n];', src.indexOf('export const SENTENCES'));
src = src.slice(0, sEnd) + '\n' + sentenceLines.join('\n') + src.slice(sEnd);
const fEnd = src.indexOf('\n];', src.indexOf('export const FILL_BLANKS'));
src = src.slice(0, fEnd) + '\n' + fillLines.join('\n') + src.slice(fEnd);

fs.writeFileSync(path, src);
console.log('단어 +', beginner.length + inter.length + advanced.length, '/ 문장 +', sentenceExtra.length, '/ 빈칸 +', fillExtra.length);
