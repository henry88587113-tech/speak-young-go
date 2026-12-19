/**
 * i18n.jsx — 영고 화면 언어 전환 (한국어·영어·일본어·중국어·스페인어·베트남어·인도네시아어)
 *
 * · 상단 지구본 버튼이나 모바일 언어 버튼에서 언어를 고르면 이 컨텍스트의 lang 이 바뀌고,
 *   useI18n().t('키') 로 화면 문구가 즉시 바뀐다.
 * · 문구 표는 src/lib/i18n-messages/ 아래에 "키": [ko, en, ja, zh, es, vi] 형식으로 모여 있고,
 *   인도네시아어(id)는 id.js 덮어쓰기 표 + 영어 대체로 채운다.
 * · 선택값은 이 브라우저에 저장되어 다음 방문에도 유지된다.
 * · 번역이 없는 키는 한국어 → 키 이름 순서로 대체된다(빈칸이 생기지 않게).
 * · 설치 안내(InstallUX)도 같은 언어를 쓰도록 document.lang 과 InstallUX.setLang 을 함께 맞춘다.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MESSAGES, LANG_ORDER } from "./i18n-messages";

export const LANGUAGES = [
  { code: "ko", short: "KO", label: "한국어", htmlLang: "ko" },
  { code: "en", short: "EN", label: "English", htmlLang: "en" },
  { code: "ja", short: "JA", label: "日本語", htmlLang: "ja" },
  { code: "zh", short: "ZH", label: "中文", htmlLang: "zh-CN" },
  { code: "es", short: "ES", label: "Español", htmlLang: "es" },
  { code: "vi", short: "VI", label: "Tiếng Việt", htmlLang: "vi" },
  { code: "id", short: "ID", label: "Bahasa Indonesia", htmlLang: "id" },
];

export const STORAGE_KEY = "younggo_lang";

const DICT = MESSAGES;

export function normalizeLang(code) {
  const raw = String(code || "").toLowerCase();
  const two = raw.slice(0, 2);
  if (LANG_ORDER.includes(two)) return two;
  return "ko";
}

/** 저장된 언어 → 없으면 브라우저 언어 → 없으면 한국어 */
export function readStoredLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeLang(saved);
  } catch (e) {
    /* 저장소를 못 읽으면 브라우저 언어 사용 */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language : "ko";
  return normalizeLang(nav);
}

function lookup(lang, key) {
  const pack = DICT[lang] || DICT.ko;
  const found = pack[key];
  if (typeof found === "string" && found) return found;
  const fallback = DICT.ko[key];
  return typeof fallback === "string" && fallback ? fallback : key;
}

function fillVars(text, vars) {
  if (!vars || typeof text !== "string") return text;
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

// 한국어 원문 → 키 역인덱스 (게임 이름·라벨처럼 데이터에 한국어로 들어 있는 문구를
// 코드를 고치지 않고도 번역하기 위해 쓴다)
const KO_TO_KEY = (() => {
  const map = new Map();
  for (const [key, ko] of Object.entries(DICT.ko || {})) {
    if (!map.has(ko)) map.set(ko, key);
  }
  return map;
})();

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => readStoredLang());

  const setLang = useCallback((next) => {
    const value = normalizeLang(next);
    setLangState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* 저장 실패는 화면 전환에 영향 없음 */
    }
  }, []);

  // 언어가 바뀌면 문서 언어·설치 안내 언어도 함께 맞춘다.
  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    if (typeof document !== "undefined") document.documentElement.setAttribute("lang", meta.htmlLang);
    if (typeof window !== "undefined" && window.InstallUX?.setLang) {
      window.InstallUX.setLang(lang);
    }
  }, [lang]);

  const value = useMemo(() => {
    const t = (key, vars) => fillVars(lookup(lang, key), vars);
    // tk(한국어 원문) — 표에 같은 한국어 문구가 있으면 그 번역을, 없으면 원문을 돌려준다.
    const tk = (text) => {
      if (typeof text !== "string") return text;
      const key = KO_TO_KEY.get(text);
      return key ? lookup(lang, key) : text;
    };
    // 교재 분류(단어·독해·문법·문장·회화)는 데이터 값이라 표시할 때만 번역한다.
    const tCategory = (value) => {
      const key = `cat.${value}`;
      const pack = DICT[lang] || DICT.ko;
      return pack[key] || value;
    };
    const langMeta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    return { lang, langMeta, setLang, t, tk, tCategory, languages: LANGUAGES, isKo: lang === "ko" };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Provider 없이 쓰여도 화면이 깨지지 않도록 한국어 기본값을 돌려준다.
    const t = (key, vars) => fillVars(lookup("ko", key), vars);
    return { lang: "ko", langMeta: LANGUAGES[0], setLang: () => {}, t, tk: (v) => v, tCategory: (v) => v, languages: LANGUAGES, isKo: true };
  }
  return ctx;
}
