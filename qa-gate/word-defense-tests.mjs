// 2026-12-28 👾 영고 몬스터 단어 막기 (Word Defense) 정식 탑재 회귀 테스트
//   node qa-gate/word-defense-tests.mjs
//
//  ① 시제 문제은행: Past·Present·Future 각 15 이상(합 45 이상) · 중복 0 · 빈 문장 0 · 영어 문장
//  ② 뜻 문제은행  : 60문항 이상 · 보기 정확히 3개 · 서로 다른 보기 · 정답 정확히 1개(answer ∉ wrong) · 중복 0
//  ③ 게임 규칙(순수 엔진): 문제 섞기 · 뜻 보기 섞기(정답 위치 0·1·2 모두 나옴) · 점수·속도·스폰·하트·읽어주기 언어
//  ④ i18n 7개 언어: wd.* 키 6개 언어 비어 있지 않음 · 비한국어 한글 누출 0 · {n} 변수 일치 · index.js 등록(id 는 영어 대체)
//  ⑤ 배선: #/game/word-defense 라우트 · 게임 허브 NEW 카드 · 3단계 안내 · 힌트 · 소리 토글 · 홈/앱설치
//  ⑥ 유료 API 0원: 화면·엔진에 fetch/http/AI/결제 호출 없음 · speechSynthesis 만 · SW younggo-v60
//  ⑦ 정답 정확히 1개 정적 검사: 모든 문항의 정답·오답이 겹치지 않고 한 문항에 정답은 하나뿐

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  WD_TENSE_KEYS,
  WD_TENSE_BANK,
  WD_MEANING_BANK,
  WD_MAX_HEARTS,
  WD_WAVE_KILLS,
  buildWordDefenseQueue,
  seededRng,
  shuffle,
  scoreForCombo,
  speedForWave,
  spawnIntervalForWave,
  maxAliveForWave,
  speakLocaleFor,
  answerLabelFor,
  cannonFontSizeFor,
} from "../src/lib/wordDefense.js";
import WD_MESSAGES from "../src/lib/i18n-messages/wordDefense.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (rel) => readFileSync(path.join(ROOT, "src", rel), "utf8");
const rootFile = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

