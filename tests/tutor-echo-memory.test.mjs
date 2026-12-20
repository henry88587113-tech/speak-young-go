/**
 * tutor-echo-memory.test.mjs — AI 아바타 0원 업그레이드(지난 대화 기억 · 메아리 교정 · 힌트 3개) 회귀 시험
 *   node tests/tutor-echo-memory.test.mjs
 *
 *  1) 지난 대화 기억: 문장에서 이름·좋아하는 것·계획·자주 틀린 표현을 뽑아 최근 5줄 메모로 저장(localStorage)
 *  2) 다음 접속 인사: 기억이 있으면 "Hi, Jueun! Last time you talked about ..." 로 시작
 *  3) 시스템 프롬프트: /api/tutor(fastTutor) 와 Gemini(tutorPrompt) 모두
 *     메아리 교정("Wrong!" 금지 · 되받아 말하기) · 한국어 에코("Oh, you meant") · 기억 블록을 포함
 *  4) 내장 엔진(aiTutor)도 한국어 → "Oh, you meant ..." / 틀린 문장 → 올바른 문장 되받아 말하기
 *  5) 힌트 3개: AI chips 우선 + 질문 핵심어 힌트 은행 + 시나리오 폴백 → 항상 정확히 3개
 */
import assert from 'node:assert/strict';
import {
  TUTOR_MEMORY_KEY, MAX_MEMORY_LINES, emptyTutorMemory, extractLearnerFacts, recordTutorTurn,
  buildMemoLines, sanitizeTutorMemory, loadTutorMemory, saveTutorMemory, clearTutorMemory,
  buildMemoryPromptBlock, buildMemoryGreeting,
} from '../src/lib/tutorMemory.js';
import { buildGeminiSystemInstruction } from '../src/lib/tutorPrompt.js';
import { buildHints } from '../src/lib/tutorHints.js';
import { buildTutorTurn, buildOpening, correctEnglish, TUTOR_SCENARIOS } from '../src/lib/aiTutor.js';
import { askFastTutor } from '../src/lib/fastTutor.js';

let passed = 0;
const ok = (name) => { passed += 1; console.log(`  ✓ ${name}`); };

/* ── 가짜 localStorage ── */
function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _dump: () => Object.fromEntries(map),
  };
}
const prevWindow = globalThis.window;
globalThis.window = { localStorage: fakeStorage() };
const winStore = globalThis.window.localStorage;

/* ── 1. 문장에서 사실 뽑기 ── */
console.log('1) 지난 대화 기억 — 사실 추출');
{
  const f1 = extractLearnerFacts("Hi! My name is Jueun. I like playing soccer and I love music.");
  assert.equal(f1.name, 'Jueun');
  assert.deepEqual(f1.likes, ['playing soccer', 'music']);

  const f2 = extractLearnerFacts("I'm going to meet my friends tomorrow.");
  assert.deepEqual(f2.plans, ['meet my friends tomorrow']);

  const f3 = extractLearnerFacts("I'm fine, thank you.");
  assert.equal(f3.name, '', '"I\'m fine" 은 이름이 아니다');

  const f4 = extractLearnerFacts("I'm Mina and I'm interested in science.");
  assert.equal(f4.name, 'Mina');
  assert.deepEqual(f4.likes, ['science']);
  ok('이름·좋아하는 것·계획을 정확히 추출 (fine/from 같은 말은 이름에서 제외)');
}

