/**
 * gate.mjs — 영고(speak-young-go) 배포 전 자동 차단기
 *
 *   node qa-gate/gate.mjs            # 기본 (미로 시드 120개)
 *   SEEDS=300 node qa-gate/gate.mjs  # 미로 시드 늘리기
 *   SKIP_MAZE=1 node qa-gate/gate.mjs
 *
 * 하나라도 ERROR 면 exit 1 → GitHub Actions 가 푸시/배포를 막는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeReporter, scanText, deepScanText, checkChoice, makeUniqueGuard,
  gateMazeCells, reportAndExit, checkOptionHygiene, checkLanguageMix,
} from './lib-gate.mjs';
import { spawnSync } from 'node:child_process';
import { ESCAPE_QUESTION_BANK, ESCAPE_LEVELS } from '../src/lib/escapeQuestionBank.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import { isMissionCorrect, normalizeAnswer } from '../src/lib/escapeMissions.js';
import {
  WORD_POOLS, SENTENCES, FILL_BLANKS, PATTERNS, LEVEL_TEST_QUESTIONS, DAILY_SENTENCES,
} from '../src/lib/gameData.js';
import { ESCAPE_COURSES, buildEscapeLevel, verifyEscapeReachability, escapeCourse } from '../src/lib/escapeMaze.js';
import { toSpokenKorean } from '../src/lib/koreanSpeechNumber.js';
import { speechText, VOICES } from '../src/lib/voiceTts.js';

const SEEDS = Number(process.env.SEEDS || 120);
const r = makeReporter('영고');
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

console.log('== 1) 방탈출 4지선다 문제은행');
const gq = makeUniqueGuard(r, '방탈출');
for (const q of ESCAPE_QUESTION_BANK) {
  const where = `방탈출 ${q.id}`;
  gq.id(q.id, where);
  gq.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  checkChoice(r, { where, prompt: q.prompt, options: q.options, answer: q.answer });
  if (!q.why) r.fail(where, '해설(why) 없음');
  else scanText(r, `${where} 해설`, q.why);
}
console.log(`   ${ESCAPE_QUESTION_BANK.length}문항 · id ${gq.size().ids} · 문장 ${gq.size().prompts}`);

console.log('== 2) 방탈출 미션(타이핑·문장 나열)');
const gm = makeUniqueGuard(r, '미션');
for (const q of ESCAPE_TYPING_BANK) {
  const where = `타이핑 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  scanText(r, `${where} 문제`, q.prompt);
  if (!q.answer || !norm(q.answer)) r.fail(where, '정답 누락');
  else {
    scanText(r, `${where} 정답`, q.answer);
    if (/[가-힣]/.test(q.answer)) r.fail(where, `영어 사이트 타이핑 정답에 한글: ${q.answer}`);
    if (!isMissionCorrect(q, q.answer)) r.fail(where, '채점기가 정답을 틀렸다고 판정');
    if (isMissionCorrect(q, `${q.answer}x`)) r.fail(where, '오답이 통과됨');
  }
  if (!q.why) r.fail(where, '해설(why) 없음');
  const hint = /(\d+)글자/.exec(q.hint || '');
  if (hint) {
    const letters = String(q.answer || '').replace(/[^A-Za-z가-힣]/g, '').length;
    if (Number(hint[1]) !== letters) r.fail(where, `힌트 글자 수 불일치(힌트 ${hint[1]} ≠ 실제 ${letters})`);
  }
}
for (const q of ESCAPE_ORDER_BANK) {
  const where = `나열 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  scanText(r, `${where} 문제`, q.prompt);
  const tokens = Array.isArray(q.tokens) ? q.tokens : [];
  if (tokens.length < 3) r.fail(where, `칩 3개 미만(${tokens.length})`);
  if (tokens.some((t) => !norm(t))) r.fail(where, '빈 칩');
  if (normalizeAnswer(tokens.join(' ')) !== normalizeAnswer(q.answer)) {
    r.fail(where, `칩을 이어 붙인 문장이 정답과 다름: "${tokens.join(' ')}" ≠ "${q.answer}"`);
  }
  if (!isMissionCorrect(q, tokens)) r.fail(where, '채점기가 정답 순서를 틀렸다고 판정');
  if (tokens.length > 2 && isMissionCorrect(q, [...tokens].reverse())) r.fail(where, '뒤집어도 정답 처리됨');
  if (!q.why) r.fail(where, '해설(why) 없음');
}
console.log(`   타이핑 ${ESCAPE_TYPING_BANK.length} · 나열 ${ESCAPE_ORDER_BANK.length}`);

console.log('== 3) 일반 게임 문제(단어·문장·빈칸·패턴·레벨테스트)');
for (const [level, list] of Object.entries(WORD_POOLS)) {
  const seen = new Set();
  list.forEach((w, i) => {
    const where = `단어 ${level}[${i}]`;
    if (!w.en || !w.ko) r.fail(where, `빈 값: ${JSON.stringify(w)}`);
    scanText(r, `${where} en`, String(w.en || ''));
    scanText(r, `${where} ko`, String(w.ko || ''));
    const key = norm(w.en).toLowerCase();
    if (seen.has(key)) r.fail(where, `단어 중복: ${w.en}`);
    seen.add(key);
  });
}
const gs = makeUniqueGuard(r, '문장');
for (const s of SENTENCES) {
  const where = `문장 ${s.question_id}`;
  gs.id(s.question_id, where);
  if (!s.ko || !Array.isArray(s.words) || !s.words.length) r.fail(where, '문장 문제 불완전');
  scanText(r, `${where} 해석`, String(s.ko || ''));
  (s.words || []).forEach((w, i) => scanText(r, `${where} 단어${i + 1}`, String(w)));
  gs.prompt((s.words || []).join(' '), where);
}
const gb = makeUniqueGuard(r, '빈칸');
for (const f of FILL_BLANKS) {
  const where = `빈칸 ${f.question_id}`;
  gb.id(f.question_id, where);
  if (!String(f.sentence || '').includes('___')) r.fail(where, "빈칸 표시('___') 없음");
  scanText(r, `${where} 문장`, String(f.sentence || ''));
  checkChoice(r, { where, prompt: null, options: f.options, answer: f.answer });
}
for (const p of PATTERNS) {
  const where = `패턴 ${p.pattern}`;
  scanText(r, `${where} 패턴`, String(p.pattern || ''));
  if ((p.words || []).length !== (p.translations || []).length) {
    r.fail(where, '단어/해석 수 불일치');
  }
}
for (const [part, list] of Object.entries(LEVEL_TEST_QUESTIONS || {})) {
  list.forEach((q, i) => {
    checkChoice(r, {
      where: `레벨테스트 ${part}[${i}]`, prompt: q.question, options: q.options, answer: q.answer,
    });
  });
}
(DAILY_SENTENCES || []).forEach((d, i) => {
  const text = typeof d === 'string' ? d : (d.en || d.sentence || '');
  scanText(r, `데일리문장[${i}]`, String(text || ''));
});

console.log('== 3-1) 보기 위생·언어 혼용 (영어 사이트에 한글 섞임·보기 품기)');
{
  let checked = 0;
  // 방탈출 4지선다 — 정답·보기는 영어, 문제·해설은 한국어가 정상.
  for (const q of ESCAPE_QUESTION_BANK) {
    checkOptionHygiene(r, { where: `방탈출 ${q.id}`, options: q.options, answer: q.answer, lang: 'en' });
    checkLanguageMix(r, { where: `방탈출 ${q.id}`, label: '정답', text: q.answer, site: 'en' });
    (q.options || []).forEach((o, i) => checkLanguageMix(r, {
      where: `방탈출 ${q.id}`, label: `보기${i + 1}`, text: o, site: 'en', error: false,
    }));
    checked += 1;
  }
  // 일반 게임 빈칸·레벨테스트
  for (const f of FILL_BLANKS) {
    checkOptionHygiene(r, { where: `빈칸 ${f.question_id}`, options: f.options, answer: f.answer, lang: 'en' });
    checkLanguageMix(r, { where: `빈칸 ${f.question_id}`, label: '정답', text: f.answer, site: 'en' });
    checked += 1;
  }
  for (const [part, list] of Object.entries(LEVEL_TEST_QUESTIONS || {})) {
    list.forEach((q, i) => {
      // part2('beautiful의 뜻은?')처럼 보기가 한국어인 문항은 '뜻 고르기'라 한국어 정답이 정상이다.
      const englishOptions = (q.options || []).every((o) => !/[가-힣]/.test(String(o)));
      checkOptionHygiene(r, { where: `레벨테스트 ${part}[${i}]`, options: q.options, answer: q.answer, lang: englishOptions ? 'en' : 'ko' });
      checkLanguageMix(r, { where: `레벨테스트 ${part}[${i}]`, label: '정답', text: q.answer, site: englishOptions ? 'en' : 'ko', error: englishOptions });
      checked += 1;
    });
  }
  // 단어장 — 영어 단어에 한글이 섞이면 오타다.
  for (const [level, list] of Object.entries(WORD_POOLS)) {
    list.forEach((w, i) => checkLanguageMix(r, {
      where: `단어 ${level}[${i}]`, label: '영어 단어', text: w.en, site: 'en',
    }));
  }
  console.log(`   ${checked}문항`);
}

console.log('== 4) 방탈출 카드 구성(코스별 30판)');
for (const course of ESCAPE_COURSES) {
  for (let i = 0; i < 30; i += 1) {
    const seed = Math.floor(Math.random() * 1e9);
    let level;
    try {
      level = buildEscapeLevel(course.id, seed);
    } catch (e) {
      r.fail(`구성 ${course.id}`, `미로 생성 실패: ${e.message}`);
      break;
    }
    if (level.doors.length !== escapeCourse(course.id).doors) {
      r.fail(`구성 ${course.id}`, `문 ${level.doors.length} ≠ ${escapeCourse(course.id).doors}`);
    }
  }
}

if (!process.env.SKIP_MAZE) {
  console.log(`== 5) 미로 도달성 (코스 ${ESCAPE_COURSES.length} × 시드 ${SEEDS})`);
  const maze = gateMazeCells(r, {
    courses: ESCAPE_COURSES, buildLevel: buildEscapeLevel, verifyReachability: verifyEscapeReachability,
    courseOf: escapeCourse, seeds: SEEDS,
    spreadOf: (level) => level.doorSpread,
  });
  console.log(`   ${maze.checked}판 검사 · 길을 뚫어 고친 판 ${maze.repaired} · 문 분산(문끼리 2칸 이상·좌우/상하 35% 이상)`);
}

console.log('== 5-b) TTS 한국어 숫자 읽기 (4,500원 → 사천오백 원)');
{
  // 2026-12-17 성헌님 제보 #37532 — `4` 를 고유어 '네' 로 읽어 "네 천오백 원" 이 되던 문제.
  // 숫자 변환이 깨지면 배포를 막는다. (화면 글자는 그대로, 음성 글자만 바뀜)
  const cases = [
    ['4,500원', '사천오백 원'],
    ['15,000원', '만 오천 원'],
    ['1,500원', '천오백 원'],
    ['2,300원', '이천삼백 원'],
    ['12,000원', '만 이천 원'],
    ['불고기가 4,500원이에요.', '불고기가 사천오백 원이에요.'],
    ['수업은 3시 30분에 시작해요.', '수업은 세 시 삼십 분에 시작해요.'],
    ['3명', '세 명'],
    ['20살', '스무 살'],
    ['30%', '삼십 퍼센트'],
    ['It costs 4,500 won.', 'It costs 4,500 won.'],
    ['2026-12-17', '2026-12-17'],
  ];
  for (const [input, want] of cases) {
    const got = toSpokenKorean(input);
    if (got !== want) r.fail(`TTS 숫자 ${input}`, `"${got}" ≠ "${want}"`);
  }
  // 성우 요청 경로 연결 확인 — 한국어 성우에만 변환된 글자가 나가고, 영어 성우는 원문 그대로.
  if (speechText('4,500원', VOICES.ko) !== '사천오백 원') {
    r.fail('TTS 연결', `한국어 성우 요청 글자가 "${speechText('4,500원', VOICES.ko)}" — 변환 미적용`);
  }
  if (speechText('It costs 4,500 won.', VOICES.en) !== 'It costs 4,500 won.') {
    r.fail('TTS 연결', '영어 성우 요청 글자가 바뀜 — 영어 문장은 그대로 보내야 함');
  }
  console.log(`   ${cases.length}건 검사`);
}

console.log('== 5-c) 오답노트 망각곡선(FSRS) 복습 스케줄');
{
  // 오답노트에 붙인 ts-fsrs 스케줄이 실제로 '점점 늘어나는 간격'과 '졸업'을 만드는지 확인한다.
  // (복습 예정일이 과거로 가거나 간격이 줄어들면 오늘 복습 목록이 영원히 안 줄어든다)
  const {
    ensureCards, dueItems, dueCount, gradeCard, dueParts, dueLabel, scheduleSummary, MATURE_DAYS,
  } = await import('../src/lib/fsrsReview.js');
  const DAY = 86400000;
  const now = Date.UTC(2026, 11, 17, 3, 0, 0);
  const items = [
    { key: 'gate::a::x', prompt: 'A', correct: 'x', lastAt: now - DAY },
    { key: 'gate::b::y', prompt: 'B', correct: 'y', lastAt: now - DAY },
  ];
  const fresh = ensureCards(items, now);
  if (fresh.created !== 2) r.fail('FSRS 카드', `세 카드 생성 ${fresh.created} ≠ 2`);
  if (dueCount(items, fresh.cards, now) !== 2) r.fail('FSRS 오늘 복습', '새 오답 2개가 오늘 복습 대상이 아님');
  if (scheduleSummary(items, fresh.cards, now).dueNow !== 2) r.fail('FSRS 요약', '오늘 복습 개수가 2가 아님');

  const g1 = gradeCard(fresh.cards['gate::a::x'], 'good', now);
  if (!(g1.dueAt > now)) r.fail('FSRS 채점', '좋음으로 채점했는데 예정일이 과거');
  const g2 = gradeCard(g1.card, 'good', g1.dueAt);
  const g3 = gradeCard(g2.card, 'good', g2.dueAt);
  if (!(g3.intervalDays > g2.intervalDays && g2.intervalDays >= g1.intervalDays)) {
    r.fail('FSRS 간격', `복습할수록 간격이 늘어야 하는데 ${g1.intervalDays} → ${g2.intervalDays} → ${g3.intervalDays}일`);
  }
  const lapse = gradeCard(g3.card, 'again', g3.dueAt);
  if (!(lapse.intervalDays < g3.intervalDays)) {
    r.fail('FSRS 오답', `틀리면 간격이 짧아져야 하는데 ${g3.intervalDays} → ${lapse.intervalDays}일`);
  }

  let walk = g3.card;
  let walkAt = g3.dueAt;
  let graduated = false;
  for (let i = 0; i < 15 && !graduated; i += 1) {
    const step = gradeCard(walk, 'easy', walkAt);
    walk = step.card;
    walkAt = step.dueAt;
    graduated = step.graduated;
  }
  if (!graduated) r.fail('FSRS 졸업', `간격 ${MATURE_DAYS}일 이상이면 오답노트를 졸업해야 하는데 졸업하지 않음`);

  const day3 = dueParts({ due: now + 3 * DAY }, now);
  if (day3.unit !== 'day' || day3.n !== 3) r.fail('FSRS 라벨', `3일 뒤 표시가 ${day3.unit}/${day3.n}`);
  if (dueLabel({ due: now + 10 * 60000 }, now, null) !== '10분 뒤') r.fail('FSRS 라벨', '10분 뒤 표시가 틀림');
  if (dueLabel({ due: now - 1000 }, now, null) !== '지금 복습') r.fail('FSRS 라벨', '지난 문제가 "지금 복습"으로 표시되지 않음');

  const pruned = ensureCards([items[0]], now);
  if (!(pruned.pruned >= 1)) r.fail('FSRS 정리', '오답노트에서 지운 문제의 카드가 남음');

  // 문구 표 — 새로 넣은 fsrs.* 키가 6개 언어 모두 채워졌는지
  const fsrsTable = (await import('../src/lib/i18n-messages/fsrs.js')).default;
  let rows = 0;
  for (const [key, list] of Object.entries(fsrsTable)) {
    rows += 1;
    if (!Array.isArray(list) || list.length !== 6 || list.some((s) => typeof s !== 'string' || !s.trim())) {
      r.fail(`FSRS 문구 ${key}`, '6개 언어(ko·en·ja·zh·es·vi)가 모두 채워지지 않음');
    }
  }
  // 화면 코드가 쓰는 키가 실제로 있는지(오타로 빈칸이 생기는 것 방지)
  const pageSrc = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'pages', 'WrongNotebookPage.jsx'), 'utf8');
  for (const m of pageSrc.matchAll(/t\(['"](fsrs\.[a-zA-Z.]+)['"]/g)) {
    if (!fsrsTable[m[1]]) r.fail('FSRS 문구', `화면이 쓰는 키가 없음: ${m[1]}`);
  }
  for (const rating of ['again', 'hard', 'good', 'easy']) {
    if (!fsrsTable[`fsrs.rating.${rating}`]) r.fail('FSRS 문구', `평가 버튼 문구 없음: fsrs.rating.${rating}`);
  }
  for (const unit of ['now', 'min', 'hour', 'day', 'week', 'month', 'year']) {
    if (!fsrsTable[`fsrs.due.${unit}`]) r.fail('FSRS 문구', `예정일 문구 없음: fsrs.due.${unit}`);
  }
  console.log(`   카드·간격·졸업·라벨 검사 · 문구 ${rows}행`);
}

console.log('== 5-d) 방탈출 공부/대회 오답 분리 — 대회 재도전은 다른 새 문제 · 오답은 오답노트로');
{
  // 2026-12-18 주은 양 피드백 · 성헌님 확정(#40086):
  //  대회(대결방)에서 오답을 고르면 다시 문을 열었을 때 '같은 문제'가 아니라 '다른 새 문제'가 나와야 한다.
  const { buildEscapeDeck, drawEscapeReplacement, deckQuestionIds } = await import('../src/lib/escapeQuiz.js');
  let retry = 0;
  for (const course of ESCAPE_COURSES) {
    const deck = buildEscapeDeck(course.id, 5, 24680 + course.id.length, { avoidHistory: false });
    const used = new Set(deckQuestionIds(deck));
    for (const slot of deck) {
      const oldIds = deckQuestionIds(slot);
      const next = drawEscapeReplacement(course.id, slot, used);
      if (!next) { r.fail(`대회 재도전 ${course.id}`, '새 문제를 만들지 못함'); continue; }
      if (next.type !== slot.type) r.fail(`대회 재도전 ${course.id}`, `문제 종류가 바뀜 ${slot.type}→${next.type}`);
      const newIds = deckQuestionIds(next);
      if (!newIds.length) r.fail(`대회 재도전 ${course.id}`, '새 문제 id 없음');
      if (newIds.some((id) => oldIds.includes(id))) {
        r.fail(`대회 재도전 ${course.id}`, `틀린 문제가 다시 나옴(${newIds.join(',')})`);
      }
      if (next.type !== 'boss') {
        if (!next.answer || !next.prompt || !next.why) r.fail(`대회 재도전 ${course.id}`, `새 문제 내용 누락(${next.id})`);
        if (next.type === 'choice' && (!Array.isArray(next.options) || !next.options.includes(next.answer))) {
          r.fail(`대회 재도전 ${course.id}`, `4지선다 보기 구성 이상(${next.id})`);
        }
        if (next.type === 'typing' && !isMissionCorrect(next, next.answer)) {
          r.fail(`대회 재도전 ${course.id}`, `타이핑 정답 채점 실패(${next.id})`);
        }
        if (next.type === 'order') {
          const tokens = Array.isArray(next.tokens) ? next.tokens : [];
          const same = normalizeAnswer([...tokens].sort().join(' ')) === normalizeAnswer(String(next.answer || '').split(' ').sort().join(' '));
          if (!tokens.length || !same) r.fail(`대회 재도전 ${course.id}`, `문장 나열 칩 구성 이상(${next.id})`);
        }
      }
      retry += 1;
    }
  }
  console.log(`   ${retry}개 슬롯 교체 — 같은 종류 · 틀린 문제 제외`);

  // 방탈출에서 틀린 문제는 오답노트(+망각곡선 FSRS)에 내 답·정답·해설·보기까지 저장된다.
  const { recordWrongAnswers, loadWrongNotebook, clearWrongNotebook, gameTypeLabel } = await import('../src/lib/wrongAnswerNotebook.js');
  const { ensureCards, dueCount } = await import('../src/lib/fsrsReview.js');
  clearWrongNotebook();
  recordWrongAnswers('escape', [{
    prompt: '게이트 방탈출 문제', userAnswer: 'wrong choice', correct: 'right choice',
    explanation: '방탈출 해설', choices: ['right choice', 'wrong choice', 'a', 'b'], emoji: '🔑',
  }]);
  const nb = loadWrongNotebook();
  if (nb.length !== 1) r.fail('방탈출 오답노트', `오답 1개가 저장돼야 하는데 ${nb.length}개`);
  else {
    if (nb[0].gameType !== 'escape') r.fail('방탈출 오답노트', `gameType 이 escape 가 아님: ${nb[0].gameType}`);
    if (nb[0].correct !== 'right choice' || nb[0].userAnswer !== 'wrong choice' || !nb[0].explanation) {
      r.fail('방탈출 오답노트', '내 답·정답·해설이 저장되지 않음');
    }
    if (!Array.isArray(nb[0].choices) || nb[0].choices.length !== 4) r.fail('방탈출 오답노트', '보기(choices)가 저장되지 않음');
    if (gameTypeLabel('escape') !== '방탈출') r.fail('방탈출 오답노트', `게임 이름 라벨 ${gameTypeLabel('escape')}`);
  }
  recordWrongAnswers('escape', [{
    prompt: '게이트 방탈출 문제', userAnswer: 'wrong choice 2', correct: 'right choice',
    explanation: '방탈출 해설', choices: ['right choice', 'wrong choice', 'a', 'b'],
  }]);
  const nb2 = loadWrongNotebook();
  if (nb2.length !== 1 || nb2[0].wrongCount !== 2) {
    r.fail('방탈출 오답노트', `같은 문제 합산 실패: ${nb2.length}개 / wrongCount ${nb2[0]?.wrongCount}`);
  }
  const { cards } = ensureCards(nb2, Date.now());
  if (dueCount(nb2, cards, Date.now()) < 1) r.fail('방탈출 오답노트', '틀린 방탈출 문제가 오늘 FSRS 복습 대상에 없음');
  clearWrongNotebook();

  // 화면이 쓰는 새 문구 키(6개 언어)가 모두 있는지
  const escTable = (await import('../src/lib/i18n-messages/aiEscape.js')).default;
  for (const key of [
    'esc.quiz.duelWrong', 'esc.quiz.confirmContinue', 'esc.review.title', 'esc.review.wrongTab', 'esc.review.correctTab',
    'esc.review.myAnswer', 'esc.review.answer', 'esc.review.why', 'esc.review.typeChoice', 'esc.review.empty',
    'esc.review.saved', 'esc.review.toNotebook', 'esc.review.toMyPage',
  ]) {
    const list = escTable[key];
    if (!Array.isArray(list) || list.length !== 6 || list.some((s) => !String(s || '').trim())) {
      r.fail('방탈출 문구', `${key} — 6개 언어가 모두 채워지지 않음`);
    }
  }
  const escSrc = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'pages', 'EscapePage.jsx'), 'utf8');
  for (const m of escSrc.matchAll(/t\('(esc\.[a-zA-Z.]+)'/g)) {
    if (!escTable[m[1]]) r.fail('방탈출 문구', `화면이 쓰는 키가 없음: ${m[1]}`);
  }
}

console.log('== 5-e) AI 아바타 0원 업그레이드 (지난 대화 기억 · 메아리 교정 · 힌트 3개)');
{
  // 2026-12-20: 스피킹맥스(맥스 AI) 스타일을 추가 과금 0원으로 따라붙는다.
  //  · 지난 대화 기억(최대 5줄, localStorage) → 시스템 프롬프트 주입 · 다음 접속 인사
  //  · 메아리 교정("Wrong!" 금지 · 올바른 문장 되받아 말하기 + 1줄 팁)
  //  · 한국어로 답해도 "Oh, you meant '...'!" 로 영어 이어 가기
  //  · 말하기 추천 힌트 3개 (💡 힌트 보기) — 항상 정확히 3개
  const { recordTutorTurn, buildMemoryPromptBlock, buildMemoryGreeting, MAX_MEMORY_LINES } = await import('../src/lib/tutorMemory.js');
  const { buildGeminiSystemInstruction } = await import('../src/lib/tutorPrompt.js');
  const { buildHints } = await import('../src/lib/tutorHints.js');
  const { buildTutorTurn, buildOpening, correctEnglish } = await import('../src/lib/aiTutor.js');
  const { askFastTutor } = await import('../src/lib/fastTutor.js');

  // ① 기억 — 최근 5줄을 넘지 않고, 다음 접속 인사에 반영된다
  let mem = recordTutorTurn(null, { studentText: 'My name is Jueun. I like playing soccer.', now: 1 });
  mem = recordTutorTurn(mem, { studentText: "I'm going to meet my friends.", issues: [{ from: 'I goed', to: 'I went' }], now: 2 });
  if (!Array.isArray(mem.memos) || mem.memos.length === 0 || mem.memos.length > MAX_MEMORY_LINES) {
    r.fail('기억 5줄', `memos ${mem.memos?.length} — 1~${MAX_MEMORY_LINES}줄이어야 함`);
  }
  if (!mem.memos.some((l) => l.includes('Jueun')) || !mem.memos.some((l) => l.includes('playing soccer'))) {
    r.fail('기억 추출', `이름·취미가 메모에 없음: ${JSON.stringify(mem.memos)}`);
  }
  const block = buildMemoryPromptBlock(mem);
  if (!block.includes('LEARNER MEMORY') || !block.includes('- Name: Jueun')) {
    r.fail('기억 프롬프트', '기억 블록이 비었거나 이름이 빠짐');
  }
  const greet = buildOpening('intro', mem);
  if (!/^Hi, Jueun! Last time you talked about /.test(greet.english)) {
    r.fail('기억 인사', `다음 접속 인사가 기억을 잇지 않음: ${greet.english}`);
  }
  if (buildOpening('intro', null).english.includes('Last time you talked')) {
    r.fail('기억 인사', '기억이 없는데도 기억 인사가 나옴');
  }
  if (buildMemoryGreeting({ chips: [] }, { memos: [] })) {
    r.fail('기억 인사', '빈 기억인데 인사 문구가 생김');
  }

  // ② 시스템 프롬프트 — /api/tutor(fastTutor) 와 Gemini 모두 메아리 교정 · 한국어 에코 · 기억을 포함
  const realFetch = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, init) => {
    captured = JSON.parse(init.body);
    return {
      ok: true,
      json: async () => ({
        ok: true, provider: 'groq',
        data: { reply_en: 'Oh, you went there! Fun.', reply_ko: '아, 갔구나!', praise_ko: '', correction: { has_issues: false, corrected: '', issues: [], tip_ko: '' }, chips: [] },
      }),
    };
  };
  try {
    await askFastTutor({ scenarioId: 'free', scenario: { title: 'Free talk', goal: 'talk' }, history: [], studentText: 'I goed to the park.', memory: mem });
  } finally {
    globalThis.fetch = realFetch;
  }
  const fastPrompt = String(captured?.systemPrompt || '');
  for (const [label, needle] of [
    ['메아리 교정 규칙', 'ECHO STYLE'],
    ['"Wrong!" 금지', 'never say "Wrong!"'],
    ['한국어 에코 규칙', 'Oh, you meant'],
    ['지난 대화 기억 주입', 'LEARNER MEMORY'],
    ['기억 이름', '- Name: Jueun'],
  ]) {
    if (!fastPrompt.includes(needle)) r.fail('/api/tutor 프롬프트', `${label}(${needle}) 누락`);
  }
  if (fastPrompt.indexOf('TOP RULE') >= fastPrompt.indexOf('[SAY]')) {
    r.fail('/api/tutor 프롬프트', 'TOP RULE 이 [SAY] 보다 앞에 있어야 함');
  }
  const gemPrompt = buildGeminiSystemInstruction({ scenarioId: 'free', scenario: { title: 'Free talk', goal: 'talk' }, memory: mem });
  for (const [label, needle] of [
    ['메아리 교정 규칙', 'ECHO STYLE'],
    ['"Wrong!" 금지', 'never say "Wrong!"'],
    ['한국어 에코 규칙', 'Oh, you meant'],
    ['지난 대화 기억 주입', 'LEARNER MEMORY'],
  ]) {
    if (!gemPrompt.includes(needle)) r.fail('Gemini 프롬프트', `${label}(${needle}) 누락`);
  }
  if (buildGeminiSystemInstruction({ scenarioId: 'intro', scenario: { title: 't', goal: 'g' }, memory: null }).includes('- Name: Jueun')) {
    r.fail('Gemini 프롬프트', '기억이 없는데 기억이 주입됨');
  }

  // ③ 내장 엔진 폴백 — 한국어 · 틀린 문장을 "Wrong!" 없이 에코
  const koTurn = buildTutorTurn({ scenarioId: 'intro', studentText: '배고파', correction: { isKorean: true, original: '배고파', corrected: '배고파', issues: [], tips: [] } });
  if (!koTurn.english.startsWith('Oh, you meant "I\'m hungry."!')) {
    r.fail('내장 한국어 에코', `한국어 답변 에코가 다름: ${koTurn.english}`);
  }
  const corr = correctEnglish('I goed to the park.');
  const echoTurn = buildTutorTurn({ scenarioId: 'free', studentText: 'I goed to the park.', correction: corr });
  if (!echoTurn.english.startsWith('Oh, you mean "I went to the park."!') || !echoTurn.coachTip) {
    r.fail('내장 메아리 교정', `틀린 문장 에코/팁 누락: ${echoTurn.english} / ${echoTurn.coachTip}`);
  }
  if (/\bWrong\b/i.test(koTurn.english) || /\bWrong\b/i.test(echoTurn.english)) {
    r.fail('내장 메아리 교정', '화면 문구에 Wrong 이 나오면 안 됨');
  }

  // ④ 힌트 3개 — 모든 시나리오에서 정확히 3개 · 중복 없음
  for (const sid of ['intro', 'travel', 'cafe', 'school', 'business', 'interview', 'grammar', 'free']) {
    const list = buildHints({ chips: [], tutorText: '', scenarioId: sid });
    const unique = new Set(list.map((h) => String(h.en).toLowerCase()));
    if (list.length !== 3 || unique.size !== 3 || list.some((h) => !String(h.en || '').trim())) {
      r.fail('말하기 힌트 3개', `${sid} — ${list.length}개 (중복 제외 ${unique.size}개)`);
    }
  }
  const chipFirst = buildHints({ chips: ['My own answer.', 'Second one.'], tutorText: 'What did you do yesterday?', scenarioId: 'school' });
  if (chipFirst[0].en !== 'My own answer.' || chipFirst.length !== 3) {
    r.fail('말하기 힌트 3개', `AI chips 우선/보충 실패: ${JSON.stringify(chipFirst.map((h) => h.en))}`);
  }

  // ⑤ 새 화면 문구(💡 힌트 · 🧠 기억) 6개 언어 + 화면이 쓰는 키 존재
  const aiTable = (await import('../src/lib/i18n-messages/aiEscape.js')).default;
  for (const key of ['tutor.hintToggle', 'tutor.hintTitle', 'tutor.hintTap', 'tutor.hintRead', 'tutor.memory.title', 'tutor.memory.clear']) {
    const list = aiTable[key];
    if (!Array.isArray(list) || list.length !== 6 || list.some((s) => !String(s || '').trim())) {
      r.fail('아바타 업그레이드 문구', `${key} — 6개 언어가 모두 채워지지 않음`);
    }
  }
  const tutorPageSrc = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'pages', 'AiTutorPage.jsx'), 'utf8');
  for (const m of tutorPageSrc.matchAll(/t\('(tutor\.(?:hintToggle|hintTitle|hintTap|hintRead|memory\.title|memory\.clear))'\)/g)) {
    if (!aiTable[m[1]]) r.fail('아바타 업그레이드 문구', `화면이 쓰는 키가 없음: ${m[1]}`);
  }
  for (const testId of ['tutor-hint-toggle', 'tutor-hint-panel', 'tutor-hint-item-send', 'tutor-hint-speak', 'tutor-memory-card', 'tutor-memory-line', 'tutor-memory-clear']) {
    if (!tutorPageSrc.includes(`data-testid="${testId}"`)) r.fail('아바타 업그레이드 화면', `data-testid 누락: ${testId}`);
  }
  console.log('   기억 5줄·기억 인사·메아리/한국어 프롬프트 2경로·내장 폴백·힌트 3개(8시나리오)·문구 6개 언어 검사');
}

console.log('== 6) 번역 t 가림(TDZ) 정적 검사');
{
  // `const t = setTimeout(...)` 처럼 지역 변수 t 가 i18n 번역 함수 t를 가리면
  // t("gc2.timeout") 호출이 초기화 전 접근(Cannot access 't' before initialization)으로 터진다.
  const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
    const p = path.join(dir, ent.name);
    return ent.isDirectory() ? walk(p) : /\.(js|jsx|mjs)$/.test(ent.name) ? [p] : [];
  });
  let scanned = 0;
  for (const file of walk(srcDir)) {
    const code = fs.readFileSync(file, 'utf8');
    if (!/\bt\s*\(/.test(code)) continue;
    scanned += 1;
    for (const m of code.matchAll(/\b(?:const|let)\s+t\s*=\s*(?!\s*\()/g)) {
      const line = code.slice(0, m.index).split('\n').length;
      r.fail(`TDZ ${path.relative(srcDir, file)}:${line}`, '지역 변수 t 가 번역 함수 t를 가립니다 — 변수 이름을 바꾸세요');
    }
  }
  console.log(`   ${scanned}개 파일 검사`);
}

console.log('== 7) 정의되지 않은 변수(ReferenceError) 정적 검사');
{
  // 2026-12-17 관제탑: 동사 타이핑 시작 시 `level is not defined` 로 게임이 뜨지 않았다(말문클릭).
  // 같은 종류가 영고에 숨어 있지 않은지 배포 전에 src 전체를 eslint no-undef 로 본다.
  const eslintBin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '.bin', 'eslint');
  if (!fs.existsSync(eslintBin)) {
    r.warn('no-undef', 'eslint 를 찾지 못해 정적 검사를 건너뛰었습니다(npm install 필요)');
  } else {
    const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const run = spawnSync(eslintBin, ['-c', 'qa-gate/eslint-nodef.config.mjs', 'src/**/*.{js,jsx}'], {
      cwd, encoding: 'utf8',
      env: { ...process.env, PATH: `${path.join(cwd, 'node_modules', '.bin')}:${process.env.PATH || ''}` },
    });
    const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
    if (run.status === 0) {
      console.log('   src 전체 0건 (정의되지 않은 변수 없음)');
    } else {
      const lines = out.split('\n').filter((l) => /error/i.test(l)).slice(0, 12);
      r.fail('no-undef', `정의되지 않은 변수 의심 ${lines.length ? `— ${lines.join(' / ')}` : ''}`);
    }
  }
}