const passed = [];
const ok = (name, fn) => {
  try {
    fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}`);
    console.error(`     ${e && e.message ? e.message : e}`);
    process.exitCode = 1;
  }
};
const hasKo = (s) => /[가-힣]/.test(String(s));
const hasLatin = (s) => /[A-Za-z]/.test(String(s));

console.log("👾 영고 몬스터 단어 막기 (Word Defense) 회귀 테스트");

console.log("== ① 시제 문제은행 (Past·Present·Future)");
ok("① Past·Present·Future 각 15문항 이상 · 합계 45문항 이상", () => {
  assert.deepEqual(WD_TENSE_KEYS, ["past", "present", "future"]);
  for (const key of WD_TENSE_KEYS) {
    assert.ok(Array.isArray(WD_TENSE_BANK[key]), `${key} 배열 아님`);
    assert.ok(WD_TENSE_BANK[key].length >= 15, `${key} ${WD_TENSE_BANK[key].length}문항 (15 이상 필요)`);
  }
  const total = WD_TENSE_KEYS.reduce((n, k) => n + WD_TENSE_BANK[k].length, 0);
  assert.ok(total >= 45, `시제 합계 ${total}문항 (45 이상 필요)`);
});
ok("① 시제 문장 — 빈 문장 0 · 영어 문장(한글 0) · 중복 0 · 마침표로 끝", () => {
  const seen = new Set();
  for (const key of WD_TENSE_KEYS) {
    for (const raw of WD_TENSE_BANK[key]) {
      const p = norm(raw);
      assert.ok(p.length >= 6, `너무 짧음: "${raw}"`);
      assert.ok(hasLatin(p) && !hasKo(p), `영어 문장 아님: "${raw}"`);
      assert.ok(/[.!?]$/.test(p), `문장 끝 부호 없음: "${raw}"`);
      assert.ok(!seen.has(p), `시제 문장 중복: "${p}"`);
      seen.add(p);
    }
  }
  assert.ok(seen.size >= 45, `시제 고유 문장 ${seen.size}개 (45 이상 필요)`);
});
ok("① 시제 문장 — 과거/현재/미래 사이 같은 문장 없음", () => {
  const sets = WD_TENSE_KEYS.map((k) => new Set(WD_TENSE_BANK[k].map(norm)));
  for (let i = 0; i < sets.length; i += 1) {
    for (let j = i + 1; j < sets.length; j += 1) {
      for (const p of sets[i]) assert.ok(!sets[j].has(p), `두 시제에 같은 문장: "${p}"`);
    }
  }
});

console.log("== ② 뜻 문제은행 (한국어 낱말·표현 → 영어 뜻 3지선다)");
ok("② 뜻 문항 60개 이상 · 모든 문항 정답 정확히 1개 · 보기 3개 서로 다름", () => {
  assert.ok(Array.isArray(WD_MEANING_BANK));
  assert.ok(WD_MEANING_BANK.length >= 60, `뜻 문항 ${WD_MEANING_BANK.length}개 (60 이상 필요)`);
  for (const [i, m] of WD_MEANING_BANK.entries()) {
    const where = `뜻 #${i + 1} "${m && m.prompt}"`;
    assert.ok(m && typeof m.prompt === "string" && norm(m.prompt), `${where}: prompt 없음`);
    assert.ok(typeof m.answer === "string" && norm(m.answer), `${where}: answer 없음`);
    assert.ok(Array.isArray(m.wrong) && m.wrong.length === 2, `${where}: 오답은 정확히 2개여야 함`);
    const choices = [norm(m.answer), ...m.wrong.map(norm)];
    assert.ok(choices.every((c) => c.length > 0), `${where}: 빈 보기`);
    assert.equal(new Set(choices).size, 3, `${where}: 보기가 겹침 [${choices.join(", ")}]`);
    const answerHits = choices.filter((c) => c === norm(m.answer));
    assert.equal(answerHits.length, 1, `${where}: 정답이 1개가 아님`);
    assert.ok(!m.wrong.map(norm).includes(norm(m.answer)), `${where}: 오답에 정답이 들어 있음`);
  }
});
ok("② 뜻 문항 — 한국어 prompt → 영어 정답·오답(한글 0) · prompt 중복 0 · 시제 문장과 겹침 0", () => {
  const seen = new Set();
  const tenseSet = new Set(WD_TENSE_KEYS.flatMap((k) => WD_TENSE_BANK[k].map((s) => norm(s).toLowerCase())));
  for (const m of WD_MEANING_BANK) {
    const p = norm(m.prompt);
    assert.ok(hasKo(p) && !hasLatin(p), `한국어 prompt 아님: "${p}"`);
    assert.ok(hasLatin(m.answer) && !hasKo(m.answer), `영어 정답 아님: "${m.answer}"`);
    for (const w of m.wrong) assert.ok(hasLatin(w) && !hasKo(w), `영어 오답 아님: "${w}"`);
    assert.ok(!seen.has(p), `뜻 prompt 중복: "${p}"`);
    assert.ok(!tenseSet.has(p.toLowerCase()), `시제 문장과 겹침: "${p}"`);
    seen.add(p);
  }
  assert.equal(seen.size, WD_MEANING_BANK.length);
});
ok("② 뜻 문항 — 보기 길이 1~20글자 · prompt → 정답 1:1(정답 두 개 없음)", () => {
  const map = new Map();
  for (const m of WD_MEANING_BANK) {
    for (const c of [m.answer, ...m.wrong]) {
      const n = norm(c).length;
      assert.ok(n >= 1 && n <= 20, `보기 길이 이상: "${c}" (${n}자)`);
    }
    const k = norm(m.prompt);
    if (map.has(k)) assert.equal(map.get(k), norm(m.answer), `"${m.prompt}" 정답이 둘!`);
    map.set(k, norm(m.answer));
  }
});

