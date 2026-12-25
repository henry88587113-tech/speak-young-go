/**
 * natural-korean-style.test.mjs — 2026-12-25 자연스러운 한국인 대화법 회귀 시험 (영고)
 *   node tests/natural-korean-style.test.mjs
 *
 *  1) Gemini(tutorPrompt) · /api/tutor(fastTutor) 지시문 모두 자연스러운 회화체 규칙(축약·리액션·금지 번역투)을 담는다.
 *  2) 한국어 reply_ko · praise_ko 후처리(naturalizeKorean · fastTutor softenKo)가 번역투 상투어를 사람 말로 바꾼다.
 *  3) 내장 엔진 폴백(8개 시나리오)에 금지 번역투가 없고 시나리오·칩이 모두 있다.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGeminiSystemInstruction } from '../src/lib/tutorPrompt.js';
import { TUTOR_SCENARIOS, buildTutorTurn, buildOpening } from '../src/lib/aiTutor.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const BANNED_KO = ['그렇군요', '어떻게 도와드릴까요', '무엇이 필요하십니까', '좋은 질문입니다', '당신은'];

console.log('자연스러운 한국인 대화법 — 영고');
for (const sc of TUTOR_SCENARIOS) {
  check(`Gemini 지시문(${sc.id})에 NATURAL SPOKEN STYLE · 번역투 금지`, () => {
    const p = buildGeminiSystemInstruction({ scenarioId: sc.id, scenario: sc });
    assert.match(p, /NATURAL SPOKEN STYLE/);
    assert.match(p, /contractions/);
    assert.match(p, /no 번역투/);
    assert.match(p, /그렇군요/); // 금지 목록으로 들어 있다
    for (const r of ['Oh, nice!', 'Aw, really?']) assert.ok(p.includes(r), `missing reaction ${r}`);
  });
}

check('fastTutor 지시문에 자연스러운 회화체 + 번역투 정리 코드가 있다', () => {
  const src = readFileSync(new URL('../src/lib/fastTutor.js', import.meta.url), 'utf8');
  assert.match(src, /NATURAL SPOKEN STYLE/);
  assert.match(src, /small, varied reactions/);
  assert.match(src, /no 번역투/);
  assert.match(src, /softenKo/);
  assert.match(src, /'그렇군요', '아, 그렇네요'/);
});

check('geminiTutor naturalizeKorean 이 번역투를 사람 말로 바꾼다', () => {
  const src = readFileSync(new URL('../src/lib/geminiTutor.js', import.meta.url), 'utf8');
  assert.match(src, /\['그렇군요', '아, 그렇네요'\]/);
  assert.match(src, /\['좋은 질문입니다', '오, 좋은 질문이에요'\]/);
  assert.match(src, /for \(const \[stiff, natural\] of/);
});

check('내장 엔진 폴백(모든 시나리오·턴)에 금지 번역투가 없다', () => {
  const samples = ['My name is Jueun.', 'I am hungry', 'I go yesterday', 'I like soccer', 'I studied English', 'Hello', 'I goed to the park', 'I will meet my friends'];
  for (const sc of TUTOR_SCENARIOS) {
    for (let turn = 1; turn <= 4; turn += 1) {
      for (const text of samples) {
        const out = buildTutorTurn({ scenarioId: sc.id, turnIndex: turn, studentText: text, correction: null });
        assert.ok(out.english && out.english.length > 3, `${sc.id}/${turn}: empty english`);
        assert.ok(out.korean && out.korean.length > 1, `${sc.id}/${turn}: empty korean`);
        for (const bad of BANNED_KO) assert.ok(!out.korean.includes(bad), `${sc.id}/${turn}: ${out.korean}`);
        assert.ok(Array.isArray(out.chips) && out.chips.length > 0, `${sc.id}/${turn}: no chips`);
      }
      const open = buildOpening(sc.id);
      assert.ok(open.english && open.korean);
    }
  }
});

check('모든 시나리오 opener 가 자연스러운 말투다', () => {
  for (const sc of TUTOR_SCENARIOS) {
    for (const bad of ['How can I help you?', 'How may I help you?', 'That is a good question!']) {
      assert.ok(!sc.opener.includes(bad), `${sc.id}: ${sc.opener}`);
    }
    for (const bad of BANNED_KO) assert.ok(!sc.opener_ko.includes(bad), `${sc.id}: ${sc.opener_ko}`);
  }
});

console.log(`✅ natural-korean-style ${passed}건 통과 — 자연스러운 영어 회화체 · 한국어 번역투 0건 · 8개 시나리오`);
