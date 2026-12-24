/**
 * tutorSpeech.js — AI 사람 선생님 튜터 전용 음성 유틸.
 *
 * 음성은 두 단계로 동작한다.
 *  1) 성우 음성(우선) — younggo-voice-api(Edge-TTS)에서 MP3 를 받아 재생한다. (voiceTts.js)
 *     Ava(영어) = en-US-JennyNeural, 한국어 안내 = ko-KR-SunHiNeural
 *     (다국어 성우 AvaMultilingual 은 이 서버에서 합성이 7배 느려 2026-12-15 교체)
 *  2) 브라우저 내장 음성(자동 폴백) — 네트워크 오류·타임아웃(첫 구절 4.5초)·재생 실패 시
 *     곧바로 speechSynthesis 로 읽어 아바타가 절대 먹통이 되지 않게 한다.
 *
 * 그 밖에
 *  · 입 모양(립싱크) 신호 — 실제 재생 위치에 맞춰 에너지를 만든다. 음성이 아예 없어도
 *    예상 발화 시간만큼 "가상 발화" 타임라인을 돌려 아바타가 멈추지 않는다(자막은 항상 보인다).
 *  · 음성 인식(SpeechRecognition) 지원 여부와 인식기 생성.
 */

import {
  speakVoiceApi, stopVoiceAudio, unlockAudioPlayback, estimateVoiceMs,
} from './voiceTts.js';
import { toSpokenKorean } from './koreanSpeechNumber.js';
import { syntheticLipSyncLevel } from './lipSync.js';
import { pickVoiceForLang, waitForVoices, VOICE_WAIT_MS } from './ttsVoice.js';

/*
 * AI 발화 중 표시(speechActive)
 *  · speakTutor 가 발화를 시작하면 true, 실제로 끝나거나 취소되면 false.
 *  · createRecognizer 는 이 값이 true 인 동안 들어온 onresult 를 '절대' 처리하지 않는다.
 *    → 스피커로 나간 Ava 목소리를 마이크가 다시 주워 스스로 대답하는 자문자답 루프의 1차 차단.
 *  · 취소된 옛 발화가 새 발화의 표시를 꺼 버리지 않도록 세대 번호(speechGen)로 구분한다.
 */
let speechActive = false;
let speechGen = 0;

export function isSpeechActive() {
  return speechActive;
}

export function ttsSupported() {
  if (typeof window === 'undefined') return false;
  // ① 브라우저 내장 음성
  if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') return true;
  // ② 성우 음성(MP3) 엔진 — Audio 재생과 fetch 만 있으면 어느 브라우저에서나 동작한다.
  //    (내장 음성이 없는 브라우저에서도 '말하는 중·다시 듣기'가 정상 동작하도록)
  return typeof window.Audio === 'function' && typeof window.fetch === 'function';
}

/** 성우 음성(MP3) 엔진 사용 가능 여부 — 표시용 */
export function studioVoiceSupported() {
  if (typeof window === 'undefined') return false;
  return typeof window.Audio === 'function' && typeof window.fetch === 'function';
}

/** 브라우저 내장 음성(speechSynthesis) 실사용 가능 여부 — 내부 전용 */
function browserTtsAvailable() {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';
}

export function recognitionSupported() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * iPhone / iPad (iOS Safari · 홈화면 앱) 인지.
 *  · iOS 의 webkitSpeechRecognition 은 continuous 를 무시하고 짧은 침묵·발화 종료 때마다
 *    세션을 끊는다. 세션 전환도 느려서 재시작 직후 앞말을 놓치기 쉽다 → 재시작 여유를 조금 더 준다.
 *  · iPadOS 13+ 는 Mac 처럼 userAgent 를 보내지만 터치가 있으면 iPad 로 본다.
 */
export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = String(navigator.userAgent || '');
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  if (/Macintosh/i.test(ua) && Number(navigator.maxTouchPoints || 0) > 1) return true;
  return false;
}

/**
 * 모바일 브라우저에서 첫 사용자 제스처 안에서 호출해 두면 이후 자동 재생이 막히지 않는다.
 * (AudioContext·공용 Audio 엘리먼트 잠금 해제 + 브라우저 내장 음성 워밍업)
 */
