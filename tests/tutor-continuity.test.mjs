/**
 * tutor-continuity.test.mjs — AI 아바타 '동문서답' 방지(직전 말에 이어가기) 회귀 시험
 *   node tests/tutor-continuity.test.mjs
 *
 *  1) /api/tutor 요청에 최근 대화(messages)가 빠짐없이, 마지막이 '방금 학생 말'로 전달된다.
 *  2) 시스템 프롬프트 맨 앞에 "방금 한 말에 먼저 반응 → 같은 주제 안에서만 꼬리질문 1개 →
 *     무관한 새 화제로 절대 넘어가지 말 것" 최우선 규칙이 들어 있다.
 */
import assert from 'node:assert/strict';
import { askFastTutor, TUTOR_API_URL } from '../src/lib/fastTutor.js';

let captured = null;
globalThis.fetch = async (url, init) => {
  captured = { url, body: JSON.parse(init.body) };
  return {
    ok: true,
    json: async () => ({
      ok: true,
      provider: 'groq',
      data: {
        reply_en: 'That sounds fun! Who are you meeting?',
        reply_ko: '재미있겠다! 누구를 만나?',
        praise_ko: '',
        correction: { has_issues: false, corrected: '', issues: [], tip_ko: '' },
        chips: [],
      },
    }),
  };
};

const history = [
  { role: 'student', text: 'Hello' },
  { role: 'tutor', text: 'Hi! How are you today?' },
  { role: 'student', text: 'I am good' },
  { role: 'tutor', text: 'Nice! What are you doing this weekend?' },
  { role: 'student', text: 'I will meet a friend today.' },
  { role: 'tutor', text: 'That sounds nice!' },
];

const res = await askFastTutor({ scenarioId: 'intro', scenario: { title: 'Small talk', goal: 'talk' }, history, studentText: 'We will go to the cafe.', name: '주은' });
assert.equal(res.ok, true);
assert.equal(captured.url, TUTOR_API_URL);

const { systemPrompt, messages } = captured.body;
assert.ok(messages.length >= 7, `messages ${messages.length}`);
assert.deepEqual(messages[messages.length - 1], { role: 'user', content: 'We will go to the cafe.' }, '마지막 메시지는 방금 학생이 한 말이어야 한다');
assert.ok(messages.some((m) => m.role === 'assistant' && /What are you doing this weekend/.test(m.content)), '직전 선생님 말이 히스토리에 있어야 한다');
assert.ok(messages.some((m) => m.role === 'user' && /meet a friend today/.test(m.content)), '직전 학생 말이 히스토리에 있어야 한다');

assert.ok(systemPrompt.includes('TOP RULE'), '최우선 규칙 블록');
assert.ok(/FIRST react to and empathize with the exact thing the learner just said/i.test(systemPrompt), '방금 한 말에 먼저 반응');
assert.ok(/NEVER jump to an unrelated new topic/i.test(systemPrompt), '무관한 새 화제 금지');
assert.ok(/at most ONE short follow-up question/i.test(systemPrompt), '같은 주제 안 짧은 꼬리질문 1개');
// 최우선 규칙이 [SAY] 등 다른 지시보다 앞에 있어야 한다
assert.ok(systemPrompt.indexOf('TOP RULE') < systemPrompt.indexOf('[SAY]'), 'TOP RULE 이 맨 앞');

console.log('✅ tutor-continuity 4건 통과 — 히스토리 전달 + 직전 말 이어가기 최우선 규칙');