console.log("== ③ 게임 규칙 (순수 엔진)");
ok("③ buildWordDefenseQueue — 시제 45 + 뜻 66 = 111문항 · 모든 문항 정답 유효 · 중복 0", () => {
  const q = buildWordDefenseQueue({ rng: seededRng(20261228) });
  const total = WD_TENSE_KEYS.reduce((n, k) => n + WD_TENSE_BANK[k].length, 0) + WD_MEANING_BANK.length;
  assert.equal(q.length, total);
  assert.ok(q.length >= 111, `문항 수 ${q.length} (111 이상 필요)`);
  assert.equal(new Set(q.map((x) => x.kind + "|" + x.prompt)).size, q.length, "큐에 중복 문항");
  for (const item of q) {
    if (item.kind === "tense") {
      assert.ok([0, 1, 2].includes(item.ans), `시제 정답 인덱스 이상: ${item.ans}`);
      assert.ok(WD_TENSE_BANK[WD_TENSE_KEYS[item.ans]].includes(item.prompt), `시제 정답 시제 불일치: ${item.prompt}`);
    } else {
      assert.equal(item.choices.length, 3, `뜻 보기 3개 아님: ${item.prompt}`);
      assert.equal(new Set(item.choices).size, 3, `뜻 보기 중복: ${item.prompt}`);
      assert.ok([0, 1, 2].includes(item.ans), `뜻 정답 인덱스 이상: ${item.ans}`);
      const orig = WD_MEANING_BANK.find((m) => m.prompt === item.prompt);
      assert.ok(orig, `원본에 없는 뜻 문항: ${item.prompt}`);
      assert.equal(item.choices[item.ans], orig.answer, `뜻 정답 불일치: ${item.prompt}`);
      assert.equal(item.choices.filter((c) => c === orig.answer).length, 1, `뜻 정답 2개: ${item.prompt}`);
    }
  }
});
ok("③ 뜻 보기 섞기 — 정답 위치 0·1·2 모두 나옴 · 같은 seed 는 같은 순서 · 다른 seed 는 다른 순서", () => {
  const pos = new Set();
  for (let s = 1; s <= 30; s += 1) {
    const q = buildWordDefenseQueue({ rng: seededRng(s) });
    q.filter((x) => x.kind === "meaning").forEach((x) => pos.add(x.ans));
  }
  assert.deepEqual([...pos].sort(), [0, 1, 2], `뜻 정답 위치가 한 곳에 몰림: ${[...pos].join(",")}`);
  const a = buildWordDefenseQueue({ rng: seededRng(77) });
  const b = buildWordDefenseQueue({ rng: seededRng(77) });
  const c = buildWordDefenseQueue({ rng: seededRng(78) });
  assert.equal(JSON.stringify(a), JSON.stringify(b), "같은 seed 인데 큐가 바뀜");
  assert.notEqual(JSON.stringify(a), JSON.stringify(c), "다른 seed 인데 큐가 같음");
  const sh = shuffle([1, 2, 3, 4, 5], seededRng(3));
  assert.deepEqual(sh.slice().sort(), [1, 2, 3, 4, 5], "섞다가 원소를 잃음");
});
ok("③ 점수·속도·스폰·동시 몬스터·하트·웨이브 상수", () => {
  assert.equal(WD_MAX_HEARTS, 3);
  assert.equal(WD_WAVE_KILLS, 5);
  assert.equal(scoreForCombo(0), 10);
  assert.equal(scoreForCombo(1), 12);
  assert.equal(scoreForCombo(9), 28);
  assert.equal(scoreForCombo(20), 28, "콤보 보너스는 9까지");
  assert.equal(scoreForCombo(-3), 10);
  assert.equal(speedForWave(1), 24);
  assert.equal(speedForWave(2), 29);
  assert.equal(speedForWave(5), 44);
  assert.ok(Math.abs(spawnIntervalForWave(1) - 3.0) < 1e-9);
  assert.ok(spawnIntervalForWave(2) < 3.0);
  assert.ok(spawnIntervalForWave(50) >= 1.6, "스폰 간격 최소 1.6초");
  assert.equal(maxAliveForWave(1), 3);
  assert.equal(maxAliveForWave(3), 3);
  assert.equal(maxAliveForWave(4), 4);
});
ok("③ 읽어주기 언어(무료 speechSynthesis) · 정답 라벨 · 대포 글씨 크기", () => {
  assert.equal(speakLocaleFor("tense"), "en-US");
  assert.equal(speakLocaleFor("meaning"), "ko-KR");
  const labels = ["Past", "Present", "Future"];
  assert.equal(answerLabelFor({ kind: "tense", ans: 1 }, labels), "Present");
  assert.equal(answerLabelFor({ kind: "meaning", ans: 2, choices: ["cat", "dog", "bird"] }, labels), "bird");
  assert.equal(answerLabelFor(null, labels), "");
  assert.equal(cannonFontSizeFor("cat"), "21px");
  assert.equal(cannonFontSizeFor("apple"), "17px");
  assert.equal(cannonFontSizeFor("wake up"), "14px");
  assert.equal(cannonFontSizeFor("Good luck"), "12px");
});