/* ── 2. 기억 갱신 · 최대 5줄 · 저장/불러오기 ── */
console.log('2) 지난 대화 기억 — 최근 5줄 저장(localStorage)');
{
  let mem = emptyTutorMemory();
  mem = recordTutorTurn(mem, {
    studentText: "My name is Jueun. I like playing soccer.",
    issues: [{ from: 'I goed', to: 'I went', why: 'go 의 과거형은 went' }],
    scenarioTitle: 'Introduce & small talk',
    now: 1000,
  });
  mem = recordTutorTurn(mem, {
    studentText: "I'm going to meet my friends. I like music.",
    issues: [{ from: '배고파', to: "I'm hungry.", why: '영어로는 이렇게 말해요.' }],
    scenarioTitle: 'Free talk',
    now: 2000,
  });
  const memos = buildMemoLines(mem);
  assert.ok(memos.length <= MAX_MEMORY_LINES, `memos ${memos.length} > ${MAX_MEMORY_LINES}`);
  assert.ok(memos.includes('Name: Jueun'));
  assert.ok(memos.some((l) => l.startsWith('Likes:') && l.includes('playing soccer') && l.includes('music')));
  assert.ok(memos.some((l) => l.startsWith('Plans:') && l.includes('meet my friends')));
  assert.ok(memos.some((l) => l.includes('"I goed" → "I went"')));
  assert.ok(!memos.some((l) => l.includes('배고파')), '한국어→영어 연결은 틀린 표현 메모에 섞지 않는다');
  assert.equal(mem.topics[0], 'Free talk');
  ok(`메모는 최대 ${MAX_MEMORY_LINES}줄 · 이름/취미/계획/자주 틀린 표현/최근 주제`);

  saveTutorMemory(mem);
  assert.ok(winStore.getItem(TUTOR_MEMORY_KEY), 'localStorage 에 저장됨');
  const loaded = loadTutorMemory();
  assert.equal(loaded.name, 'Jueun');
  assert.deepEqual(loaded.memos, mem.memos);
  ok('저장 → 불러오기 왕복 일치');

  const block = buildMemoryPromptBlock(loaded);
  assert.ok(block.includes('LEARNER MEMORY'));
  assert.ok(block.includes('- Name: Jueun'));
  assert.ok(block.includes('Likes: playing soccer'));
  assert.ok(block.includes('"I goed" → "I went"'));
  assert.equal(buildMemoryPromptBlock(emptyTutorMemory()), '', '기억이 없으면 빈 문자열');
  ok('프롬프트 기억 블록 생성 (기억 없으면 빈 문자열)');

  /* 기억이 5줄을 넘지 않도록 많이 쌓아도 5줄 */
  let big = loaded;
  for (let i = 0; i < 8; i += 1) {
    big = recordTutorTurn(big, { studentText: `I like hobby${i}.`, issues: [{ from: `er${i}`, to: `ok${i}` }], now: 3000 + i });
  }
  assert.equal(big.memos.length, MAX_MEMORY_LINES);
  assert.equal(big.likes.length, 3);
  assert.equal(big.fixes.length, 3);
  ok('아무리 쌓여도 메모 5줄·좋아하는 것 3개·틀린 표현 3개로 유지');

  const cleared = clearTutorMemory();
  assert.equal(cleared.memos.length, 0);
  assert.equal(winStore.getItem(TUTOR_MEMORY_KEY), null);
  assert.equal(loadTutorMemory().memos.length, 0);
  ok('기억 지우기 동작');

  assert.deepEqual(sanitizeTutorMemory(null).memos, []);
  assert.deepEqual(sanitizeTutorMemory('broken').memos, []);
  ok('깨진 저장값도 안전하게 빈 기억으로');
}

/* ── 3. 다음 접속 인사 ── */
console.log('3) 지난 대화 기억 — 다음 접속 인사');
{
  const intro = TUTOR_SCENARIOS.find((s) => s.id === 'intro');
  const mem = recordTutorTurn(null, { studentText: 'My name is Jueun. I like playing soccer.', now: 10 });
  const greet = buildMemoryGreeting(intro, mem);
  assert.ok(greet);
  assert.equal(greet.english, 'Hi, Jueun! Last time you talked about playing soccer. How have you been?');
  assert.ok(greet.korean.includes('지난번에는'));
  assert.equal(greet.chips.length, intro.chips.length, '힌트용 시나리오 chips 유지');
  assert.equal(greet.memoryUsed, true);
  ok('"Hi, Jueun! Last time you talked about playing soccer." 인사');

  const planMem = recordTutorTurn(null, { studentText: "I'm going to meet my friends.", now: 11 });
  const planGreet = buildMemoryGreeting(intro, planMem);
  assert.ok(/Last time you said you want to meet your friends/.test(planGreet.english), planGreet.english);
  ok('계획 기억은 2인칭으로 바꿔 묻는다 (my friends → your friends)');

  const openWithMem = buildOpening('intro', mem);
  assert.equal(openWithMem.english, greet.english);
  const openNoMem = buildOpening('intro', null);
  assert.equal(openNoMem.english, intro.opener, '기억이 없으면 원래 첫 인사');
  const openTravel = buildOpening('travel', mem);
  assert.equal(openTravel.english, TUTOR_SCENARIOS.find((s) => s.id === 'travel').opener, '다른 시나리오는 원래 인사');
  ok('buildOpening — 기억이 있을 때만 intro 인사를 바꾼다');

  assert.equal(buildMemoryGreeting(intro, emptyTutorMemory()), null);
  ok('기억이 비어 있으면 인사 문구 없음');
}

