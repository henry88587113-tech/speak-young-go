/**
 * i18n-messages/index.js — 모든 문구 표를 하나로 합쳐 언어별 사전을 만든다.
 *
 * 각 표는 "키": [ko, en, ja, zh, es, vi] 형식이므로, 같은 문구를 6개 언어로
 * 나란히 관리한다(키가 6번 중복되지 않아 누락·불일치가 생기지 않는다).
 */
import base from "./base";
import landing from "./landing";
import landing2 from "./landing2";
import landing3 from "./landing3";
import games from "./games";
import games2 from "./games2";
import pages from "./pages";
import pages2 from "./pages2";
import pages3 from "./pages3";
import aiEscape from "./aiEscape";
import reports from "./reports";
import study from "./study";
import fsrs from "./fsrs";
import wrongnotebook from "./wrongnotebook";
import battle from "./battle";

export const LANG_ORDER = ["ko", "en", "ja", "zh", "es", "vi"];

const TABLES = [base, landing, landing2, landing3, games, games2, pages, pages2, pages3, aiEscape, reports, study, fsrs, wrongnotebook, battle];

const packs = {};
for (const code of LANG_ORDER) packs[code] = {};

const seen = new Set();
for (const table of TABLES) {
  for (const [key, values] of Object.entries(table)) {
    if (seen.has(key)) {
      // 같은 키가 두 표에 있으면 나중 표가 이긴다 — 개발 중에만 알린다.
      if (typeof console !== "undefined") console.warn(`[i18n] duplicate key: ${key}`);
    }
    seen.add(key);
    const list = Array.isArray(values) ? values : [values];
    LANG_ORDER.forEach((code, i) => {
      const value = list[i];
      if (typeof value === "string" && value.length) packs[code][key] = value;
      else if (typeof list[0] === "string") packs[code][key] = list[0]; // 번역이 비면 한국어로
    });
  }
}

export const MESSAGES = packs;
export const KEY_COUNT = seen.size;
export default packs;