console.log("== ④ i18n 7개 언어 (ko·en·ja·zh·es·vi + id 는 영어 대체)");
ok("④ wd.* 키 — 6개 언어 비어 있지 않음 · 비한국어 한글 누출 0 · {n} 변수 일치", () => {
  const keys = Object.keys(WD_MESSAGES);
  assert.ok(keys.length >= 30, `문구 키가 너무 적음: ${keys.length}`);
  for (const k of keys) {
    assert.ok(k.startsWith("wd."), `wd. 접두사 아님: ${k}`);
    const list = WD_MESSAGES[k];
    assert.ok(Array.isArray(list) && list.length === 6, `${k} 길이 오류`);
    for (let i = 0; i < 6; i += 1) assert.ok(typeof list[i] === "string" && list[i].trim().length > 0, `${k}[${i}] 빈 값`);
    const vars = (s) => (s.match(/\{(\w+)\}/g) || []).sort().join(",");
    for (let i = 1; i < 6; i += 1) {
      assert.ok(!hasKo(list[i]), `${k}[${i}] 한글 누출: ${list[i]}`);
      assert.equal(vars(list[i]), vars(list[0]), `${k}[${i}] 변수 불일치: ${list[i]}`);
      assert.notEqual(list[i], list[0], `${k}[${i}] 가 한국어 원문 그대로`);
    }
  }
  assert.equal(WD_MESSAGES["wd.title"][0], "몬스터 단어 막기");
  assert.equal(WD_MESSAGES["wd.title"][1], "Monster Word Defense");
  assert.equal(WD_MESSAGES["wd.tensePast"][1], "Past");
  assert.equal(WD_MESSAGES["wd.tensePresent"][1], "Present");
  assert.equal(WD_MESSAGES["wd.tenseFuture"][1], "Future");
});
ok("④ i18n 표가 index.js 에 등록됨 (7개 언어 팩 반영 · id 는 영어 대체 · 기존 gp, rewards 순서 유지)", () => {
  const indexSrc = src("lib/i18n-messages/index.js");
  assert.ok(/import wordDefense from "\.\/wordDefense"/.test(indexSrc));
  // 2026-12-28 링고 매치·워드 레인(lingo) 표가 wordDefense 뒤·gp 앞에 추가됨 — 기존 gp, rewards 순서는 그대로 유지
  assert.ok(/sentenceGuide, wordDefense, (lingo, )?gp, rewards\]/.test(indexSrc));
  assert.ok(/gp, rewards\]/.test(indexSrc), "기존 gp, rewards] 등록 유지");
});
ok("④ 페이지가 쓰는 wd.* 키가 모두 문구 표에 있다", () => {
  const page = src("pages/games/WordDefenseGame.jsx");
  const keys = Array.from(new Set(Array.from(page.matchAll(/["'](wd\.[A-Za-z0-9_]+)["']/g)).map((m) => m[1])));
  assert.ok(keys.length >= 25, `페이지에서 찾은 키 ${keys.length}개`);
  const missing = keys.filter((k) => !(k in WD_MESSAGES));
  assert.deepEqual(missing, [], `문구 표에 없는 키: ${missing.join(", ")}`);
  for (const k of ["wd.tensePast", "wd.tensePresent", "wd.tenseFuture", "wd.guide1Title", "wd.guide2Title", "wd.guide3Title", "wd.hintLabel"]) {
    assert.ok(keys.includes(k), `페이지에 ${k} 사용 없음`);
  }
});

console.log("== ⑤ 배선 (라우트 · 게임 허브 · 3단계 안내 · 훅)");
ok("⑤ App.jsx: WordDefenseGame import · /game/word-defense 라우트", () => {
  const app = src("App.jsx");
  assert.ok(app.includes("import WordDefenseGame from './pages/games/WordDefenseGame';"));
  assert.ok(/<Route path="\/game\/word-defense" element=\{<WordDefenseGame \/>\}/.test(app));
});
ok("⑤ GameHub.jsx: 허브 맨 위 NEW 카드 → /game/word-defense (wd.title · wd.hubDesc)", () => {
  const hub = src("pages/GameHub.jsx");
  assert.ok(hub.includes('data-testid="hub-word-defense"'), "허브 카드 없음");
  assert.ok(hub.includes('to="/game/word-defense"'), "허브 링크 없음");
  assert.ok(hub.includes('t("wd.title")') && hub.includes('t("wd.hubDesc")'));
  // 게임 목록(기존 15게임 GAME_LIST)은 건드리지 않는다
  assert.ok(src("lib/gameData.js").includes("export const GAME_LIST = ["));
  assert.ok(!src("lib/gameData.js").includes("word_defense"), "GAME_LIST 를 건드렸다(기존 15게임 테스트 보존)");
});
ok("⑤ WordDefenseGame — 3단계 안내 · ❓ 다시 보기 · 3색 대포 · 힌트 · 게임오버 · 다시하기 · 소리 토글 · 홈/앱설치", () => {
  const page = src("pages/games/WordDefenseGame.jsx");
  for (const id of [
    'data-testid="wd-root"',
    'data-testid="wd-guide"',
    'data-testid="wd-guide-emoji"',
    'data-testid="wd-guide-title"',
    'data-testid="wd-guide-desc"',
    'data-testid="wd-guide-prev"',
    'data-testid="wd-guide-next"',
    'data-testid="wd-guide-step"',
    'data-testid="wd-help-btn"',
    'data-testid="wd-sound-btn"',
    'data-testid="wd-home-link"',
    'data-testid="wd-install-btn"',
    'data-testid="wd-score"',
    'data-testid="wd-combo"',
    'data-testid="wd-hearts"',
    'data-testid="wd-wave"',
    'data-testid="wd-stage"',
    'data-testid="wd-gameover"',
    'data-testid="wd-go-score"',
    'data-testid="wd-go-wave"',
    'data-testid="wd-best"',
    'data-testid="wd-again-btn"',
    'data-testid="wd-togames-btn"',
    'data-testid="wd-cannons"',
    'data-testid={`wd-cannon-${i}`}',
    'data-testid={`wd-hint-${i}`}',
  ]) {
    assert.ok(page.includes(id), `${id} 없음`);
  }
  assert.ok(page.includes("wd-flashG"), "오답 초록 힌트 애니메이션 없음");
  assert.ok(page.includes("wd-flashR"), "오답 빨강 애니메이션 없음");
  assert.ok(page.includes("wd-off"), "대포 비활성 표시 없음");
  assert.ok(page.includes("recordGameComplete"), "학습 보상 자동 적립 미연결");
  assert.ok(page.includes("speechSynthesis"), "읽어주기(speechSynthesis) 없음");
  assert.ok(page.includes("window.__WD"), "검증용 __WD 훅 없음");
  assert.ok(page.includes("buildWordDefenseQueue"), "문제 큐 엔진 미사용");
  assert.ok(page.includes('dir="ltr"'), "ltr 고정 필요");
  assert.ok(page.includes("guideStep < 2") && page.includes("setGuideStep"), "3단계 안내 이동 없음");
  assert.ok(page.includes('Link to="/games"'), "홈(게임 목록) 복귀 링크 없음");
  assert.ok(page.includes("InstallUX"), "앱 설치 안내(InstallUX) 연결 없음");
});
ok("⑤ 엔진 lib — 유료 API·네트워크 없음 · speechSynthesis·localStorage 만", () => {
  for (const [name, code] of [["pages/games/WordDefenseGame.jsx", src("pages/games/WordDefenseGame.jsx")], ["lib/wordDefense.js", src("lib/wordDefense.js")], ["data/wordDefenseQuestions.js", src("data/wordDefenseQuestions.js")]]) {
    assert.ok(!/\bfetch\s*\(/.test(code), `${name}: fetch 호출 있음`);
    assert.ok(!/https?:\/\//.test(code), `${name}: 외부 URL 있음`);
    assert.ok(!/gemini|openai|stripe|elevenlabs/i.test(code), `${name}: 유료 API 언급`);
    assert.ok(!/\/api\//.test(code), `${name}: API 경로 있음`);
  }
});
ok("⑤ 서비스워커 캐시 버전 = younggo-v61 (새 캐시 반영)", () => {
  const sw = rootFile("public/sw.js");
  const m = sw.match(/const CACHE = 'younggo-v(\d+)';/);
  assert.ok(m && Number(m[1]) >= 61, "SW 버전 불일치");
  assert.ok(sw.includes("몬스터 단어 막기"), "SW 변경 이력에 단어 막기 없음");
});

console.log("== ⑥ 정답 정확히 1개 — 전체 문항 전수 검사");
ok("⑥ 모든 문항(시제 45 + 뜻 66)을 실제 큐로 만들어 정답이 항상 1개인지 전수 확인", () => {
  const q = buildWordDefenseQueue({ rng: seededRng(9) });
  let checked = 0;
  for (const item of q) {
    if (item.kind === "tense") {
      assert.equal(WD_TENSE_BANK[WD_TENSE_KEYS[item.ans]].filter((p) => p === item.prompt).length, 1, `시제 정답 1개 아님: ${item.prompt}`);
    } else {
      const orig = WD_MEANING_BANK.find((m) => m.prompt === item.prompt);
      assert.equal(item.choices.filter((c) => c === orig.answer).length, 1, `뜻 정답 1개 아님: ${item.prompt}`);
    }
    checked += 1;
  }
  assert.ok(checked >= 111, `검사 문항 ${checked}`);
  console.log(`     ${checked}문항 전수 · 정답 1개 · 보기 겹침 0`);
});

console.log(`\n👾 몬스터 단어 막기 회귀 테스트: ${passed.length}건 통과${process.exitCode ? " (실패 있음)" : " · 실패 0"}`);
