/**
 * escapeMissionBank.js — 영고 미로 방탈출의 '미니게임 문항' 은행
 *
 * 성헌님 지시(2026-12-14): "방탈출에 타이핑게임·문장나열 같은 미니게임 미션을 섞어 줘 — 전부 그렇게 넣어."
 *
 * · 기존 4지선다 문제은행(escapeQuestionBank.js 340문항)은 그대로 두고,
 *   여기에는 **타이핑 문항(⌨️)** 과 **문장 순서 나열 문항(🧩)** 만 모아 둔다.
 * · 레벨(초등·중등·고등·수능)마다 10문항씩 → 레벨마다 1문제 이상이 골고루 섞여 나온다.
 * · 정답은 언제나 1개로 떨어지게 만들었다.
 *    - 타이핑: 힌트(품사·글자 수·문법 표지)로 답이 하나만 남게 했다.
 *    - 문장 나열: 도치·관계사·비교급처럼 **어순이 문법으로 고정된 문장**만 골라,
 *      다른 순서로도 맞는 문장이 되는 경우를 없앴다. (보조용언·부사 위치가 자유로운 문장은 넣지 않았다)
 * · 화면 표시용 형식
 *    타이핑: { id, level, type:'typing', cat, prompt, answer, accept[], why }
 *    나열  : { id, level, type:'order',  cat, prompt, tokens[], answer, why }
 */

export const MISSION_TYPING = 'typing';
export const MISSION_ORDER = 'order';
export const MISSION_CHOICE = 'choice';

function typing(id, level, prompt, answer, why, hint = '', accept = []) {
  return { id, level, type: MISSION_TYPING, cat: 'typing', prompt, answer, why, hint, accept };
}

function order(id, level, prompt, tokens, answer, why) {
  return { id, level, type: MISSION_ORDER, cat: 'order', prompt, tokens, answer, why };
}

/* ───────────────────────── ⌨️ 타이핑 (40) ───────────────────────── */

