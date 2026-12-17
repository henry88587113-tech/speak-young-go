// src/lib/webzineListening/speech.js
// 일반 교재 듣기 — 브라우저 음성(TTS) 유틸. 서버 호출·비용 없음.
// 기존 듣고 따라 말하기 훅(useListenRepeatTTS)은 수정하지 않고 별도로 사용합니다.

import { toSpokenKorean } from '../koreanSpeechNumber.js';

export const isSpeechSupported = () =>
  typeof window !== "undefined" && !!window.speechSynthesis;

// 언어에 맞는 보이스 선택 (없으면 null → 브라우저 기본 보이스 + lang 속성으로 재생)
function pickVoice(lang) {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const exact = voices.find((v) => v.lang === lang);
  if (exact) return exact;
  const prefix = String(lang || "").slice(0, 2).toLowerCase();
  return voices.find((v) => String(v.lang || "").toLowerCase().startsWith(prefix)) || null;
}

// 문장 1개 재생 — 중복 음성 방지를 위해 기존 재생을 먼저 취소합니다.
export function speakText(text, lang = "en-US", rate = 1) {
  const shown = String(text || "").trim();
  // 한국어 교재는 숫자를 한국어 발음으로 읽는다 (4,500원 → 사천오백 원 · #37532)
  const value = String(lang || "").startsWith("ko") ? toSpokenKorean(shown) : shown;
  if (!isSpeechSupported() || !value) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = lang;
  utterance.rate = rate;
  const voice = pickVoice(lang);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeech() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}