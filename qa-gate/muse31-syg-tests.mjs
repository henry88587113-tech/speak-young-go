// 2026-12-31 🛠️ 뮤즈 자동검수 FAIL 31건 — 영고 4건 수리 회귀 테스트 (SW younggo-v67)
//   node qa-gate/muse31-syg-tests.mjs
//
//  #1 영어 미로 탈출(중등) m-g06 — 'I enjoy ___ to music.' (to 누락 수정 · 정답 listening)
//  #2 모의고사 어휘 문제 — 대상 단어에 밑줄(target) + 발문 '밑줄 친 단어' 통일
//  #3 모의고사 화면 — target 단어를 <u data-testid="mockexam-underline"> 로 그린다
//  #4 SW 캐시 younggo-v67
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const { ESCAPE_QUESTION_BANK } = await import("../src/lib/escapeQuestionBank.js");

// 1) 미로 m-g06
const mg06 = ESCAPE_QUESTION_BANK.find((q) => q.id === "m-g06");
assert.ok(mg06, "m-g06 존재");
assert.ok(mg06.prompt.includes("I enjoy ___ to music."), `m-g06 prompt: ${mg06.prompt}`);
assert.equal(mg06.answer, "listening");
assert.ok(!/I enjoy ___ music\./.test(mg06.prompt), "to 누락 문장 제거");
assert.ok(mg06.options.includes("listening"));
assert.equal(mg06.options.length, 4);

// 2) 모의고사 어휘 문제 target + 발문
const mock = root("src/pages/games/MockExamGame.jsx");
const expect = [
  ["The phenomenon attracted many scientists.", "phenomenon"],
  ["The scientist remained skeptical about the new theory.", "skeptical"],
  ["The painting has an abstract style.", "abstract"],
  ["The scientist proposed a new hypothesis.", "hypothesis"],
];
for (const [sentence, target] of expect) {
  const re = new RegExp(`sentence: ${JSON.stringify(sentence).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},\\s*target: "${target}"`);
  assert.match(mock, re, `${target} target 누락`);
}
assert.ok(!/question: "다음 단어의 뜻으로 알맞은 것은\?",\s*sentence: "The phenomenon/.test(mock), "Q1 발문은 밑줄 친 단어로");
assert.match(mock, /question: "밑줄 친 단어의 뜻으로 알맞은 것은\?", sentence: "The phenomenon attracted many scientists\."/);
assert.match(mock, /question: "밑줄 친 단어와 가장 비슷한 뜻은\?", sentence: "The painting has an abstract style\."/);

// 3) 밑줄 렌더
assert.match(mock, /data-testid="mockexam-underline"/);
assert.match(mock, /<u[\s\S]*?\{word\}[\s\S]*?<\/u>/);
assert.match(mock, /renderExamSentence\(q\.sentence, q\.target\)/);
assert.ok(!/function examTargetOf/.test(mock), "빈칸 문항 정답 단어는 밑줄로 그리지 않는다(target 만)");

// 4) SW 버전
assert.match(root("public/sw.js"), /const CACHE = 'younggo-v67';/);

console.log("영고 뮤즈 31건 수리 회귀 4건 PASS");
