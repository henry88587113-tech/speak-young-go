// 2026-12-26 🃏 고스톱식 "탭 = 즉시 시작" — 마지막으로 고른 게임·모드·난이도를 기억한다.
//   · 게임 목록(/games)에서 게임 카드를 누르면 모드→난이도 2화면을 매번 거치지 않고
//     마지막 선택(모드 study|exam · 난이도 beginner|intermediate|advanced)으로 바로 시작한다.
//   · 모드·난이도는 [모드·난이도 바꾸기] 버튼으로 언제든 바꿀 수 있다(기존 2단계 화면 그대로).
//   · 실시간 대결방(mode=team|solo, room=...) 흐름은 건드리지 않는다 — 이 저장소는 GameHub 의
//     일반 학습/시험 게임 시작에만 쓴다.
//   · 순수 JS — Node 회귀 테스트(qa-gate/gostop-1226-tests.mjs)에서 그대로 import 한다.

export const LAST_PLAY_KEY = "syg.lastPlay.v1";
export const LAST_PLAY_LEVELS = ["beginner", "intermediate", "advanced"];
export const LAST_PLAY_MODES = ["study", "exam"];
export const DEFAULT_LAST_PLAY = Object.freeze({ gameId: "image_click", mode: "study", level: "beginner" });

// GameHub 게임 카드(GAME_LIST)의 id ↔ 경로. 게임을 새로 추가하면 여기에도 한 줄.
export const LAST_PLAY_GAMES = Object.freeze({
  image_click: { path: "/game/image-click", emoji: "🖼️" },
  card_flip: { path: "/game/card-flip", emoji: "🃏" },
  typing: { path: "/game/typing", emoji: "⌨️" },
  spelling: { path: "/game/spelling", emoji: "🔡" },
  fill_blank: { path: "/game/fill-blank", emoji: "📝" },
  sentence_order: { path: "/game/sentence-order", emoji: "📋" },
  pattern: { path: "/game/pattern", emoji: "🔄" },
  timed_quiz: { path: "/game/timed-quiz", emoji: "⏰" },
  pattern_training: { path: "/game/pattern-training", emoji: "📚" },
  shadowing: { path: "/game/shadowing", emoji: "🎤" },
  pattern_expansion: { path: "/game/pattern-expansion", emoji: "📈" },
  vocab_match: { path: "/game/vocab-match", emoji: "🧩" },
  synonym_hunt: { path: "/game/synonym-hunt", emoji: "🔎" },
  context_vocab: { path: "/game/context-vocab", emoji: "📖" },
  mock_exam: { path: "/game/mock-exam", emoji: "📄" },
});

function safeStorage() {
  try {
    return typeof globalThis !== "undefined" ? globalThis.localStorage : undefined;
  } catch {
    return undefined;
  }
}

export function normalizeLastPlay(value) {
  const src = value && typeof value === "object" ? value : {};
  const gameId = LAST_PLAY_GAMES[src.gameId] ? src.gameId : DEFAULT_LAST_PLAY.gameId;
  const mode = LAST_PLAY_MODES.includes(src.mode) ? src.mode : DEFAULT_LAST_PLAY.mode;
  const level = LAST_PLAY_LEVELS.includes(src.level) ? src.level : DEFAULT_LAST_PLAY.level;
  return { gameId, mode, level };
}

export function readLastPlay(storage = safeStorage()) {
  try {
    const raw = storage && typeof storage.getItem === "function" ? storage.getItem(LAST_PLAY_KEY) : null;
    if (!raw) return { ...DEFAULT_LAST_PLAY };
    return normalizeLastPlay(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_LAST_PLAY };
  }
}

export function writeLastPlay(patch, storage = safeStorage()) {
  const current = readLastPlay(storage);
  const next = normalizeLastPlay({ ...current, ...(patch && typeof patch === "object" ? patch : {}) });
  try {
    if (storage && typeof storage.setItem === "function") storage.setItem(LAST_PLAY_KEY, JSON.stringify(next));
  } catch {
    /* 저장소 장애 — 기억만 못 할 뿐 게임은 그대로 진행 */
  }
  return next;
}

/** 게임 화면 주소 — 기존 GameHub 와 같은 `?level=...&mode=...` 형식 그대로 */
export function lastPlayUrl(value) {
  const last = normalizeLastPlay(value);
  const game = LAST_PLAY_GAMES[last.gameId];
  return `${game.path}?level=${last.level}&mode=${last.mode}`;
}

export function lastPlayEmoji(value) {
  return LAST_PLAY_GAMES[normalizeLastPlay(value).gameId].emoji;
}

/** 버튼 옆 작은 설명 — "초급 · 일반 학습 · 이미지 단어 맞추기" (t 는 useI18n 의 t) */
export function lastPlayLabel(value, t) {
  const last = normalizeLastPlay(value);
  const tr = typeof t === "function" ? t : (k) => k;
  const modeLabel = last.mode === "exam" ? tr("hub.modeExam") : tr("hub.modeStudy");
  const name = tr(`game.${last.gameId}.name`);
  return `${tr(`diff.${last.level}`)} · ${modeLabel} · ${name}`;
}

/** 게임 경로(/game/...) → gameId (모르면 null) */
export function gameIdFromPath(pathname) {
  const hit = Object.entries(LAST_PLAY_GAMES).find(([, g]) => g.path === pathname);
  return hit ? hit[0] : null;
}
