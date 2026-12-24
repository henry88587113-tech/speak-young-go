// src/lib/webzineListening/speech.js
// 일반 교재 듣기 — 브라우저 음성(TTS) 유틸. 서버 호출·비용 없음.
// 기존 듣고 따라 말하기 훅(useListenRepeatTTS)은 수정하지 않고 별도로 사용합니다.

import { toSpokenKorean } from '../koreanSpeechNumber.js';
import { pickVoiceForLang, waitForVoices } from '../ttsVoice.js';

export const isSpeechSupported = () =>
  typeof window !== "undefined" && !!window.speechSynthesis;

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
  const voices = window.speechSynthesis.getVoices() || [];
  const voice = pickVoiceForLang(voices, lang);
  if (voice) {
    utterance.voice = voice; // 언어에 맞는 보이스만 — 다른 언어 보이스로 떨어지지 않는다
    window.speechSynthesis.speak(utterance);
  } else if (!voices.length) {
    // 2026-12-24 테스터 제보 #2 — 첫 호출 때 보이스 목록이 비어 있으면(비동기 로딩) 잠깐 기다렸다가
    // 언어에 맞는 보이스를 골라 읽는다. 기다리지 않으면 안드로이드 기본 한국어 보이스로 읽혔다.
    waitForVoices(650).then((later) => {
      const v = pickVoiceForLang(later, lang);
      if (v) utterance.voice = v;
      window.speechSynthesis.speak(utterance);
    });
  } else {
    // 맞는 언어 보이스가 아예 없는 브라우저 — voice 를 비워 두고 lang 으로만 읽는다
    window.speechSynthesis.speak(utterance);
  }
  return true;
}

export function stopSpeech() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}
