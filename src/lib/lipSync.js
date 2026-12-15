/**
 * lipSync.js — 0원 실시간 립싱크 엔진 (Web Audio API AnalyserNode)
 *
 *  아바타가 읽는 음성(성우 MP3 = <audio> 엘리먼트)의 **실제 파형**을 매 프레임 읽어
 *  입 벌림 정도(0~1)를 만든다. 외부 영상통화 API(HeyGen·D-ID·Simli …) 없이
 *  브라우저 안에서만 계산하므로 추가 비용이 0원이다.
 *
 *  · attachLipSync(el)  — 공용 <audio> 엘리먼트를 AudioContext 에 연결한다(최초 1회).
 *        el → MediaElementSource → Analyser → destination(스피커)
 *        한 엘리먼트에는 MediaElementSource 를 한 번만 만들 수 있어서, 모듈 전역에 보관한다.
 *  · readLipSyncLevel() — 지금 이 순간의 음량 → 입 벌림(0~1). 분석기가 없으면 -1.
 *        말소리는 프레임마다 출렁이므로, 열 때는 빠르게(Attack) 닫을 때는 부드럽게(Release)
 *        따라가게 해서 사람 입처럼 보이게 한다.
 *  · syntheticLipSyncLevel(t) — 분석기를 못 쓸 때(브라우저 내장 음성 등) 쓰는 대체 파형.
 *        음성 자체를 읽을 수 없으므로 시간축으로 말소리 비슷한 곡선을 만든다.
 *
 *  안전 원칙: AudioContext 가 running 이 아니면(자동재생 잠금) MediaElementSource 를
 *  만들지 않는다. 소리가 조용해지는 회귀를 막기 위해서다. 그때는 대체 파형으로 입이 움직인다.
 */

const ATTACK = 0.55; // 입이 열릴 때 따라가는 속도
const RELEASE = 0.16; // 닫힐 때
const NOISE_FLOOR = 0.008; // 이보다 조용하면 무음으로 본다
const FULL_SCALE = 0.22; // 이 음량(RMS)이면 입이 최대로 벌어진다

let ctx = null;
let analyser = null;
let timeData = null;
let freqData = null;
let linkedEl = null;
let sourceNode = null;
let failed = false;
let level = 0;

function clamp01(n) {
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** 이 사이트의 AudioContext (없으면 만든다). 사용자 제스처 안에서 부르면 잠금이 풀린다. */
export function getLipSyncAudioContext() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    ctx = new Ctx();
  } catch (e) {
    failed = true;
    return null;
  }
  return ctx;
}

/** AudioContext 를 사용자 제스처 안에서 미리 깨워 둔다(재생 잠금 해제용). */
export function resumeLipSyncAudio() {
  const context = getLipSyncAudioContext();
  if (!context) return;
  try {
    if (context.state === 'suspended' && typeof context.resume === 'function') {
      context.resume().catch(() => {});
    }
  } catch (e) {
    /* noop */
  }
}

/** 분석기를 붙였는지 — 붙었으면 입 모양이 '진짜 소리'로 움직인다. */
export function hasLipSyncAnalyser() {
  return !!analyser;
}

/**
 * 공용 <audio> 엘리먼트를 분석기에 연결한다.
 * @param {HTMLAudioElement} el
 * @returns {boolean} 연결됐으면 true
 */
export function attachLipSync(el) {
  if (!el) return false;
  if (analyser && linkedEl === el) return true;
  if (failed) return false;
  if (typeof window === 'undefined') return false;

  const context = getLipSyncAudioContext();
  if (!context) return false;

  try {
    if (context.state === 'suspended' && typeof context.resume === 'function') {
      // 잠금 해제는 비동기 → 이번 프레임은 대체 파형으로 두고 다음 재생에서 붙인다.
      context.resume().catch(() => {});
    }
    // 잠긴 상태에서 연결하면 소리가 통째로 사라진다 → running 일 때만 붙인다.
    if (context.state !== 'running') return false;

    if (!sourceNode) {
      const node = context.createMediaElementSource(el);
      const an = context.createAnalyser();
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.55;
      node.connect(an);
      an.connect(context.destination); // 소리는 그대로 스피커로 흐른다
      sourceNode = node;
      analyser = an;
      timeData = new Uint8Array(an.fftSize);
      freqData = new Uint8Array(an.frequencyBinCount);
    }
    linkedEl = el;
    return true;
  } catch (e) {
    // 한 엘리먼트에 두 번 연결하는 등 되돌릴 수 없는 경우 — 대체 파형으로 계속 동작
    failed = true;
    return false;
  }
}

/** 현재 음량 → 입 벌림(0~1). 분석기가 없으면 -1(호출한 쪽이 대체 파형 사용). */
export function readLipSyncLevel() {
  if (!analyser || !timeData) return -1;

  analyser.getByteTimeDomainData(timeData);
  let sum = 0;
  for (let i = 0; i < timeData.length; i += 1) {
    const v = (timeData[i] - 128) / 128;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / timeData.length);

  let target = 0;
  if (rms > NOISE_FLOOR) {
    // 로그에 가까운 곡선 — 작은 소리도 입이 조금은 벌어지고, 큰 소리에서 자연스럽게 포화된다
    target = clamp01(Math.pow(clamp01((rms - NOISE_FLOOR) / FULL_SCALE), 0.75) * 1.08);
  }

  // 저역(모음·턱)과 고역(자음·입술) 비율로 입 모양을 조금 흔들어 기계적인 느낌을 줄인다
  let jitter = 0;
  if (target > 0.05 && freqData) {
    analyser.getByteFrequencyData(freqData);
    const half = Math.max(2, Math.floor(freqData.length * 0.18));
    let low = 0;
    let high = 0;
    for (let i = 1; i < half; i += 1) low += freqData[i];
    for (let i = half; i < freqData.length; i += 1) high += freqData[i];
    low /= Math.max(1, half - 1);
    high /= Math.max(1, freqData.length - half);
    const bright = clamp01(high / Math.max(1, low * 2.4 + high));
    jitter = (bright - 0.5) * 0.14 * target;
  }

  const smoothed = clamp01(target + jitter);
  const k = smoothed > level ? ATTACK : RELEASE;
  level += (smoothed - level) * k;
  return clamp01(level);
}

/** 발화가 끝났을 때 입을 닫는다. */
export function resetLipSync() {
  level = 0;
}

/**
 * 분석기를 못 쓸 때 쓰는 대체 파형.
 * 성우 MP3 가 아닌 브라우저 내장 음성(speechSynthesis)은 소리를 읽을 수 없으므로,
 * 사람 말소리처럼 오르내리는 곡선을 만들어 입이 완전히 멈추지 않게 한다.
 * @param {number} t 발화 시작 후 경과(초)
 */
export function syntheticLipSyncLevel(t) {
  const time = Number(t) || 0;
  const syllable = 0.42 + 0.34 * Math.sin(time * 9.4) + 0.16 * Math.sin(time * 21.7 + 0.6);
  const phrase = 0.78 + 0.22 * Math.sin(time * 2.3 + 1.1); // 문장 단위로 세고 약해짐
  const rest = Math.sin(time * 0.83 + 0.4) > 0.9 ? 0.15 : 1; // 가끔 짧은 쉼
  return clamp01(Math.max(0, syllable) * phrase * rest);
}
