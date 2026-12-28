// 2026-12-28 🧩🌧️ 영고 링고 매치 · 링고 클릭: 워드 레인 정식 탑재 회귀 테스트
//   node qa-gate/lingo-games-tests.mjs
//
//  ① 게임 HTML 2종(public/games/lingo-match.html · word-rain.html): 기본 언어 en · 금지 상표어 0 · 외부 URL 0
//  ② 단어장 69개(두 게임 동일 · w·ko 누락 0) + 원어민 Edge-TTS MP3 138개(ko-KR·en-US) 존재 · 크기 > 1KB
//  ③ MP3 재생 경로: ../audio/lingo/{word}_{en|ko}.mp3 + speechSynthesis 폴백
//  ④ 3단계 안내 카드 · 진행 중 설정 변경 확인 모달(문구 정확) · 게임 완료 postMessage
//  ⑤ 🎵 Web Audio BGM(₩0 · 덕킹 0.36 / 0.06 / 0) · 🎤 마이크 0 · 토글 · 워드 레인 Chrome으로 열기 토스트
//  ⑥ 배선: #/game/lingo-match · #/game/word-rain 라우트(전체 화면) · 게임 허브 NEW 카드 2개
//  ⑦ 학습 보상(recordGameComplete) · 통합 학습 이력(student_history · site younggo) · LearningResult 저장 배선
//  ⑧ i18n 7개 언어(lg.*) — 빈 값 0 · 한글 누출 0 · {n} 일치
//  ⑨ 유료 API 0원 · SW younggo-v62+

import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import lingo from "../src/lib/i18n-messages/lingo.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (rel) => readFileSync(path.join(ROOT, "src", rel), "utf8");
const rootFile = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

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

const LM = rootFile("public/games/lingo-match.html");
const WR = rootFile("public/games/word-rain.html");
const PAGE = src("pages/games/LingoGamePage.jsx");
const FORBIDDEN = ["사천성", "산성비", "한컴", "VocaDrop", "Shisen"];

function wordsOf(html) {
  const m = html.match(/var WORDS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(m, "WORDS 배열 없음");
  const rows = [...m[1].matchAll(/\{w:'([^']+)',\s*ko:'([^']+)'/g)].map((x) => ({ w: x[1], ko: x[2] }));
  return rows;
}

console.log("🧩🌧️ 영고 링고 매치 · 워드 레인 회귀 테스트");

console.log("== ① 게임 HTML 2종 (기본 언어 · 금지 상표어 · 외부 URL)");
ok("① 게임 HTML 2종 존재 · 영고 기본 언어 = en (data-default-lang)", () => {
  assert.ok(LM.length > 50000, "lingo-match.html 너무 작음");
  assert.ok(WR.length > 50000, "word-rain.html 너무 작음");
  assert.ok(LM.includes('data-default-lang="en"'), "lingo-match 기본 언어 en 아님");
  assert.ok(WR.includes('data-default-lang="en"'), "word-rain 기본 언어 en 아님");
  assert.ok(/<title>[^<]*링고 매치/.test(LM), "lingo-match 제목 누락");
  assert.ok(/<title>[^<]*워드 레인/.test(WR), "word-rain 제목 누락");
});
ok("① 금지 상표어 0건 (사천성·산성비·한컴·VocaDrop·Shisen)", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    for (const bad of FORBIDDEN) {
      assert.ok(!html.toLowerCase().includes(bad.toLowerCase()), `${name}: 금지어 ${bad}`);
    }
  }
});
ok("① 게임 HTML 에 외부 URL(http:// · https:// · fetch( · XMLHttpRequest) 0건", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    assert.ok(!/https?:\/\//i.test(html), `${name}: 외부 URL`);
    assert.ok(!/\bfetch\s*\(/.test(html), `${name}: fetch 호출`);
    assert.ok(!/XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(html), `${name}: 네트워크 객체`);
  }
});