export const ESCAPE_TYPING_BANK = [
  /* 초등 10 — 기본 단어를 영어로 직접 써 본다 */
  typing('t-e01', '초등', '‘사과’를 영어로 쓰세요.', 'apple', 'apple = 사과', '명사 · 5글자'),
  typing('t-e02', '초등', '‘물’을 영어로 쓰세요.', 'water', 'water = 물', '명사 · 5글자'),
  typing('t-e03', '초등', '‘학교’를 영어로 쓰세요.', 'school', 'school = 학교', '명사 · 6글자'),
  typing('t-e04', '초등', '‘친구’를 영어로 쓰세요.', 'friend', 'friend = 친구', '명사 · 6글자'),
  typing('t-e05', '초등', '‘아침’을 영어로 쓰세요.', 'morning', 'morning = 아침 (하루의 시작)', '명사 · 7글자'),
  typing('t-e06', '초등', '‘행복한’을 영어로 쓰세요.', 'happy', 'happy = 행복한', '형용사 · 5글자'),
  typing('t-e07', '초등', '‘선생님’을 영어로 쓰세요.', 'teacher', 'teacher = 선생님', '명사 · 7글자'),
  typing('t-e08', '초등', '‘가족’을 영어로 쓰세요.', 'family', 'family = 가족', '명사 · 6글자'),
  typing('t-e09', '초등', '‘강아지’를 영어로 쓰세요.', 'dog', 'dog = 개 · 강아지 (puppy 도 인정)', '명사 · 3글자', ['puppy']),
  typing('t-e10', '초등', '‘책’을 영어로 쓰세요.', 'book', 'book = 책', '명사 · 4글자'),

  /* 중등 10 — 빈칸에 들어갈 말을 직접 타이핑한다 */
  typing('t-m01', '중등', 'She ___ to school every day. 빈칸에 알맞은 말을 쓰세요.', 'goes', '주어가 3인칭 단수 she 라서 go 에 -es 를 붙여 goes 로 씁니다.', 'go 의 3인칭 단수 현재형'),
  typing('t-m02', '중등', 'There ___ many books on the desk. 빈칸에 알맞은 말을 쓰세요.', 'are', 'many books 는 복수라서 There are 를 씁니다.', 'be 동사'),
  typing('t-m03', '중등', 'He is good ___ math. 빈칸에 알맞은 말을 쓰세요.', 'at', 'be good at + 분야 = ~을 잘하다', '전치사'),
  typing('t-m04', '중등', 'This book is ___ interesting than that one. 빈칸에 알맞은 말을 쓰세요.', 'more', 'interesting 처럼 긴 형용사의 비교급은 more + 형용사로 씁니다.', '비교급'),
  typing('t-m05', '중등', 'If it rains tomorrow, we ___ stay home. 빈칸에 알맞은 말을 쓰세요.', 'will', '내일 비가 오면 집에 있을 것 → 미래 조동사 will 을 씁니다.', '미래 조동사'),
  typing('t-m06', '중등', 'I look forward ___ hearing from you. 빈칸에 알맞은 말을 쓰세요.', 'to', 'look forward to + 동명사(-ing) = ~을 기대하다', '전치사'),
  typing('t-m07', '중등', 'She has lived here ___ 2010. 빈칸에 알맞은 말을 쓰세요.', 'since', '시작한 시점(2010) 앞에는 since 를 씁니다.', '전치사 · 시작 시점'),
  typing('t-m08', '중등', 'The movie was ___ boring that I fell asleep. 빈칸에 알맞은 말을 쓰세요.', 'so', 'so + 형용사 + that ~ = 너무 ~해서 …하다', 'so ~ that 구문'),
  typing('t-m09', '중등', 'I have lived here ___ ten years. 빈칸에 알맞은 말을 쓰세요.', 'for', '기간(ten years) 앞에는 for 를 씁니다.', '전치사 · 기간'),
  typing('t-m10', '중등', 'He did not go to school ___ he was sick. 빈칸에 알맞은 말을 쓰세요.', 'because', '아팠기 때문에 → 이유를 이끄는 접속사 because (since·as 도 같은 뜻으로 인정)', '이유 접속사', ['since', 'as']),

  /* 고등 10 — 문법 표지가 답을 하나로 고정한다 */
  typing('t-h01', '고등', 'The number of students ___ increasing every year. 빈칸에 알맞은 말을 쓰세요.', 'is', 'The number of ~ 는 단수로 보아 is 를 씁니다.', 'be 동사'),
  typing('t-h02', '고등', 'It is essential that he ___ on time. 빈칸에 알맞은 말을 쓰세요.', 'be', 'essential · important 뒤 that 절은 가정법 현재라 동사원형 be 를 씁니다.', '가정법 현재 · be 동사'),
  typing('t-h03', '고등', 'The book, ___ was written in 1920, is still popular. 빈칸에 알맞은 말을 쓰세요.', 'which', '사물(the book)을 받는 주격 관계대명사는 which 입니다.', '관계대명사'),
  typing('t-h04', '고등', 'She suggested that we ___ a break. 빈칸에 알맞은 말을 쓰세요.', 'take', 'suggest that + 주어 + 동사원형 = 가정법 현재', '가정법 현재'),
  typing('t-h05', '고등', 'He is used to ___ up early. 빈칸에 알맞은 말을 쓰세요.', 'getting', 'be used to + 동명사 = ~에 익숙하다', '동명사'),
  typing('t-h06', '고등', 'Not until midnight ___ he finish the work. 빈칸에 알맞은 말을 쓰세요.', 'did', 'Not until 이 문장 앞에 오면 뒤 절은 의문문 어순이 되어 did he finish 가 됩니다.', '도치 · 조동사'),
  typing('t-h07', '고등', 'Hardly ___ he arrived when the phone rang. 빈칸에 알맞은 말을 쓰세요.', 'had', 'Hardly had + 주어 + p.p. + when ~ = ~하자마자 …했다', '도치 · 과거완료 조동사'),
  typing('t-h08', '고등', '___ hard he tried, he could not solve it. 빈칸에 알맞은 말을 쓰세요.', 'however', 'However + 형용사/부사 + 주어 + 동사 = 아무리 ~해도', '양보 접속부사'),
  typing('t-h09', '고등', 'The results were much ___ than we expected. 빈칸에 알맞은 말을 쓰세요.', 'better', 'good 의 비교급은 better 입니다.', 'good 의 비교급'),
  typing('t-h10', '고등', 'I would rather you ___ tomorrow. 빈칸에 알맞은 말을 쓰세요.', 'came', 'I would rather + 주어 + 과거동사 = (지금) ~하는 게 낫겠다', '가정법 과거'),

  /* 수능 10 — 뜻을 보고 철자를 정확히 쓴다 */
  typing('t-s01', '수능', '‘간결한’을 뜻하는 형용사를 쓰세요.', 'concise', 'concise = 간결한 · 짧고 명확한', '형용사 · 7글자'),
  typing('t-s02', '수능', '‘모호한’을 뜻하는 형용사를 쓰세요.', 'ambiguous', 'ambiguous = 모호한 · 두 가지로 해석되는', '형용사 · 9글자'),
  typing('t-s03', '수능', '‘설득하다’를 뜻하는 동사를 쓰세요.', 'persuade', 'persuade = 설득하다 (convince 도 같은 뜻으로 인정)', '동사 · 8글자', ['convince']),
  typing('t-s04', '수능', '‘불가피한’을 뜻하는 형용사를 쓰세요.', 'inevitable', 'inevitable = 불가피한 · 피할 수 없는', '형용사 · 10글자'),
  typing('t-s05', '수능', '‘현저한’을 뜻하는 형용사를 쓰세요.', 'remarkable', 'remarkable = 현저한 · 놀랄 만한', '형용사 · 10글자'),
  typing('t-s06', '수능', '‘부족’을 뜻하는 명사를 쓰세요.', 'shortage', 'shortage = 부족 · shortage of water = 물 부족', '명사 · 8글자'),
  typing('t-s07', '수능', '‘타당한’을 뜻하는 형용사를 쓰세요.', 'valid', 'valid = 타당한 · 유효한', '형용사 · 5글자'),
  typing('t-s08', '수능', '‘증가하다’를 뜻하는 동사를 쓰세요.', 'increase', 'increase = 증가하다 (rise 도 인정, 반대말 decrease)', '동사 · 8글자', ['rise']),
  typing('t-s09', '수능', '‘줄이다’를 뜻하는 동사를 쓰세요.', 'reduce', 'reduce = 줄이다 · 감소시키다 (decrease 도 인정)', '동사 · 6글자', ['decrease']),
  typing('t-s10', '수능', '‘영향’을 뜻하는 명사를 쓰세요.', 'influence', 'influence = 영향 (have an influence on ~)', '명사 · 9글자'),
];