console.log('== 8) 대결방 상태·방탈출 오답지 저장 회귀 방지');
{
  // 2026-12-22 뮤즈 FAIL 3건 ①학생 0명 대결 시작 차단 ②대기 중 중계 '진행 중' 표기 ③방탈출 결과 복습 0개/0개
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const room = read('src/lib/battleRoom.js');
  const lobby = read('src/pages/battle/BattleLobby.jsx');
  const join = read('src/pages/battle/BattleJoin.jsx');
  const stage = read('src/pages/battle/BattleStage.jsx');
  const escRooms = read('src/lib/escapeRooms.js');
  const battleI18n = read('src/lib/i18n-messages/battle.js');
  if (!/export function normalizeBattleStatus/.test(room)) r.fail('대결방 상태 표준화', 'normalizeBattleStatus 누락');
  if (!/status:\s*normalizeBattleStatus\(raw\)/.test(room)) r.fail('대결방 상태 표준화', 'normalizeRoom 이 status 를 표준화하지 않음');
  if (!/error:\s*'no_players'/.test(room)) r.fail('학생 0명 시작 차단', 'startBattle 에 no_players 가드 없음');
  if (!/ranked\.length === 0/.test(lobby)) r.fail('학생 0명 시작 차단', 'BattleLobby 시작 버튼이 0명을 막지 않음');
  if (!/battle\.lobby\.needPlayers/.test(battleI18n)) r.fail('학생 0명 안내 문구', 'battle.lobby.needPlayers 번역 키 없음');
  if (!/isBattleRoomJoinable/.test(join)) r.fail('대기 방 입장', 'BattleJoin 이 isBattleRoomJoinable 를 쓰지 않음');
  if (!/data-testid="battle-stage-ticker"/.test(stage) || !/data-status=\{room\.status\}/.test(stage)) r.fail('중계 티커 상태', '중계 티커 상태 표시 누락');
  if (!/playing \? \(\s*<span[\s\S]*?LIVE/.test(stage)) r.fail('중계 LIVE 배지', 'LIVE 배지가 playing 일 때만 나오지 않음');
  if (!/log:\s*cleanEscapeLog\(data\?\.log\)/.test(escRooms)) r.fail('방탈출 오답지 저장', 'saveSoloEscape/saveEscapeProgress 가 log 를 저장하지 않음');
  if (!/function cleanEscapeLog/.test(escRooms)) r.fail('방탈출 오답지 저장', 'cleanEscapeLog 누락');
  console.log('   상태 표준화·0명 시작 차단·중계 대기 표시·오답지(log) 저장 검사');
}

console.log('== 5-f) 테스터 제보 4건 수리 (인앱 마이크 가드·영어 TTS 보이스·을(를) 조사·퀴즈 분리)');
{
  // 2026-12-24 주은(@jueun56) 님 측 외부 테스터 제보 4건의 수리가 도로 깨지지 않게 막는다.
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const readSrc = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const { detectInAppBrowser, buildExternalOpenLink, createMicGuard } = await import('../src/lib/micAccess.js');
  const { pickVoiceForLang } = await import('../src/lib/ttsVoice.js');
  const { applyKoreanParticles, splitQuizPrompt } = await import('../src/lib/koreanQuizPrompt.js');

  // ① 카카오톡 인앱 브라우저 감지 + 외부 열기 링크
  const KAKAO = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 KAKAOTALK 10.4.5';
  const CHROME = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
  if (!detectInAppBrowser(KAKAO).inApp || detectInAppBrowser(KAKAO).app !== 'kakaotalk') r.fail('인앱 감지', 'KAKAOTALK UA 를 인앱으로 보지 않음');
  for (const ua of ['FBAN/FBIOS', 'FBAV/450', 'Instagram 312.0', 'Line/13.1', 'NAVER(inapp; 13)']) {
    if (!detectInAppBrowser(ua).inApp) r.fail('인앱 감지', `감지 실패: ${ua}`);
  }
  if (detectInAppBrowser(CHROME).inApp) r.fail('인앱 감지', '일반 크롬을 인앱으로 오인');
  const page = 'https://henry88587113-tech.github.io/speak-young-go/#/ai-tutor';
  const link = buildExternalOpenLink(page, KAKAO);
  if (link !== `kakaotalk://web/openExternal?url=${encodeURIComponent(page)}`) r.fail('카카오 외부 열기 링크', `형식이 다름: ${link}`);
  if (buildExternalOpenLink(page, CHROME) !== '') r.fail('외부 열기 링크', '일반 브라우저에 인앱 링크가 생김');
  // 배너 컴포넌트 · 앱 레이아웃 · 통화 무대 연결
  const banner = readSrc('src/components/system/InAppBrowserBanner.jsx');
  if (!/inapp-open-external/.test(banner) || !/buildExternalOpenLink/.test(banner)) r.fail('인앱 배너', '배너에 외부 열기 링크가 없음');
  if (!/InAppBrowserBanner/.test(readSrc('src/components/layout/AppLayout.jsx'))) r.fail('인앱 배너', 'AppLayout 에 배너가 없음');
  if (!/InAppBrowserBanner/.test(readSrc('src/components/tutor/VideoCallStage.jsx'))) r.fail('인앱 배너', '화상통화 무대에 배너가 없음');
  const i18n = readSrc('src/lib/i18n-messages/aiEscape.js');
  for (const key of ['inapp.title', 'inapp.titleOther', 'inapp.desc', 'inapp.open']) {
    if (!new RegExp(`'${key.replace('.', '\\.')}'`).test(i18n)) r.fail('인앱 배너 문구', `${key} 번역 키 없음`);
  }
  if (!/크롬\/사파리로 열기/.test(i18n)) r.fail('인앱 배너 문구', '「크롬/사파리로 열기」 문구 없음');

  // ①-2 마이크 재시작 가드 — 권한 창 반복 루프 금지
  let now = 100000;
  const g = createMicGuard({ ua: CHROME, now: () => now });
  g.setPermission('granted');
  let quiet = 0;
  for (let i = 0; i < 20; i += 1) if (g.autoRestart({ hadResult: false }).ok) quiet += 1;
  if (quiet > 4) r.fail('마이크 재시작 가드', `결과 없는 자동 재시작이 ${quiet}번 — 상한(4) 초과`);
  g.notePermissionError();
  if (g.autoRestart({ hadResult: true }).ok) r.fail('마이크 재시작 가드', '권한 오류 뒤에도 자동 재시작 허용');
  const gi = createMicGuard({ ua: KAKAO, now: () => now });
  if (gi.autoRestart({ hadResult: false }).ok) r.fail('마이크 재시작 가드', '인앱 브라우저에서 권한 granted 전 자동 재시작 허용');
  const utt = readSrc('src/lib/tutorUtterance.js');
  if (!/guard\.autoRestart/.test(utt) || !/failStop/.test(utt)) r.fail('마이크 재시작 가드', '수집기에 가드가 연결되지 않음');
  if (/scheduleRestart\(SILENCE_RESTART_MS\);\s*\}/.test(utt)) r.fail('마이크 재시작 가드', '12초 멈춤 뒤 무조건 재시작 코드가 남음');

  // ② 영어 TTS — 한국어 보이스로 영어를 읽지 않는다
  const ko = { lang: 'ko-KR', name: 'Google 한국의' };
  const enUS = { lang: 'en-US', name: 'Google US English' };
  if (pickVoiceForLang([ko], 'en-US') !== null) r.fail('TTS 보이스', '한국어 보이스만 있을 때 영어에 그 보이스를 골랐다');
  if (pickVoiceForLang([ko, enUS], 'en-US') !== enUS) r.fail('TTS 보이스', 'en-US 보이스를 고르지 않았다');
  if (pickVoiceForLang([enUS], 'ko-KR') !== null) r.fail('TTS 보이스', '한국어 발화에 영어 보이스를 골랐다');
  if (/voices\[0\]/.test(readSrc('src/hooks/useListenRepeatTTS.js'))) r.fail('TTS 보이스', 'useListenRepeatTTS 에 voices[0] 폴백이 남음');
  if (!/waitForVoices/.test(readSrc('src/lib/tutorSpeech.js'))) r.fail('TTS 보이스', 'tutorSpeech 가 보이스 로딩을 기다리지 않음');

  // ④ 을(를) 받침 조사 + 시간제한 퀴즈 단어/지시문 분리
  const cases = [
    ['과거형을(를) 고르세요', '과거형을 고르세요'],
    ['현재형(동사원형)을(를) 고르세요', '현재형(동사원형)을 고르세요'],
    ['사과을(를)', '사과를'],
    ['책을(를)', '책을'],
    ['학생이(가)', '학생이'],
    ['친구이(가)', '친구가'],
    ['물은(는)', '물은'],
    ['나무은(는)', '나무는'],
    ['책와(과)', '책과'],
    ['사과와(과)', '사과와'],
  ];
  for (const [input, want] of cases) {
    const got = applyKoreanParticles(input);
    if (got !== want) r.fail('을(를) 조사', `"${input}" → "${got}" ≠ "${want}"`);
  }
  const split = splitQuizPrompt('delete — 과거형을(를) 고르세요');
  if (!split || split.head !== 'delete' || split.instruction !== '과거형을 고르세요') r.fail('퀴즈 분리', 'delete 문제가 단어/지시문으로 나뉘지 않음');
  const quizSrc = readSrc('src/pages/games/TimedQuizGame.jsx');
  if (!/timedquiz-prompt-word/.test(quizSrc) || !/gq-instruction/.test(quizSrc)) r.fail('퀴즈 분리', '시간제한 퀴즈 화면에 단어/지시문 분리 표시가 없음');
  const textbook = JSON.parse(fs.readFileSync(path.join(root, 'public/content/textbook-basic-verbs-191.json'), 'utf8'));
  const leftover = textbook.items.filter((it) => /[을를]\([를을]\)|[이은와과]\([가는과]\)/.test(applyKoreanParticles(it.question)));
  if (leftover.length) r.fail('을(를) 조사', `교재에 두 조사 표기가 ${leftover.length}문항 남음`);
  // 2027-01-01 D2 수리: 같은 한국어 프롬프트에 영어 정답이 두 개(복수 정답)이던 12프롬프트(32아이템) → 괄호 단서로 구분.
  // 교재 1,320문항 전체에서 정규화한 문제 문장 → 정답이 1개뿐인지 전수 확인한다(타이핑·스펠링·카드뒤집기·시간제한 퀴즈).
  {
    const qkey = (s) => norm(s).toLowerCase().replace(/[\s.,!?~"'`·…]+/g, '');
    const seenAnswer = new Map();
    for (const it of textbook.items) {
      const qk = qkey(applyKoreanParticles(it.question));
      const ak = qkey(it.answer);
      if (seenAnswer.has(qk) && seenAnswer.get(qk).ak !== ak) {
        r.fail('교재 복수 정답', `"${it.question}" → ${it.answer} ≠ ${seenAnswer.get(qk).answer} (${seenAnswer.get(qk).id})`);
      } else {
        seenAnswer.set(qk, { ak, answer: it.answer, id: it.question_id });
      }
    }
  }
  console.log('   인앱 감지·카카오 외부 열기 링크·마이크 재시작 가드·TTS 보이스 · 조사 10건 · 교재 1,320문항 검사(복수 정답 0)');
}

console.log('== 🏆 학습 보상(스트릭·별·꾸미기·리그·30일 완주) 회귀 테스트');
{
  // 2026-12-28 신규 — rewards.js 순수 로직 + i18n 7개 언어 + 배선 정적 검사(qa-gate/rewards-tests.mjs)
  const run = spawnSync(process.execPath, ['qa-gate/rewards-tests.mjs'], {
    cwd: new URL('..', import.meta.url).pathname,
    encoding: 'utf8',
  });
  const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0) {
    const last = out.split('\n').filter((l) => /회귀 테스트:/.test(l)).pop() || '통과';
    console.log(`   ${last.replace(/^🏆 /, '')}`);
  } else {
    const lines = out.split('\n').filter((l) => /✗/.test(l)).slice(0, 8);
    r.fail('학습 보상', `회귀 테스트 실패 — ${lines.join(' / ') || 'rewards-tests.mjs 확인'}`);
  }
}

console.log('== 👾 몬스터 단어 막기 (Word Defense) 정식 탑재 회귀 테스트');
{
  // 2026-12-28 신규 — 문제은행(시제 45 + 뜻 66 · 정답 정확히 1개) + 순수 엔진 + i18n 7개 언어 + 배선·유료 API 0원 정적 검사
  const run = spawnSync(process.execPath, ['qa-gate/word-defense-tests.mjs'], {
    cwd: new URL('..', import.meta.url).pathname,
    encoding: 'utf8',
  });
  const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0) {
    const last = out.split('\n').filter((l) => /회귀 테스트:/.test(l)).pop() || '통과';
    console.log(`   ${last.replace(/^👾 /, '')}`);
  } else {
    const lines = out.split('\n').filter((l) => /✗/.test(l)).slice(0, 8);
    r.fail('몬스터 단어 막기', `회귀 테스트 실패 — ${lines.join(' / ') || 'word-defense-tests.mjs 확인'}`);
  }
}

