/**
 * ttsVoice.js — 브라우저 내장 음성(speechSynthesis) 보이스 선택 공용 규칙 (2026-12-24 테스터 제보 #2)
 *
 *  증상: 영어 TTS 의 '첫 재생'이 한국어 발음처럼 들렸다.
 *  원인: speechSynthesis.getVoices() 는 비동기로 채워지는데, 첫 발화가 그 전에 나가면
 *        utterance.voice 가 비어 있고, 안드로이드 기본 TTS(한국어 기기)가 영어 문장을 한국어 목소리로 읽었다.
 *        또 어떤 경로는 목록에 맞는 영어 보이스가 없을 때 voices[0](= 한국어 보이스)을 골라 버렸다.
 *
 *  규칙
 *   1) 보이스는 '발화하는 순간' 고르고, 목록이 비어 있으면 voiceschanged 를 짧게(최대 ~0.7초) 기다렸다가 고른다.
 *   2) 발화 언어와 다른 보이스는 **절대** 고르지 않는다. 맞는 보이스가 없으면 voice 를 비워 두고
 *      utterance.lang 만 확실히 지정한다(예전처럼 voices[0] 로 떨어지지 않는다).
 */

export const VOICE_WAIT_MS = 700;

/** 언어별 우선 보이스(있으면 더 자연스러운 쪽을 먼저) */
const PREFERRED_VOICE = {
  en: /Google US English|Google UK English|Samantha|Microsoft (Aria|Jenny|Zira|Guy|Ana)|Ava|Allison|Serena|Karen|Daniel/i,
  ko: /Google 한국의|Yuna|SunHi|Heami|Microsoft (SunHi|Heami)/i,
};

function safeGetVoices(synth) {
  try {
    const list = synth && typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    return Array.isArray(list) ? list.filter((v) => v && typeof v.lang === 'string' && v.lang) : [];
  } catch (e) {
    return [];
  }
}

/**
 * 주어진 보이스 목록에서 언어에 맞는 보이스 하나를 고른다 (순수 함수 — 테스트용으로 export).
 * 맞는 언어의 보이스가 없으면 null. **다른 언어 보이스는 절대 돌려주지 않는다.**
 */
export function pickVoiceForLang(voices, lang) {
  const list = Array.isArray(voices) ? voices.filter((v) => v && typeof v.lang === 'string' && v.lang) : [];
  if (!list.length) return null;
  const want = String(lang || 'en-US').replace('_', '-').toLowerCase();
  const base = want.slice(0, 2);
  if (!/^[a-z]{2}$/.test(base)) return null;
  const norm = (v) => String(v.lang || '').replace('_', '-').toLowerCase();
  const exact = list.filter((v) => norm(v) === want);
  const sameLanguage = list.filter((v) => norm(v).split('-')[0] === base);
  const pool = exact.length ? exact : sameLanguage;
  if (!pool.length) return null; // ← 한국어 보이스로 영어를 읽게 되는 폴백 금지
  const pref = PREFERRED_VOICE[base];
  if (pref) {
    const hit = pool.find((v) => pref.test(String(v.name || '')));
    if (hit) return hit;
  }
  return pool[0];
}

/**
 * utterance 에 언어에 맞는 보이스를 지정한다.
 * @returns {SpeechSynthesisVoice|null} 고른 보이스(없으면 null → voice 를 비워 둠)
 */
export function applyVoiceToUtterance(utterance, lang, voices) {
  if (!utterance) return null;
  const list = Array.isArray(voices)
    ? voices
    : (typeof window !== 'undefined' && window.speechSynthesis ? safeGetVoices(window.speechSynthesis) : []);
  const voice = pickVoiceForLang(list, lang);
  try {
    if (voice) utterance.voice = voice;
    else if ('voice' in utterance) utterance.voice = null;
  } catch (e) {
    /* voice 속성을 못 바꾸는 브라우저는 lang 만으로 재생 */
  }
  try { utterance.lang = lang; } catch (e) { /* noop */ }
  return voice;
}

/**
 * 보이스 목록이 아직 비어 있으면 voiceschanged(또는 짧은 폴링)를 기다렸다가 돌려준다.
 * 이미 있으면 즉시 resolve. 최대 timeoutMs 안에 끝난다.
 */
export function waitForVoices(timeoutMs = VOICE_WAIT_MS) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve([]);
      return;
    }
    const synth = window.speechSynthesis;
    const now = safeGetVoices(synth);
    if (now.length) {
      resolve(now);
      return;
    }
    let done = false;
    let timer = 0;
    let poll = 0;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (poll) clearInterval(poll);
      try { synth.removeEventListener?.('voiceschanged', onChanged); } catch (e) { /* noop */ }
    };
    const finish = () => {
      if (done) return;
      done = true;
      cleanup();
      resolve(safeGetVoices(synth));
    };
    const onChanged = () => {
      if (safeGetVoices(synth).length) finish();
    };
    try { synth.addEventListener?.('voiceschanged', onChanged); } catch (e) { /* noop */ }
    // 일부 인앱 웹뷰는 voiceschanged 이벤트를 주지 않는다 — 짧은 폴링으로도 확인한다
    poll = setInterval(onChanged, 120);
    timer = setTimeout(finish, Math.max(0, Number(timeoutMs) || 0));
  });
}

/**
 * 지금 바로 보이스 목록(없으면 []) — 동기 확인용
 */
export function currentVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  return safeGetVoices(window.speechSynthesis);
}
