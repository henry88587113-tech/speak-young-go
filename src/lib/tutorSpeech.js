/**
 * tutorSpeech.js — AI 사람 선생님 튜터 전용 음성 유틸.
 *
 * 세 가지를 담당한다.
 *  1) 영어 TTS 재생 + 입 모양(립싱크) 신호
 *     - 브라우저 speechSynthesis 가 있으면 실제 음성으로 읽는다.
 *     - 음성이 없는 환경(헤드리스·음소거)에서도 아바타가 멈추지 않도록
 *       예상 발화 시간만큼 "가상 발화" 타임라인을 함께 돌린다. (자막으로 내용은 항상 보인다)
 *  2) 한국어 TTS — 실시간 음성 대화(통화) 모드에서 짧은 교정 팁을 한국어로 읽는다.
 *  3) 음성 인식(SpeechRecognition) 지원 여부와 인식기 생성
 */

export function ttsSupported() {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';
}

export function recognitionSupported() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** 모바일 브라우저에서 첫 사용자 제스처 안에서 호출해 두면 이후 자동 재생이 막히지 않는다. */
export function primeSpeech() {
  if (!ttsSupported()) return;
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

function pickVoice(lang) {
  if (!ttsSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const base = String(lang || 'en-US').slice(0, 2);
  if (base === 'ko') {
    return (
      voices.find((v) => /^ko[-_]KR/i.test(v.lang) && /Google|Yuna|Microsoft|SunHi|Heami/i.test(v.name)) ||
      voices.find((v) => /^ko/i.test(v.lang)) ||
      null
    );
  }
  return (
    voices.find((v) => /^en[-_]US/i.test(v.lang) && /Google|Samantha|Microsoft|Zira|Aria|Jenny/i.test(v.name)) ||
    voices.find((v) => /^en[-_]US/i.test(v.lang)) ||
    voices.find((v) => /^en[-_]GB/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

/** 단어 수로 발화 시간을 어림한다 (ms) */
export function estimateSpeechMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1400, Math.min(14000, words * 330 + 700));
}

/**
 * 문장을 소리 내어 읽는다.
 * @param {object} opts
 * @param {string} opts.text 읽을 문장
 * @param {string} [opts.lang='en-US'] 발화 언어 (한국어 팁은 'ko-KR')
 * @param {(energy:number)=>void} [opts.onEnergy] 입 모양 세기 (0~1)
 * @param {()=>void} [opts.onStart]
 * @param {()=>void} [opts.onEnd]
 * @returns {{cancel:()=>void, durationMs:number}}
 */
export function speakTutor({ text, lang = 'en-US', onEnergy, onStart, onEnd, rate = 0.94 }) {
  const value = String(text || '').trim();
  const durationMs = estimateSpeechMs(value);
  let finished = false;
  let raf = 0;
  let utterance = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onEnergy?.(0);
    onEnd?.();
  };

  if (!value) {
    onEnd?.();
    return { cancel: () => {}, durationMs: 0 };
  }

  onStart?.();

  // 1) 가상 발화 타임라인 — 실제 음성 유무와 무관하게 입이 움직인다.
  const startedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const tick = () => {
    if (finished) return;
    const t = ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt) / 1000;
    // 말하는 리듬을 흉내내는 파형 (0.15 ~ 1)
    const pulse = Math.abs(Math.sin(t * 9.4)) * 0.62 + Math.abs(Math.sin(t * 21.7)) * 0.28;
    onEnergy?.(Math.min(1, 0.18 + pulse));
    if (t * 1000 >= durationMs) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // 2) 실제 음성 — 실패해도 위 타임라인은 그대로 돈다.
  if (ttsSupported()) {
    try {
      window.speechSynthesis.cancel();
      utterance = new window.SpeechSynthesisUtterance(value);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = lang.startsWith('ko') ? 1.0 : 1.02;
      const voice = pickVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        // 음성 장치가 없는 환경(헤드리스·무음)에서는 onend 가 즉시 불린다.
        // 그때 멈추면 입이 거의 움직이지 않으므로, 예상 발화 시간의 절반 전에 끝나면 무시하고
        // 가상 타임라인이 끝날 때까지 립싱크를 유지한다.
        const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;
        if (elapsed >= durationMs * 0.5) finish();
      };
      utterance.onerror = () => {
        /* 음성 재생 실패 → 가상 타임라인으로 입 모양은 계속 동작 */
      };
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      /* 음성 실패 → 가상 타임라인만 사용 */
    }
  }

  return {
    durationMs,
    cancel: () => {
      try {
        if (utterance && ttsSupported()) window.speechSynthesis.cancel();
      } catch (e) {
        /* noop */
      }
      finish();
    },
  };
}

/** 한국어 안내·교정 팁 (통화 모드) */
export function speakKorean(opts) {
  return speakTutor({ rate: 1.02, ...opts, lang: 'ko-KR' });
}

export function stopTutorSpeech() {
  if (ttsSupported()) {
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
 */
export function createRecognizer({ onResult, onEnd, onError, continuous = false }) {
  if (!recognitionSupported()) return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = continuous;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    let text = '';
    let isFinal = false;
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      text += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    onResult?.(text.trim(), isFinal);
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