console.log("== ② 단어장 69개 + 원어민 MP3 138개");
ok("② 단어장 69개 · 두 게임 동일 · w·ko 누락 0", () => {
  const a = wordsOf(LM), b = wordsOf(WR);
  assert.equal(a.length, 69, `lingo-match 단어 ${a.length}`);
  assert.equal(b.length, 69, `word-rain 단어 ${b.length}`);
  const mapA = Object.fromEntries(a.map((x) => [x.w, x.ko]));
  const mapB = Object.fromEntries(b.map((x) => [x.w, x.ko]));
  assert.deepEqual(Object.keys(mapA).sort(), Object.keys(mapB).sort(), "두 게임 단어장 내용 다름");
  for (const w of Object.keys(mapA)) assert.equal(mapA[w], mapB[w], `두 게임의 ${w} 한국어 뜻이 다름`);
  assert.equal(new Set(a.map((x) => x.w)).size, 69, "영단어 중복");
  for (const x of a) assert.ok(x.w && x.ko && /[가-힣]/.test(x.ko), `ko 누락: ${x.w}`);
});
ok("② 원어민 Edge-TTS MP3 138개(69단어 × ko·en) 존재 · 각 1KB 이상", () => {
  const words = wordsOf(WR);
  let n = 0;
  for (const { w } of words) {
    for (const l of ["ko", "en"]) {
      const p = path.join(ROOT, "public", "audio", "lingo", `${w}_${l}.mp3`);
      assert.ok(existsSync(p), `MP3 없음: ${w}_${l}.mp3`);
      assert.ok(statSync(p).size > 1000, `MP3 너무 작음: ${w}_${l}.mp3 (${statSync(p).size}B)`);
      n += 1;
    }
  }
  assert.equal(n, 138, `MP3 개수 ${n}`);
});

console.log("== ③ MP3 재생 경로 + TTS 폴백");
ok("③ AUDIO_BASE '../audio/lingo/' · {word}_{lang}.mp3 · SpeechSynthesis 폴백 · mp3El.play()", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    assert.ok(html.includes("var AUDIO_BASE = '../audio/lingo/';"), `${name}: AUDIO_BASE`);
    assert.ok(html.includes("+ '_' + al + '.mp3'"), `${name}: mp3 파일명 규칙`);
    assert.ok(/\.play\(\)/.test(html), `${name}: audio.play()`);
    assert.ok(html.includes("fallbackTts"), `${name}: speechSynthesis 폴백 없음`);
    assert.ok(/addEventListener\('error'/.test(html), `${name}: mp3 오류 폴백 없음`);
  }
});

console.log("== ④ 3단계 안내 카드 · 확인 모달 · 완료 postMessage");
ok("④ 링고 매치 3단계 안내 카드 + 언어 3버튼(한국어·영어·한·영) + 격자 3종 + L1·L2·L3", () => {
  for (const s of ["같은 짝을 찾아요", "카드 두 장을 눌러 이어요", "다 지우면 클리어!"]) {
    assert.ok(LM.includes(s), `안내 문구 누락: ${s}`);
  }
  for (const s of ['data-lang="ko"', 'data-lang="en"', 'data-lang="both"', 'data-grid="4x4"', 'data-grid="6x4"', 'data-grid="6x6"', 'data-level="1"', 'data-level="2"', 'data-level="3"']) {
    assert.ok(LM.includes(s), `버튼 누락: ${s}`);
  }
});
ok("④ 워드 레인 3단계 안내 카드 + 🎤 말하기 + visualViewport 컴팩트 + 카드 겹침 방지", () => {
  for (const s of ["단어가 천천히 내려와요", "입력하거나 🎤 말하기로 말해요", "빨간 선에 닿기 전에!"]) {
    assert.ok(WR.includes(s), `안내 문구 누락: ${s}`);
  }
  assert.ok(WR.includes("🎤") && WR.includes("micBtn"), "🎤 말하기 버튼 없음");
  assert.ok(WR.includes("visualViewport"), "visualViewport 없음");
  assert.ok(WR.includes("overlapsAnyCard") && WR.includes("CARD_MARGIN"), "카드 겹침 방지 없음");
});
ok("④ 진행 중 확인 모달 — 문구 정확히 · [계속 하기] / [바꾸기] · 두 게임 모두", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    assert.ok(html.includes("진행 중인 게임을 바꿀까요?"), `${name}: 확인 제목`);
    assert.ok(html.includes("지금까지 진행한 판이 처음부터 다시 시작됩니다."), `${name}: 확인 안내`);
    assert.ok(html.includes(">계속 하기<"), `${name}: 계속 하기 버튼`);
    assert.ok(html.includes(">바꾸기<"), `${name}: 바꾸기 버튼`);
    assert.ok(html.includes("requestConfigChange") || html.includes("requestSettingChange"), `${name}: 진행 중 가로채기 없음`);
    assert.ok(html.includes("isInProgress"), `${name}: isInProgress 없음`);
  }
});
ok("④ 게임 완료 → 부모로 postMessage(LINGO_GAME_COMPLETE) (두 게임 모두)", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    assert.ok(html.includes("LINGO_GAME_COMPLETE"), `${name}: postMessage 타입`);
    assert.ok(html.includes("window.parent.postMessage"), `${name}: 부모 알림 없음`);
  }
  assert.ok(LM.includes("notifyComplete"), "lingo-match notifyComplete 없음");
  assert.ok(/words:\s*recs/.test(LM), "lingo-match 단어 기록 누락");
  assert.ok(/words:S\.solvedWords/.test(WR), "word-rain 단어 기록 누락");
});