export function primeSpeech() {
  unlockAudioPlayback();
  if (!browserTtsAvailable()) return;
  try {
    window.speechSynthesis.getVoices();
    // 무음(빈 문자열) 발화를 한 번 넣어 오디오를 깨운다. iOS·Android 자동재생 차단 회피용.
    const warm = new window.SpeechSynthesisUtterance(' ');
    warm.volume = 0;
    warm.rate = 1;
    window.speechSynthesis.speak(warm);
  } catch (e) {
    /* noop */
  }
}

/**
 * 순수 함수(테스트용) — 보이스 목록에서 발화 언어에 맞는 보이스만 고른다.
 * 2026-12-24 테스터 제보 #2: 영어 발화에 한국어 보이스가 선택되지 않도록 ttsVoice 규칙을 쓴다.
 * 맞는 보이스가 없으면 null — 다른 언어 보이스로 떨어지지 않는다.
 */
export function pickBrowserVoiceFrom(voices, lang) {
  return pickVoiceForLang(voices, lang);
}

/** 단어 수로 발화 시간을 어림한다 (ms) */
export function estimateSpeechMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1400, Math.min(14000, words * 330 + 700));
}

/**
 * 브라우저 내장 음성(speechSynthesis)으로 읽는다. — 폴백 전용
 * onStart 는 부르지 않는다(상위 speakTutor 가 이미 불렀다).
 */