/* ───────────────────────── 🧩 문장 순서 나열 (40) ───────────────────────── */

export const ESCAPE_ORDER_BANK = [
  /* 초등 10 — 주어 + 동사 + 목적어/장소의 기본 어순 */
  order('o-e01', '초등', '단어 칩을 눌러 ‘나는 학교에 간다.’를 영어로 만드세요.', ['I', 'go', 'to', 'school'], 'I go to school.', '영어는 주어(I) → 동사(go) → 장소(to school) 순서로 씁니다.'),
  order('o-e02', '초등', '단어 칩을 눌러 ‘그녀는 사과를 좋아한다.’를 영어로 만드세요.', ['She', 'likes', 'apples'], 'She likes apples.', '3인칭 단수 주어 She 뒤 동사에는 -s 를 붙여 likes 로 씁니다.'),
  order('o-e03', '초등', '단어 칩을 눌러 ‘고양이는 소파 위에 있다.’를 영어로 만드세요.', ['The', 'cat', 'is', 'on', 'the', 'sofa'], 'The cat is on the sofa.', '위치를 말할 때는 is + on the sofa 처럼 전치사구를 뒤에 둡니다.'),
  order('o-e04', '초등', '단어 칩을 눌러 ‘내 동생은 의사다.’를 영어로 만드세요.', ['My', 'brother', 'is', 'a', 'doctor'], 'My brother is a doctor.', '직업 앞에는 a 를 붙여 a doctor 로 씁니다.'),
  order('o-e05', '초등', '단어 칩을 눌러 ‘너는 우유를 좋아하니?’를 영어로 만드세요.', ['Do', 'you', 'like', 'milk'], 'Do you like milk?', '일반동사 질문은 Do + 주어 + 동사원형 순서로 만듭니다.'),
  order('o-e06', '초등', '단어 칩을 눌러 ‘나는 책 두 권을 가지고 있다.’를 영어로 만드세요.', ['I', 'have', 'two', 'books'], 'I have two books.', 'two 뒤에는 복수형 books 를 씁니다.'),
  order('o-e07', '초등', '단어 칩을 눌러 ‘그는 학교까지 걸어간다.’를 영어로 만드세요.', ['He', 'walks', 'to', 'school'], 'He walks to school.', '걸어서 간다는 뜻은 walk + to + 장소로 씁니다.'),
  order('o-e08', '초등', '단어 칩을 눌러 ‘책상 위에 펜이 하나 있다.’를 영어로 만드세요.', ['There', 'is', 'a', 'pen', 'on', 'the', 'desk'], 'There is a pen on the desk.', '‘~이 있다’는 There is + 단수명사 로 시작합니다.'),
  order('o-e09', '초등', '단어 칩을 눌러 ‘그녀는 수영을 잘한다.’를 영어로 만드세요.', ['She', 'can', 'swim', 'well'], 'She can swim well.', 'can 뒤에는 동사원형을 쓰고, ‘잘’은 well 로 씁니다.'),
  order('o-e10', '초등', '단어 칩을 눌러 ‘우리 엄마는 우리를 위해 저녁을 만드신다.’를 영어로 만드세요.', ['My', 'mom', 'cooks', 'dinner', 'for', 'us'], 'My mom cooks dinner for us.', 'for us = 우리를 위해. 사람이 앞에 오면 me·us 로 바꿔 씁니다.'),

  /* 중등 10 — 관계사·비교급·전치사구로 어순이 고정된 문장 */
  order('o-m01', '중등', '단어 칩을 눌러 ‘나는 제주도에 한 번도 가 본 적이 없다.’를 영어로 만드세요.', ['I', 'have', 'never', 'been', 'to', 'Jeju', 'Island'], 'I have never been to Jeju Island.', '현재완료 경험은 have + never + p.p. 어순으로 씁니다.'),
  order('o-m02', '중등', '단어 칩을 눌러 ‘그녀는 나에게 창문을 열어 달라고 했다.’를 영어로 만드세요.', ['She', 'asked', 'me', 'to', 'open', 'the', 'window'], 'She asked me to open the window.', 'ask + 목적어 + to 부정사 = ~에게 …해 달라고 부탁하다.'),
  order('o-m03', '중등', '단어 칩을 눌러 ‘우리가 본 영화는 지루했다.’를 영어로 만드세요.', ['The', 'movie', 'that', 'we', 'watched', 'was', 'boring'], 'The movie that we watched was boring.', '관계대명사 that 절이 movie 를 꾸미고, 동사는 was 가 됩니다.'),
  order('o-m04', '중등', '단어 칩을 눌러 ‘그는 그의 형보다 키가 크다.’를 영어로 만드세요.', ['He', 'is', 'taller', 'than', 'his', 'brother'], 'He is taller than his brother.', '비교급은 형용사 + -er + than 으로 씁니다.'),
  order('o-m05', '중등', '단어 칩을 눌러 ‘우리는 환경을 보호해야 한다.’를 영어로 만드세요.', ['We', 'should', 'protect', 'the', 'environment'], 'We should protect the environment.', 'should 뒤에는 동사원형 protect 를 씁니다.'),
  order('o-m06', '중등', '단어 칩을 눌러 ‘나는 당신의 답장을 기다리고 있다.’를 영어로 만드세요.', ['I', 'am', 'looking', 'forward', 'to', 'your', 'reply'], 'I am looking forward to your reply.', 'look forward to + 명사 = ~을 기다리다. to 뒤에 명사가 옵니다.'),
  order('o-m07', '중등', '단어 칩을 눌러 ‘책상 위에 많은 책이 있다.’를 영어로 만드세요.', ['There', 'are', 'many', 'books', 'on', 'the', 'desk'], 'There are many books on the desk.', '복수명사 books 뒤에는 There are 를 씁니다.'),
  order('o-m08', '중등', '단어 칩을 눌러 ‘기차는 7시에 출발한다.’를 영어로 만드세요.', ['The', 'train', 'leaves', 'at', 'seven'], 'The train leaves at seven.', '시각 앞에는 at 을 씁니다. (at seven)'),
  order('o-m09', '중등', '단어 칩을 눌러 ‘내 여동생은 항상 일찍 잔다.’를 영어로 만드세요.', ['My', 'sister', 'always', 'goes', 'to', 'bed', 'early'], 'My sister always goes to bed early.', '빈도부사 always 는 일반동사 앞에 둡니다.'),
  order('o-m10', '중등', '단어 칩을 눌러 ‘그는 서울에서 10년째 살고 있다.’를 영어로 만드세요.', ['He', 'has', 'lived', 'in', 'Seoul', 'for', 'ten', 'years'], 'He has lived in Seoul for ten years.', '계속되는 상태는 has lived, 기간은 for ten years 로 씁니다.'),

  /* 고등 10 — 도치·가주어·관계사 어순 */
  order('o-h01', '고등', '단어 칩을 눌러 ‘그가 막 도착했을 때 회의가 시작되었다.’를 영어로 만드세요.', ['Hardly', 'had', 'I', 'arrived', 'when', 'the', 'meeting', 'started'], 'Hardly had I arrived when the meeting started.', 'Hardly 가 문장 앞에 오면 had I arrived 처럼 도치합니다.'),
  order('o-h02', '고등', '단어 칩을 눌러 ‘그녀는 노래했을 뿐 아니라 춤도 추었다.’를 영어로 만드세요.', ['Not', 'only', 'did', 'she', 'sing', 'but', 'she', 'also', 'danced'], 'Not only did she sing but she also danced.', 'Not only 가 앞에 오면 did she sing 으로 도치합니다.'),
  order('o-h03', '고등', '단어 칩을 눌러 ‘연습할수록 더 잘하게 된다.’를 영어로 만드세요.', ['The', 'more', 'you', 'practice', 'the', 'better', 'you', 'become'], 'The more you practice the better you become.', 'the + 비교급 ~, the + 비교급 … 구문입니다.'),
  order('o-h04', '고등', '단어 칩을 눌러 ‘우리가 다른 문화를 존중하는 것은 중요하다.’를 영어로 만드세요.', ['It', 'is', 'important', 'that', 'we', 'respect', 'other', 'cultures'], 'It is important that we respect other cultures.', 'It 은 가주어, that 절이 진주어입니다.'),
  order('o-h05', '고등', '단어 칩을 눌러 ‘내가 도서관에서 빌린 책이 연체되었다.’를 영어로 만드세요.', ['The', 'book', 'which', 'I', 'borrowed', 'from', 'the', 'library', 'is', 'overdue'], 'The book which I borrowed from the library is overdue.', '주격 관계대명사 which 절 뒤에 주절 동사 is 가 옵니다.'),
  order('o-h06', '고등', '단어 칩을 눌러 ‘가장 중요한 것은 실패를 어떻게 다루느냐이다.’를 영어로 만드세요.', ['What', 'matters', 'most', 'is', 'how', 'you', 'deal', 'with', 'failure'], 'What matters most is how you deal with failure.', 'What matters most 는 ‘가장 중요한 것’이라는 주어절입니다.'),
  order('o-h07', '고등', '단어 칩을 눌러 ‘연구는 규칙적인 운동이 스트레스를 줄인다는 것을 보여 준다.’를 영어로 만드세요.', ['The', 'research', 'shows', 'that', 'regular', 'exercise', 'reduces', 'stress'], 'The research shows that regular exercise reduces stress.', 'that 절 안의 주어 exercise 는 단수라서 reduces 를 씁니다.'),
  order('o-h08', '고등', '단어 칩을 눌러 ‘그는 우리에게 금요일까지 회의를 미루자고 제안했다.’를 영어로 만드세요.', ['He', 'suggested', 'that', 'we', 'postpone', 'the', 'meeting', 'until', 'Friday'], 'He suggested that we postpone the meeting until Friday.', 'suggest that 절은 동사원형 postpone 을 씁니다.'),
  order('o-h09', '고등', '단어 칩을 눌러 ‘기술이 우리 삶을 바꿨다는 것은 의심의 여지가 없다.’를 영어로 만드세요.', ['There', 'is', 'no', 'doubt', 'that', 'technology', 'has', 'changed', 'our', 'lives'], 'There is no doubt that technology has changed our lives.', 'There is no doubt that ~ = ~라는 것은 의심의 여지가 없다.'),
  order('o-h10', '고등', '단어 칩을 눌러 ‘그녀는 나를 가장 많이 도와준 선생님이다.’를 영어로 만드세요.', ['She', 'is', 'the', 'teacher', 'who', 'helped', 'me', 'the', 'most'], 'She is the teacher who helped me the most.', '사람을 받는 주격 관계대명사는 who 를 씁니다.'),

  /* 수능 10 — 도치·주어절·전치사구 어순 (다른 순서로는 문장이 성립하지 않는 틀) */
  order('o-s01', '수능', '단어 칩을 눌러 ‘경제 성장이 항상 모두에게 이익이 된다는 가정은 의문이다.’를 영어로 만드세요.', ['The', 'assumption', 'that', 'economic', 'growth', 'always', 'benefits', 'everyone', 'is', 'questionable'], 'The assumption that economic growth always benefits everyone is questionable.', 'that 절이 assumption 을 꾸미는 동격절입니다.'),
  order('o-s02', '수능', '단어 칩을 눌러 ‘인간을 동물과 구별하는 것은 언어를 쓸 수 있는 능력이다.’를 영어로 만드세요.', ['What', 'distinguishes', 'humans', 'from', 'animals', 'is', 'the', 'ability', 'to', 'use', 'language'], 'What distinguishes humans from animals is the ability to use language.', 'distinguish A from B = A를 B와 구별하다.'),
  order('o-s03', '수능', '단어 칩을 눌러 ‘자료가 완전해야만 우리는 결론을 내릴 수 있다.’를 영어로 만드세요.', ['Only', 'when', 'the', 'data', 'is', 'complete', 'can', 'we', 'draw', 'a', 'conclusion'], 'Only when the data is complete can we draw a conclusion.', 'Only when 이 앞에 오면 주절이 can we draw 로 도치됩니다.'),
  order('o-s04', '수능', '단어 칩을 눌러 ‘기술에 더 의존할수록 우리는 덜 기억한다.’를 영어로 만드세요.', ['The', 'more', 'we', 'rely', 'on', 'technology', 'the', 'less', 'we', 'remember'], 'The more we rely on technology the less we remember.', 'the + 비교급, the + 비교급 구문입니다.'),
  order('o-s05', '수능', '단어 칩을 눌러 ‘그 정책이 배출을 줄일지는 아직 불분명하다.’를 영어로 만드세요.', ['It', 'remains', 'unclear', 'whether', 'the', 'policy', 'will', 'reduce', 'emissions'], 'It remains unclear whether the policy will reduce emissions.', 'It 은 가주어, whether 절이 진주어입니다.'),
  order('o-s06', '수능', '단어 칩을 눌러 ‘결과가 발표되고 나서야 대중은 진실을 알았다.’를 영어로 만드세요.', ['Not', 'until', 'the', 'results', 'were', 'published', 'did', 'the', 'public', 'learn', 'the', 'truth'], 'Not until the results were published did the public learn the truth.', 'Not until 이 앞에 오면 주절이 did the public learn 으로 도치됩니다.'),
  order('o-s07', '수능', '단어 칩을 눌러 ‘소셜 미디어가 십 대에게 영향을 주는 정도는 아직 논쟁 중이다.’를 영어로 만드세요.', ['The', 'extent', 'to', 'which', 'social', 'media', 'affects', 'teenagers', 'is', 'still', 'debated'], 'The extent to which social media affects teenagers is still debated.', 'the extent to which ~ = ~하는 정도.'),
  order('o-s08', '수능', '단어 칩을 눌러 ‘그 법이 시행되자마자 물가가 올랐다.’를 영어로 만드세요.', ['No', 'sooner', 'had', 'the', 'law', 'taken', 'effect', 'than', 'prices', 'rose'], 'No sooner had the law taken effect than prices rose.', 'No sooner ~ than … = ~하자마자 …했다 (앞 절 도치).'),
  order('o-s09', '수능', '단어 칩을 눌러 ‘마감이 연장된다면 우리는 추가 예산이 필요할 것이다.’를 영어로 만드세요.', ['Should', 'the', 'deadline', 'be', 'extended', 'we', 'would', 'need', 'additional', 'funding'], 'Should the deadline be extended we would need additional funding.', 'If 를 생략한 가정법 도치: Should + 주어 + 동사원형.'),
  order('o-s10', '수능', '단어 칩을 눌러 ‘기술이 그렇게 빨리 발달해서 규칙이 따라가지 못했다.’를 영어로 만드세요.', ['So', 'rapidly', 'did', 'the', 'technology', 'develop', 'that', 'rules', 'could', 'not', 'keep', 'up'], 'So rapidly did the technology develop that rules could not keep up.', 'So + 부사가 앞에 오면 did the technology develop 으로 도치됩니다.'),
];

/** 레벨별·유형별 문항 목록 */
export function missionQuestionsFor(level, type) {
  const bank = type === MISSION_ORDER ? ESCAPE_ORDER_BANK : ESCAPE_TYPING_BANK;
  return bank.filter((q) => q.level === level);
}

export const ESCAPE_MISSION_TOTAL = ESCAPE_TYPING_BANK.length + ESCAPE_ORDER_BANK.length;