console.log("== ⑤ BGM(₩0) · 덕킹 · 토글 · Chrome으로 열기");
ok("⑤ Web Audio BGM 자체 합성 + 덕킹 볼륨 0.36 / 0.06 / 0 + 🎵 토글 (두 게임 모두)", () => {
  for (const [name, html] of [["lingo-match", LM], ["word-rain", WR]]) {
    assert.ok(html.includes("BGM_VOL = { normal: 0.36, duck: 0.06, mic: 0 }"), `${name}: 덕킹 볼륨`);
    assert.ok(html.includes("createDynamicsCompressor"), `${name}: DynamicsCompressor 없음`);
    assert.ok(html.includes("bgmBtn"), `${name}: 🎵 토글 버튼`);
    assert.ok(html.includes("bgmSpeech(true)"), `${name}: 발음 중 덕킹 훅`);
    assert.ok(name === "word-rain" ? html.includes("bgmDuck('mic', true)") : true, `${name}: 마이크 덕킹 훅`);
    assert.ok(html.includes("bgmStart()"), `${name}: 첫 제스처 시작`);
    assert.ok(/createOscillator/.test(html), `${name}: Web Audio 합성`);
  }
  assert.ok(LM.includes("lingoMatch_bgm") && WR.includes("wr_bgm"), "BGM localStorage 키");
});
ok("⑤ 워드 레인 — 마이크 차단/미지원 시 'Chrome으로 열기' 1탭 안내 토스트", () => {
  assert.ok(WR.includes("Chrome으로 열기"), "Chrome으로 열기 문구");
  assert.ok(WR.includes("toastActionBtn"), "토스트 액션 버튼");
  assert.ok(WR.includes("kakaotalk://web/openExternal") && WR.includes("intent://"), "외부 브라우저 열기 링크");
});

console.log("== ⑥ 배선 (라우트 · 게임 허브 카드)");
ok("⑥ #/game/lingo-match · #/game/word-rain 라우트 (AppLayout 밖 전체 화면)", () => {
  const app = src("App.jsx");
  assert.ok(app.includes("import LingoGamePage from './pages/games/LingoGamePage'"), "LingoGamePage import 없음");
  assert.ok(app.includes('path="/game/lingo-match"'), "lingo-match 라우트 없음");
  assert.ok(app.includes('path="/game/word-rain"'), "word-rain 라우트 없음");
  // 두 라우트가 </Route> (AppLayout 닫힘) 뒤에 있어야 네비게이션 없이 전체 화면
  const afterLayout = app.slice(app.indexOf("path=\"/battle/s/:code\""));
  assert.ok(afterLayout.includes('path="/game/lingo-match"') && afterLayout.includes('path="/game/word-rain"'), "전체 화면 라우트 위치 아님");
});
ok("⑥ 게임 허브 NEW 카드 2개 (hub-lingo-match · hub-word-rain · lg.* 문구)", () => {
  const hub = src("pages/GameHub.jsx");
  assert.ok(hub.includes('to="/game/lingo-match"') && hub.includes('data-testid="hub-lingo-match"'), "링고 매치 카드 없음");
  assert.ok(hub.includes('to="/game/word-rain"') && hub.includes('data-testid="hub-word-rain"'), "워드 레인 카드 없음");
  assert.ok(hub.includes('t("lg.matchTitle")') && hub.includes('t("lg.rainTitle")'), "카드 문구 키 없음");
  assert.ok(hub.includes('t("lg.hubMatchDesc")') && hub.includes('t("lg.hubRainDesc")'), "카드 설명 키 없음");
});

console.log("== ⑦ 학습 보상 · 통합 이력 · LearningResult 저장 배선");
ok("⑦ LingoGamePage — recordGameComplete + saveGameResult(로그인) + recordUnifiedSession(비로그인 대기열)", () => {
  assert.ok(PAGE.includes('from "@/lib/rewards"') && PAGE.includes("recordGameComplete"), "recordGameComplete 없음");
  assert.ok(PAGE.includes('from "@/lib/saveGameResult"') && PAGE.includes("saveGameResult("), "saveGameResult 없음");
  assert.ok(PAGE.includes('from "@/lib/unifiedHistory"') && PAGE.includes("recordUnifiedSession"), "recordUnifiedSession 없음");
  assert.ok(PAGE.includes('site: "younggo"'), "통합 이력 site=younggo 없음");
  assert.ok(PAGE.includes("LINGO_GAME_COMPLETE"), "postMessage 타입 없음");
  assert.ok(PAGE.includes("e.source !== frame.contentWindow"), "메시지 출처 확인 없음");
  assert.ok(PAGE.includes("user && user.id"), "로그인 분기 없음");
});
ok("⑦ 게임 유형 = lingo_match / word_rain + 통합 이력 라벨 등록", () => {
  assert.ok(PAGE.includes('gameType: "lingo_match"') && PAGE.includes('gameType: "word_rain"'), "gameType 상수");
  const uh = src("lib/unifiedHistory.js");
  assert.ok(/lingo_match\s*:\s*'[^']*링고 매치/.test(uh), "lingo_match 라벨 없음");
  assert.ok(/word_rain\s*:\s*'[^']*워드 레인/.test(uh), "word_rain 라벨 없음");
});
ok("⑦ i18n-messages/index.js 에 lingo 표 등록", () => {
  const idx = src("lib/i18n-messages/index.js");
  assert.ok(idx.includes('from "./lingo"'), "lingo import 없음");
  assert.ok(/TABLES\s*=\s*\[[^\]]*lingo/.test(idx), "TABLES 에 lingo 없음");
});