function speakBrowser({ text, lang = 'en-US', onEnergy, onEnd, rate = 0.94 }) {
  const shown = String(text || '').trim();
  /* 한국어 음성은 숫자를 한국어 발음으로 바꿔 읽는다 — 4,500원 → 사천오백 원 (#37532) */
  const value = String(lang || '').startsWith('ko') ? toSpokenKorean(shown) : shown;
  const durationMs = estimateSpeechMs(value);
  let finished = false;
  let raf = 0;
  let hardTimer = 0;
  let utterance = null;
  /* 입 모양 타임라인(가상)과 실제 브라우저 음성, 둘 다 끝나야 '발화 종료'로 본다.
     예상 시간이 짧게 잡혀 실제 음성이 더 길게 나가는 동안 마이크가 켜지면
     스피커 소리를 자기 말로 듣는 자문자답이 생기기 때문이다. */
  let virtualDone = false;
  let realDone = !browserTtsAvailable();

  const finish = () => {
    if (finished) return;
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (hardTimer) clearTimeout(hardTimer);
    hardTimer = 0;
    onEnergy?.(0);
    onEnd?.();
  };
  const maybeFinish = () => {
    if (virtualDone && realDone) finish();
  };

  if (!value) {
    onEnd?.();
    return { cancel: () => {}, durationMs: 0 };
  }

  // 실제 음성이 끝나지 않는 브라우저 버그 대비 안전장치(예상 시간의 2.2배 + 1.5초)
  hardTimer = setTimeout(finish, durationMs * 2.2 + 1500);

  // 가상 발화 타임라인 — 실제 음성 유무와 무관하게 입이 움직인다.
  const startedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const tick = () => {
    if (finished) return;
    const t = ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt) / 1000;
    // 브라우저 내장 음성은 소리를 직접 읽을 수 없다 → 사람 말소리 같은 대체 파형으로 입을 움직인다.
    onEnergy?.(Math.max(0.06, syntheticLipSyncLevel(t)));
    if (t * 1000 >= durationMs) {
      virtualDone = true;
      maybeFinish();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  if (browserTtsAvailable()) {
    const speakNow = (voices) => {
      if (finished) return; // 보이스를 기다리는 사이 취소됐다
      try {
        window.speechSynthesis.cancel();
        utterance = new window.SpeechSynthesisUtterance(value);
        utterance.lang = lang;
        utterance.rate = rate;
        utterance.pitch = lang.startsWith('ko') ? 1.0 : 1.02;
        const voice = pickVoiceForLang(voices, lang);
        if (voice) utterance.voice = voice;
        else { try { utterance.voice = null; } catch (e) { /* noop */ } }
        utterance.onend = () => {
          // 음성 장치가 없는 환경(헤드리스·무음)에서는 onend 가 즉시 불린다.
          // 그래도 가상 타임라인이 끝날 때까지는 발화 중으로 두어 입 모양이 유지된다.
          realDone = true;
          maybeFinish();
        };
        utterance.onerror = () => {
          /* 음성 재생 실패 → 가상 타임라인으로 입 모양은 계속 동작 */
          realDone = true;
          maybeFinish();
        };
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        /* 음성 실패 → 가상 타임라인만 사용 */
        realDone = true;
      }
    };
    const voicesNow = window.speechSynthesis.getVoices() || [];
    if (voicesNow.length) {
      speakNow(voicesNow);
    } else {
      // 첫 재생 때 보이스 목록이 아직 비어 있다 — 잠깐(최대 0.7초) 기다렸다가 언어에 맞는 보이스를 고른다.
      // (보이스를 못 고른 채 발화하면 안드로이드 기본 한국어 목소리로 영어를 읽어 '한국어 발음처럼' 들렸다)
      waitForVoices(VOICE_WAIT_MS).then((voices) => speakNow(voices));
    }
  }

  return {
    durationMs,
    cancel: () => {
      if (finished) return;
      finished = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (hardTimer) clearTimeout(hardTimer);
      hardTimer = 0;
      try {
        if (utterance && browserTtsAvailable()) window.speechSynthesis.cancel();
      } catch (e) {
        /* noop */
      }
      onEnergy?.(0);
    },
  };
}

/**
 * 문장을 소리 내어 읽는다. 성우 음성 우선, 실패하면 브라우저 음성으로 자동 폴백.
 * @param {object} opts
 * @param {string} opts.text 읽을 문장
 * @param {string} [opts.lang='en-US'] 발화 언어 (한국어 팁은 'ko-KR')
 * @param {string} [opts.voice] 성우 이름 강제 지정(선택)
 * @param {(energy:number)=>void} [opts.onEnergy] 입 모양 세기 (0~1)
 * @param {()=>void} [opts.onStart]
 * @param {()=>void} [opts.onEnd]
 * @param {(engine:'api'|'browser')=>void} [opts.onEngine]
 * @param {(chunk:string)=>void} [opts.onChunk] 지금 읽는 문장 — 화상통화 자막용
 * @param {string} [opts.apiRate] 성우 음성(Edge-TTS) 속도 지정 — 예: 0.75x 천천히 듣기 = '-25%' (없으면 기본값)
 * @returns {{cancel:()=>void, durationMs:number, engine:string}}
 */
export function speakTutor({
  text, lang = 'en-US', voice, onEnergy, onStart, onEnd, onEngine, onChunk, rate = 0.94, apiRate,
}) {
  const value = String(text || '').trim();
  if (!value) {
    onEnd?.();
    return { cancel: () => {}, durationMs: 0, engine: 'none' };
  }

  onStart?.();

  // 이 발화가 '지금 나가는 목소리'임을 표시 — 인식기는 이 동안 결과를 버린다
  const myGen = ++speechGen;
  speechActive = true;

  let cancelled = false;
  let finished = false;
  let engine = 'api';
  let active = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (myGen === speechGen) speechActive = false;
    onEnd?.();
  };

  const useBrowser = (remaining) => {
    if (cancelled) return;
    engine = 'browser';
    onEngine?.('browser');
    onChunk?.(String(remaining || value));
    active = speakBrowser({
      text: remaining || value,
      lang,
      rate,
      onEnergy,
      onEnd: () => {
        if (!cancelled) finish();
      },
    });
  };

  const apiHandle = speakVoiceApi({
    text: value,
    lang,
    voice,
    rate: apiRate || (lang.startsWith('ko') ? '-4%' : '-6%'),
    onEnergy,
    onChunk,
    onEnd: () => {
      if (!cancelled) finish();
    },
    onError: (err, info) => {
      if (cancelled) return;
      // 어떤 이유로든 성우 음성이 실패하면 즉시 브라우저 내장 음성으로 이어 읽는다.
      if (typeof console !== 'undefined') {
        console.warn('[tutorSpeech] 성우 음성 실패 → 브라우저 음성으로 폴백:', err?.message || err);
      }
      useBrowser(info?.remaining);
    },
  });
  active = apiHandle;
  onEngine?.('api');

  return {
    durationMs: apiHandle.durationMs || estimateVoiceMs(value),
    get engine() { return engine; },
    cancel: () => {
      cancelled = true;
      if (myGen === speechGen) speechActive = false;
      try { apiHandle.cancel(); } catch (e) { /* noop */ }
      try { active?.cancel?.(); } catch (e) { /* noop */ }
    },
  };
}

/** 한국어 안내·교정 팁 (통화 모드) */
export function speakKorean(opts) {
  return speakTutor({ ...opts, lang: 'ko-KR' });
}

