// 듣고 따라 말하기 전용 TTS 훅 — 영고 기존 게임 TTS와 완전히 독립
// 입력은 cleanSentence 문자열만. RAW OCR 문자열이 speechSynthesis에 직접 들어가는 경로 0건.
// 상태: idle | playing | paused. speechSynthesis.cancel()로 중복 음성 제거.

import { useState, useRef, useEffect, useCallback } from "react";
import { pickVoiceForLang, waitForVoices } from "@/lib/ttsVoice";

export function useListenRepeatTTS(hooks = {}) {
  const [status, setStatus] = useState("idle");
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentRep, setCurrentRep] = useState(0);

  // 학습이력 tracker 연결용 최소 hook — 음성 재생 로직 자체는 변경하지 않음
  const hooksRef = useRef({});
  hooksRef.current = hooks || {};

  const sentencesRef = useRef([]);
  const refsRef = useRef([]);
  const settingsRef = useRef({ repeat: 3, rate: 1, gap: 3000, infinite: false });
  const cursorRef = useRef({ idx: 0, rep: 0 });
  const stoppedRef = useRef(true);
  const pausedRef = useRef(false);
  const timerRef = useRef(null);

  // 2026-12-24 테스터 제보 #2 — 영어 첫 재생이 한국어 발음처럼 들리던 문제
  //  · 목록에 맞는 영어 보이스가 없을 때 첫 번째 보이스(한국어)로 떨어지지 않는다.
  //  · 발화하는 순간에 언어에 맞는 보이스를 고르고, 목록이 비었으면 잠깐(최대 0.65초) 기다렸다가 발화한다.
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const warm = () => { window.speechSynthesis.getVoices(); };
    warm();
    window.speechSynthesis.addEventListener?.("voiceschanged", warm);
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.removeEventListener?.("voiceschanged", warm);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopInternal = useCallback(() => {
    stoppedRef.current = true;
    pausedRef.current = false;
    clearTimer();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setStatus("idle");
    setCurrentIndex(-1);
    setCurrentRep(0);
    cursorRef.current = { idx: 0, rep: 0 };
    if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(false, "stop");
  }, []);

  // unmount 시 정리
  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      clearTimer();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const speakOne = useCallback((sentence, onDone) => {
    if (!window.speechSynthesis) {
      onDone();
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const speakNow = (voices) => {
      // 보이스를 기다리는 사이 멈추거나 일시정지했으면 발화하지 않는다
      if (stoppedRef.current || pausedRef.current) return;
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = "en-US";
      u.rate = settingsRef.current.rate;
      const voice = pickVoiceForLang(voices, "en-US");
      if (voice) u.voice = voice; // 맞는 영어 보이스가 없으면 비워 둔다 — 한국어 보이스로 영어를 읽지 않게
      u.onend = () => {
        if (!stoppedRef.current && !pausedRef.current) onDone();
      };
      u.onerror = () => {
        if (!stoppedRef.current && !pausedRef.current) onDone();
      };
      synth.speak(u);
    };
    const voicesNow = synth.getVoices() || [];
    if (voicesNow.length) speakNow(voicesNow);
    else waitForVoices(650).then(speakNow);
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

    const sentence = sentences[idx];
    speakOne(sentence, () => {
      if (stoppedRef.current || pausedRef.current) return;
      // 영어문장이 끝까지 재생된 시점 — 같은 문장 반복도 1회로 집계
      if (hooksRef.current.onSentencePlayed) {
        hooksRef.current.onSentencePlayed(idx, refsRef.current[idx]);
      }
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
    });
  }, [speakOne, stopInternal]);

  // 전체 재생 — cleanSentence 배열만 받음
  const play = useCallback(
    (sentences, settings, refs) => {
      if (!sentences || !sentences.length) return;
      stopInternal();
      stoppedRef.current = false;
      pausedRef.current = false;
      sentencesRef.current = sentences;
      refsRef.current = refs || [];
      settingsRef.current = settings;
      cursorRef.current = { idx: 0, rep: 0 };
      setStatus("playing");
      if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(true, "play");
      advance();
    },
    [advance, stopInternal]
  );

  const pause = useCallback(() => {
    if (stoppedRef.current || pausedRef.current) return;
    pausedRef.current = true;
    clearTimer();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setStatus("paused");
    if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(false, "pause");
  }, []);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setStatus("playing");
    if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(true, "resume");
    advance();
  }, [advance]);

  const stop = useCallback(() => {
    stopInternal();
  }, [stopInternal]);

  // 단일 문장 듣기 — cleanSentence 1개만
  const playSingle = useCallback(
    (sentence, rate, ref) => {
      stopInternal();
      stoppedRef.current = false;
      pausedRef.current = false;
      settingsRef.current = { ...settingsRef.current, rate: rate ?? settingsRef.current.rate };
      setStatus("playing");
      setCurrentIndex(-1);
      if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(true, "single");
      speakOne(sentence, () => {
        if (!stoppedRef.current) {
          if (hooksRef.current.onSentencePlayed) hooksRef.current.onSentencePlayed(0, ref);
          setStatus("idle");
          setCurrentIndex(-1);
          if (hooksRef.current.onPlayingChange) hooksRef.current.onPlayingChange(false, "single_end");
        }
      });
    },
    [speakOne, stopInternal]
  );

  const isSupported = typeof window !== "undefined" && !!window.speechSynthesis;

  return {
    status,
    currentIndex,
    currentRep,
    isSupported,
    play,
    pause,
    resume,
    stop,
    playSingle,
  };
}