ok("⑦ 통합 이력 직접 쓰기 실패(커스텀 도메인 403) → github.io lingo-writer.html 대신 쓰기 폴백", () => {
  const uh = src("lib/unifiedHistory.js");
  const wr = src("lib/unifiedHistoryWriter.js");
  assert.ok(uh.includes('from "./unifiedHistoryWriter"'), "writer import 없음");
  assert.ok(uh.includes("writeUnifiedViaWriter(key,"), "recordUnifiedSession 폴백 없음");
  assert.ok(wr.includes("LINGO_HISTORY_WRITE") && wr.includes("LINGO_HISTORY_WRITE_RESULT"), "postMessage 프로토콜 없음");
  assert.ok(wr.includes("henry88587113-tech.github.io"), "writer origin 없음");
  assert.ok(wr.includes("lingo-writer.html"), "writer 페이지 경로 없음");
});
ok("④ 확인 모달 동안 타이머·낙하 정지 (LM pausedConfirm · WR paused)", () => {
  assert.ok(LM.includes("if(S.pausedConfirm) return Math.max(0, S.timeLimit*1000 - Math.max(0, S.pauseRemain));"), "LM elapsedMs 정지 없음");
  assert.ok(WR.includes("S.wasPausedBeforeConfirm = S.paused;") && WR.includes("S.paused = true; S.lastTs = 0;"), "WR 모달 중 일시정지 없음");
});

console.log("== ⑧ i18n 7개 언어 (ko·en·ja·zh·es·vi + id 영어 대체)");
ok("⑧ lg.* — 6개 언어 빈 값 0 · 비한국어 한글 누출 0 · {n} 일치", () => {
  const keys = Object.keys(lingo);
  assert.ok(keys.length >= 10, `키 ${keys.length}`);
  for (const k of keys) {
    const row = lingo[k];
    assert.ok(Array.isArray(row) && row.length === 6, `${k}: 6개 언어 아님`);
    row.forEach((v, i) => {
      assert.ok(typeof v === "string" && v.length > 0, `${k}[${i}] 빈 값`);
      if (i > 0) assert.ok(!/[가-힣]/.test(v), `${k}[${i}] 한글 누출: ${v}`);
      if (row[0].includes("{n}")) assert.ok(v.includes("{n}"), `${k}[${i}] {n} 누락`);
    });
  }
  for (const need of ["lg.matchTitle", "lg.rainTitle", "lg.hubMatchDesc", "lg.hubRainDesc", "lg.rewardToast", "lg.homeAria"]) {
    assert.ok(lingo[need], `${need} 없음`);
  }
});

console.log("== ⑨ 유료 API 0원 · SW 버전");
ok("⑨ LingoGamePage · 게임 HTML 에 유료 API(gemini·openai·stripe·elevenlabs·유료 URL) 0건", () => {
  for (const [name, code] of [["LingoGamePage.jsx", PAGE], ["lingo-match.html", LM], ["word-rain.html", WR]]) {
    assert.ok(!/gemini|openai|stripe|elevenlabs/i.test(code), `${name}: 유료 API 언급`);
  }
  assert.ok(!/https?:\/\//i.test(PAGE), "LingoGamePage 에 외부 URL");
});
ok("⑨ 서비스워커 캐시 버전 = younggo-v62+ · 변경 이력에 링고 매치", () => {
  const sw = rootFile("public/sw.js");
  const m = sw.match(/const CACHE = 'younggo-v(\d+)';/);
  assert.ok(m && Number(m[1]) >= 62, `SW 버전 ${m ? m[0] : "없음"} (v62 이상 필요)`);
  assert.ok(sw.includes("링고 매치"), "SW 변경 이력에 링고 매치 없음");
});

console.log(`\n🧩 링고 매치 · 워드 레인 회귀 테스트: ${passed.length}건 통과${process.exitCode ? " (실패 있음)" : " · 실패 0"}`);