export function stopTutorSpeech() {
  // 진행 중인 발화 표시를 즉시 내린다(다음 speakTutor 가 새 세대로 다시 올린다)
  speechGen += 1;
  speechActive = false;
  stopVoiceAudio();
  if (browserTtsAvailable()) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {
      /* noop */
    }
  }
}

/**
 * 영어 음성 인식기를 만든다. 미지원 브라우저에서는 null.
 * @param {object} opts
 * @param {(text:string, isFinal:boolean)=>void} opts.onResult
 * @param {()=>void} [opts.onEnd]
 * @param {(message:string, code:string)=>void} [opts.onError]
 * @param {boolean} [opts.continuous=false] 통화 모드에서 true 로 두면 문장이 끝나도 계속 듣는다
 * @param {()=>boolean} [opts.isBlocked] 이 함수가 true 를 돌려주면 결과를 버린다(에코·발화 중 가드)
 * @param {boolean} [opts.fullSession=false] true 면 onResult 3번째 인자로 '이 세션에서 들린 문장 전체'를 준다.
 *   (조각만 이어 붙이면 중간결과→최종결과로 바뀔 때 같은 말이 두 번 들어가므로, 통화 모드는 전체 문장을 쓴다)
 */
export function createRecognizer({
  onResult, onEnd, onError, continuous = false, isBlocked, fullSession = false,
  lang = 'en-US', maxAlternatives = 3,
}) {
  if (!recognitionSupported()) return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = continuous;
  // 후보 3개 — 발음이 조금 달라도 신뢰도(confidence)가 가장 높은 후보를 고를 수 있게(iOS 발음 차이 보강)
  rec.maxAlternatives = Math.max(1, Number(maxAlternatives) || 3);

  /* 결과 하나(event.results[i])에서 가장 쓸 만한 후보 문장을 고른다.
     · 화면에 보이는 첫 후보([0])가 기본 — confidence 가 낮고 다른 후보가 더 높으면 그쪽을 쓴다.
     · confidence 가 0/없음인 기기(일부 iOS)는 그냥 [0] 을 쓴다. */
  const pickBest = (res) => {
    if (!res) return '';
    const first = String(res[0]?.transcript || '').trim();
    if (!first) return '';
    const firstConf = Number(res[0]?.confidence || 0);
    if (!Number.isFinite(firstConf) || firstConf >= 0.85) return first;
    let best = first;
    let bestConf = firstConf;
    for (let k = 1; k < res.length; k += 1) {
      const cand = String(res[k]?.transcript || '').trim();
      const conf = Number(res[k]?.confidence || 0);
      if (cand && Number.isFinite(conf) && conf > bestConf + 0.08) {
        best = cand;
        bestConf = conf;
      }
    }
    return best;
  };

  rec.onresult = (event) => {
    // AI 가 말하는 중이면 어떤 결과도 처리하지 않는다 — 스피커 소리를 자기 말로 듣지 않게
    if (speechActive) return;
    if (typeof isBlocked === 'function' && isBlocked()) return;
    let text = '';
    let whole = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      const part = pickBest(event.results[i]);
      if (!part) continue;
      // 조각을 붙일 때는 반드시 띄어 쓴다 — 그냥 이어 붙이면 "aboutmy weekend" 처럼 낱말이 붙어 버린다
      whole = whole ? `${whole} ${part}` : part;
      if (i >= event.resultIndex) {
        text = text ? `${text} ${part}` : part;
        if (event.results[i].isFinal) isFinal = true;
      }
    }
    onResult?.(text.trim(), isFinal, fullSession ? whole.trim() : undefined);
  };
  rec.onerror = (event) => {
    const code = event?.error || 'unknown';
    const message = code === 'not-allowed' || code === 'service-not-allowed'
      ? '마이크 권한이 꺼져 있어요. 브라우저 주소창의 마이크 권한을 허용해 주세요.'
      : code === 'no-speech'
        ? '소리가 잘 안 들렸어요. 한 번 더 말해 주세요.'
        : code === 'audio-capture'
          ? '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.'
          : code === 'network'
            ? '음성 인식 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
            : '음성 인식이 잠시 멈췄어요. 텍스트로 입력해도 됩니다.';
    onError?.(message, code);
  };
  rec.onend = () => onEnd?.();

  return rec;
}
