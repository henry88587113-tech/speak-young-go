/**
 * i18n-messages/index.js — 모든 문구 표를 하나로 합쳐 언어별 사전을 만든다.
 *
 * 각 표는 "키": [ko, en, ja, zh, es, vi] 형식이므로, 같은 문구를 6개 언어로
 * 나란히 관리한다(키가 6번 중복되지 않아 누락·불일치가 생기지 않는다).
 * 인도네시아어(id)는 7번째 칸 대신 id.js 덮어쓰기 표를 따로 두고,
 * 거기에 없는 키는 영어(en)로 대신 보여 준다(한국어 누출·undefined 없음).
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
import threeD from "./threeD";
import guideVideo from "./guideVideo";
import reports from "./reports";
import study from "./study";
import fsrs from "./fsrs";
import wrongnotebook from "./wrongnotebook";
import battle from "./battle";
import desk2 from "./desk2";
import sentenceGuide from "./sentenceGuide";
import gp from "./gp";
import wordDefense from "./wordDefense";
import lingo from "./lingo";
import rewards from "./rewards";
import id from "./id";

export const LANG_ORDER = ["ko", "en", "ja", "zh", "es", "vi", "id"];

const TABLES = [base, landing, landing2, landing3, games, games2, pages, pages2, pages3, aiEscape, threeD, guideVideo, reports, study, fsrs, wrongnotebook, battle, desk2, sentenceGuide, wordDefense, lingo, gp, rewards];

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
      let value = list[i];
      // 인도네시아어는 6개 언어 표에 7번째 값이 없다 — 번역이 없으면 영어로 대체한다.
      if (code === "id" && !(typeof value === "string" && value.length) && typeof list[1] === "string" && list[1].length) {
        value = list[1];
      }
      if (typeof value === "string" && value.length) packs[code][key] = value;
      else if (typeof list[0] === "string") packs[code][key] = list[0]; // 번역이 비면 한국어로
    });
  }
}

// 인도네시아어 전용 번역(있으면 영어 대체값을 덮어쓴다).
for (const [key, value] of Object.entries(id)) {
  if (typeof value === "string" && value.length) packs.id[key] = value;
}

export const MESSAGES = packs;
export const KEY_COUNT = seen.size;
export default packs;
