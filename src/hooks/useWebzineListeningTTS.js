// 일반 교재(Webzine) 전용 듣기 TTS 훅 — 기존 useListenRepeatTTS·게임 TTS는 수정하지 않습니다.
// en-US / ko-KR 언어 지원. 반복 횟수 · 속도 · 쉬는 시간 · 재생/일시정지/정지 · 문장 1개 듣기.
// 입력은 DB에 저장된 문장(english_text) 문자열만. OCR 문자열은 들어오지 않습니다.

import { useState, useRef, useEffect, useCallback } from "react";
import { toSpokenKorean } from "@/lib/koreanSpeechNumber";

// 언어에 맞는 보이스 선택 (없으면 null → 브라우저 기본 보이스 + lang 속성으로 재생)
function pickVoiceFor(lang) {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const exact = voices.find((v) => v.lang === lang);
  if (exact) return exact;
  const prefix = String(lang || "").slice(0, 2).toLowerCase();
  return voices.find((v) => String(v.lang || "").toLowerCase().startsWith(prefix)) || null;
}

export function useWebzineListeningTTS(initialLang = "en-US", options = {}) {
  const [status, setStatus] = useState("idle");
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentRep, setCurrentRep] = useState(0);
  const [lang, setLangState] = useState(initialLang);

  const langRef = useRef(initialLang);
  const voiceRef = useRef(null);
  const sentencesRef = useRef([]);
  const settingsRef = useRef({ repeat: 3, rate: 1, gap: 3000, infinite: false });
  const cursorRef = useRef({ idx: 0, rep: 0 });
  const stoppedRef = useRef(true);
  const pausedRef = useRef(false);
  const timerRef = useRef(null);

  // 3단계 학습이력 연동 — 실제 재생 완료(onend)만 완료로 보고한다 (호출부에서 tracker에 연결)
  const callbacksRef = useRef({});
  const refsRef = useRef([]);
  useEffect(() => {
    callbacksRef.current = options || {};
  });

  // 교재별 언어 보이스 준비 (voiceschanged 대응)
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const handler = () => {
      voiceRef.current = pickVoiceFor(langRef.current);
    };
    handler();
    window.speechSynthesis.onvoiceschanged = handler;
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  // 교재 설정(음성 언어) 적용 — 관리자 지정값
  const applyLang = useCallback((next) => {
    const value = next === "ko-KR" ? "ko-KR" : "en-US";
    langRef.current = value;
    voiceRef.current = pickVoiceFor(value);
    setLangState(value);
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopInternal = useCallback(() => {
    if (!stoppedRef.current && callbacksRef.current.onPlaybackStop) {
      callbacksRef.current.onPlaybackStop();
    }
    stoppedRef.current = true;
    pausedRef.current = false;
    clearTimer();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setStatus("idle");
    setCurrentIndex(-1);
    setCurrentRep(0);
    cursorRef.current = { idx: 0, rep: 0 };
  }, []);

  // 페이지 이동·unmount 시 음성 정리
  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      clearTimer();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const speakOne = useCallback((sentence, onDone, completeRef) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      onDone();
      return;
    }
    window.speechSynthesis.cancel();
    // 한국어 교재는 숫자를 한국어 발음으로 읽는다 (4,500원 → 사천오백 원 · #37532)
    const spoken = String(langRef.current || "").startsWith("ko") ? toSpokenKorean(sentence) : sentence;
    const u = new SpeechSynthesisUtterance(spoken);
    u.lang = langRef.current;
    u.rate = settingsRef.current.rate;
    if (voiceRef.current) u.voice = voiceRef.current;
    u.onend = () => {
      if (!stoppedRef.current && !pausedRef.current) {
        // 실제 재생 완료 —— 이 경로에서만 완료 문장으로 집계한다
        if (completeRef && callbacksRef.current.onSentenceComplete) {
          callbacksRef.current.onSentenceComplete(completeRef);
        }
        onDone();
      }
    };
    u.onerror = () => {
      // 재생 실패는 완료로 집계하지 않는다 (진행만 계속)
      if (!stoppedRef.current && !pausedRef.current) onDone();
    };
    window.speechSynthesis.speak(u);
  }, []);

  const advance = useCallback(() => {
    if (stoppedRef.current || pausedRef.current) return;
    const { idx, rep } = cursorRef.current;
    const sentences = sentencesRef.current;
    const { repeat, gap, infinite } = settingsRef.current;

    if (idx >= sentences.length) {
      if (infinite && sentences.length > 0) {
        cursorRef.current = { idx: 0, rep: 0 };
        setCurrentIndex(0);
        setCurrentRep(0);
        timerRef.current = setTimeout(advance, gap);
        return;
      }
      stopInternal();
      return;
    }

    setCurrentIndex(idx);
    setCurrentRep(rep);

    speakOne(sentences[idx], () => {
      if (stoppedRef.current || pausedRef.current) return;
      const nextRep = rep + 1;
      if (nextRep < repeat || infinite) {
        cursorRef.current = { idx, rep: nextRep };
        setCurrentRep(nextRep);
        timerRef.current = setTimeout(advance, gap);
      } else {
        cursorRef.current = { idx: idx + 1, rep: 0 };
        setCurrentRep(0);
        timerRef.current = setTimeout(advance, gap);
      }
    }, refsRef.current[idx]);
  }, [speakOne, stopInternal]);

  // 전체 재생 — 현재 페이지 목록(선택 페이지 또는 전체 페이지) 문장 순서대로 연속 재생
  const play = useCallback(
    (sentences, settings, refs) => {
      if (!sentences || !sentences.length) return;
      stopInternal();
      stoppedRef.current = false;
      pausedRef.current = false;
      sentencesRef.current = sentences;
      refsRef.current = Array.isArray(refs) ? refs : [];
      settingsRef.current = { ...settingsRef.current, ...(settings || {}) };
      cursorRef.current = { idx: 0, rep: 0 };
      setStatus("playing");
      if (callbacksRef.current.onPlaybackStart) callbacksRef.current.onPlaybackStart();
      advance();
    },
    [advance, stopInternal]
  );

  const pause = useCallback(() => {
    if (stoppedRef.current || pausedRef.current) return;
    pausedRef.current = true;
    clearTimer();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (callbacksRef.current.onPlaybackStop) callbacksRef.current.onPlaybackStop();
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setStatus("playing");
    if (callbacksRef.current.onPlaybackStart) callbacksRef.current.onPlaybackStart();
    advance();
  }, [advance]);

  const stop = useCallback(() => {
    stopInternal();
  }, [stopInternal]);

  // 문장 1개 듣기
  const playSingle = useCallback(
    (sentence, rate, completeRef) => {
      stopInternal();
      stoppedRef.current = false;
      pausedRef.current = false;
      settingsRef.current = { ...settingsRef.current, rate: rate ?? settingsRef.current.rate };
      setStatus("playing");
      setCurrentIndex(-1);
      if (callbacksRef.current.onPlaybackStart) callbacksRef.current.onPlaybackStart();
      speakOne(sentence, () => {
        if (!stoppedRef.current) {
          setStatus("idle");
          setCurrentIndex(-1);
          if (callbacksRef.current.onPlaybackStop) callbacksRef.current.onPlaybackStop();
        }
      }, completeRef);
    },
    [speakOne, stopInternal]
  );

  const isSupported = typeof window !== "undefined" && !!window.speechSynthesis;

  return {
    status,
    currentIndex,
    currentRep,
    lang,
    setLang: applyLang,
    isSupported,
    play,
    pause,
    resume,
    stop,
    playSingle,
  };
}