console.log('== 🧩🌧️ 링고 매치 · 링고 클릭: 워드 레인 정식 탑재 회귀 테스트');
{
  // 2026-12-28 신규 — 게임 HTML 2종 · MP3 138개 · BGM/덕킹 · 확인 모달 · 보상/통합 이력 · i18n 7개 언어 · SW v62+
  const run = spawnSync(process.execPath, ['qa-gate/lingo-games-tests.mjs'], {
    cwd: new URL('..', import.meta.url).pathname,
    encoding: 'utf8',
  });
  const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0) {
    const last = out.split('\n').filter((l) => /회귀 테스트:/.test(l)).pop() || '통과';
    console.log(`   ${last.replace(/^🧩 /, '')}`);
  } else {
    const lines = out.split('\n').filter((l) => /✗/.test(l)).slice(0, 8);
    r.fail('링고 매치·워드 레인', `회귀 테스트 실패 — ${lines.join(' / ') || 'lingo-games-tests.mjs 확인'}`);
  }
}

console.log('== 🛡️ 2027 Wave 2 (플로팅 가림 수리 · 영어 잔존 · BGM 3배) 회귀 테스트');
{
  // 2026-12-28 신규 — fabVisibility + bgmEngine/bgmRoute + 위젯 언어 따라가기 + 배선 정적 검사
  const run = spawnSync(process.execPath, ['qa-gate/wave2-tests.mjs'], {
    cwd: new URL('..', import.meta.url).pathname,
    encoding: 'utf8',
  });
  const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status === 0) {
    const last = out.split('\n').filter((l) => /회귀 테스트:/.test(l)).pop() || '통과';
    console.log(`   ${last.replace(/^🛡️ /, '')}`);
  } else {
    const lines = out.split('\n').filter((l) => /✗/.test(l)).slice(0, 8);
    r.fail('2027 Wave 2', `회귀 테스트 실패 — ${lines.join(' / ') || 'wave2-tests.mjs 확인'}`);
  }
}

reportAndExit(r, { title: '영고(speak-young-go) 배포 전 차단기' });