/* ── 4. 시스템 프롬프트 (fastTutor /api/tutor + Gemini) ── */
console.log('4) 시스템 프롬프트 — 메아리 교정 · 한국어 에코 · 기억 주입');
{
  const mem = recordTutorTurn(null, { studentText: 'My name is Jueun. I like playing soccer.', now: 20 });
  let captured = null;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    captured = { url, body: JSON.parse(init.body) };
    return {
      ok: true,
      json: async () => ({
        ok: true, provider: 'groq',
        data: {
          reply_en: "Oh, you went to the park! That sounds fun. What did you do there?",
          reply_ko: '아, 공원에 갔구나! 재미있었겠다. 거기서 뭐 했어?',
          praise_ko: '', correction: { has_issues: true, corrected: 'I went to the park.', issues: [{ from: 'I goed', to: 'I went', why: 'go 의 과거형은 went 예요.' }], tip_ko: 'go 의 과거형은 went 예요.' },
          chips: ['I played on the swing.', 'I met my friend.', 'I ate ice cream.'],
        },
      }),
    };
  };
  const res = await askFastTutor({
    scenarioId: 'free', scenario: { title: 'Free talk', goal: 'talk' },
    history: [{ role: 'tutor', text: 'How was your day?' }],
    studentText: 'I goed to the park.', name: '주은', memory: mem,
  });
  globalThis.fetch = realFetch;
  assert.equal(res.ok, true);
  assert.equal(res.chips.length, 3);
  assert.equal(res.correction.hasIssues, true);
  const fastPrompt = captured.body.systemPrompt;
  assert.ok(fastPrompt.includes('ECHO STYLE'), 'fastTutor 메아리 교정 규칙');
  assert.ok(/never say "Wrong!/i.test(fastPrompt), 'fastTutor "Wrong!" 금지');
  assert.ok(/Oh, you meant/.test(fastPrompt), 'fastTutor 한국어 에코 규칙');
  assert.ok(fastPrompt.includes('LEARNER MEMORY'), 'fastTutor 기억 블록');
  assert.ok(fastPrompt.includes('- Name: Jueun') && fastPrompt.includes('playing soccer'));
  assert.ok(fastPrompt.indexOf('TOP RULE') < fastPrompt.indexOf('[SAY]'), 'TOP RULE 이 맨 앞 유지');
  ok('/api/tutor 요청 — ECHO · KOREAN · MEMORY 모두 주입 (기존 TOP RULE 유지)');

  const gem = buildGeminiSystemInstruction({
    scenarioId: 'free', scenario: { title: 'Free talk', goal: 'talk' }, memory: mem,
  });
  assert.ok(gem.includes('ECHO STYLE'));
  assert.ok(/never say "Wrong!/i.test(gem));
  assert.ok(gem.includes('KOREAN REPLY'));
  assert.ok(/Oh, you meant/.test(gem));
  assert.ok(gem.includes('LEARNER MEMORY'));
  assert.ok(gem.includes('- Name: Jueun'));
  assert.ok(gem.indexOf('TOP RULE') < gem.indexOf('HOW YOU TALK'));
  const gemNoMem = buildGeminiSystemInstruction({ scenarioId: 'intro', scenario: { title: 't', goal: 'g' }, memory: null });
  assert.ok(!gemNoMem.includes('LEARNER MEMORY (saved from earlier conversations'));
  assert.ok(!gemNoMem.includes('- Name: Jueun'));
  ok('Gemini 지시문 — ECHO · KOREAN · MEMORY 주입 (기억 없으면 생략)');
}

/* ── 5. 내장 엔진 — 한국어 에코 · 메아리 교정 ── */
console.log('5) 내장 엔진 — 한국어 / 틀린 문장도 흐름을 끊지 않는다');
{
  const ko = buildTutorTurn({
    scenarioId: 'intro', studentText: '배고파', correction: { isKorean: true, original: '배고파', corrected: '배고파', issues: [], tips: [] },
  });
  assert.ok(ko.english.startsWith('Oh, you meant "I\'m hungry."!'), ko.english);
  assert.ok(!/Wrong/i.test(ko.english));
  assert.ok(ko.chips.includes("I'm hungry."));
  ok('한국어 "배고파" → "Oh, you meant \\"I\'m hungry\\"!" 로 받아 영어로 이어 가기');

  const ko2 = buildTutorTurn({ scenarioId: 'free', studentText: '오늘 너무 피곤해', correction: null });
  assert.ok(ko2.english.startsWith('Oh, you meant "I\'m tired."!'), ko2.english);
  ok('한국어 문장은 "피곤" → "I\'m tired." 로 에코');

  const corr = correctEnglish('I goed to the park.');
  assert.equal(corr.hasIssues, true);
  const echo = buildTutorTurn({ scenarioId: 'free', studentText: 'I goed to the park.', correction: corr });
  assert.ok(echo.english.startsWith('Oh, you mean "I went to the park."!'), echo.english);
  assert.ok(!/Wrong/i.test(echo.english));
  assert.ok(echo.coachTip && echo.coachTip.length > 0, '1줄 한국어 팁이 붙는다');
  ok('틀린 문장 → "Oh, you mean \\"I went to the park.\\"!" + 1줄 팁 (Wrong! 없음)');

  const perfect = buildTutorTurn({ scenarioId: 'intro', studentText: 'My name is Jueun.', correction: correctEnglish('My name is Jueun.') });
  assert.ok(!/Oh, you mean/.test(perfect.english), '맞는 문장에는 에코를 붙이지 않는다');
  ok('맞는 문장에는 교정 에코 없음');
}

/* ── 6. 힌트 3개 ── */
console.log('6) 말하기 추천 힌트 3개');
{
  const h1 = buildHints({ chips: [], tutorText: "Hi! I'm Ava. What's your name?", scenarioId: 'intro' });
  assert.equal(h1.length, 3);
  assert.ok(h1.some((h) => /My name is/.test(h.en)));
  assert.ok(h1.every((h) => h.ko && h.ko.trim()), '로컬 힌트 은행은 한국어 뜻 포함');
  ok('질문이 "What\'s your name?" → 이름 답변 힌트 3개 (뜻 포함)');

  const h2 = buildHints({
    chips: ['We finished the first draft last week.', 'The schedule is on track.', 'We need two more days.'],
    tutorText: 'Could you give us a quick update on your project?', scenarioId: 'business',
  });
  assert.equal(h2.length, 3);
  assert.equal(h2[0].en, 'We finished the first draft last week.', 'AI chips 를 먼저 쓴다');
  ok('AI chips 가 있으면 그것을 우선 사용');

  const h3 = buildHints({
    chips: ['My own answer.', 'My own answer.'],
    tutorText: 'What did you do yesterday?', scenarioId: 'school',
  });
  assert.equal(h3.length, 3, '중복을 빼고 모자란 만큼 채워 정확히 3개');
  assert.equal(h3[0].en, 'My own answer.');
  assert.equal(new Set(h3.map((h) => h.en.toLowerCase())).size, 3, '중복 없음');
  ok('chips 중복·부족해도 정확히 서로 다른 3개');

  for (const s of TUTOR_SCENARIOS) {
    const h = buildHints({ chips: [], tutorText: '', scenarioId: s.id });
    assert.equal(h.length, 3, `${s.id} 힌트 3개`);
  }
  const hGeneric = buildHints({ chips: [], tutorText: 'zzzz no keyword zzzz', scenarioId: 'free' });
  assert.equal(hGeneric.length, 3);
  ok('모든 시나리오 · 낯선 질문에도 항상 3개');
}

globalThis.window = prevWindow;
console.log(`\n✅ tutor-echo-memory ${passed}건 통과 — 지난 대화 기억 · 메아리 교정 · 한국어 에코 · 힌트 3개`);
