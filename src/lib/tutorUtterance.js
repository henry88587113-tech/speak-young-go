/**
 * tutorUtterance.js — 아바타 통화에서 '내 말'을 한 문장으로 모아 주는 수집기.
 *
 * 왜 필요한가
 *  · 안드로이드 크롬의 SpeechRecognition 은 숨 고르기(0.5~1초)에도 스스로 onend 를 부르고,
 *    그때까지 들린 조각을 '최종 결과'로 던진다. 그 결과를 그대로 보내면 말이 중간에 끊긴다.
 *  · 문장을 이어 말하는 중인지 아닌지는 브라우저가 알려 주지 않는다.
 *
 * 그래서 이 모듈은
 *  1) 인식 결과를 통째로 버퍼에 이어 붙이고(세션이 새로 열려도 유지),
 *  2) 마지막으로 무언가 들린 뒤 settleMs 동안 조용해야만 '말이 끝났다'로 보고 넘긴다.
 *     → 0.5~1초 숨 고르기로는 끊기지 않는다.
 *  3) 인식이 끊겨도 조용히 다시 켜서 계속 듣고(무음으로 통화를 멈추지 않는다),
 *  4) 화면의 [말 끝 · 보내기] 를 누르면 기다리지 않고 바로 넘긴다(flush).
 *
 * 2026-12-16 — "답변이 늦고 티키타카가 부드럽지 않다"는 실기기 피드백으로 침묵 대기를 줄였다.
 *  · 예전 1.6초 고정 → 지금은 들린 말의 끝 모양을 보고 0.6~1.4초 사이에서 고른다(settleDelayFor).
 *    문장이 끝난 모양이면 0.6~0.8초에 바로 넘겨 첫 음성까지의 시간을 줄이고,
 *    연결어(and·but·because·그런데…)로 끝나 아직 이어 말하는 중이면 넉넉히 기다린다.
 *
 * 쓰는 쪽(화면)은 이렇게만 하면 된다.
 *   const listener = createUtteranceCollector({ onHeard, onUtterance, isBlocked, isEcho });
 *   listener.start();      // 듣기 시작
 *   listener.flush();      // [말 끝 · 보내기] — 모인 문장을 즉시 넘긴다
 *   listener.stop();       // 통화 종료·화면 이탈
 */
import { createRecognizer } from './tutorSpeech.js';

/** 마지막으로 들린 말 뒤 이만큼 조용하면 '말이 끝났다'로 본다 */
export const DEFAULT_SETTLE_MS = 1000;
/** 완성된 문장(. ! ?)으로 끝난 '최종 결과'는 조금만 기다린다 — 이미 문장이 끝난 것으로 보이므로 */
export const FINAL_SETTLE_MS = 600;
/** 아직 이어 말하는 중으로 보일 때(연결어로 끝남·아직 한 낱말) — 넉넉히 기다린다 */
export const CONTINUE_SETTLE_MS = 1400;
/** 말이 이어지는 중 인식이 끊겼을 때 다시 켜기까지 */
const RESTART_DELAY_MS = 150;
/** 아직 아무 말도 못 들었을 때 다시 켜기까지 */
const SILENCE_RESTART_MS = 320;
/** 결과가 이 시간 동안 하나도 없으면 인식기를 갈아 끼운다(멈춘 인식기 복구) */
const STALL_MS = 12000;
/** 한 문장으로 모으는 최대 길이 — 넘으면 그대로 보낸다(무한정 길어지지 않게) */
const MAX_UTTERANCE_CHARS = 600;

/** 아직 이어 말할 것 같은 끝 (연결어·군말·연결 어미) */
const CONTINUER_END = /(and|but|because|so|then|or|um+|uh+|like|그리고|그런데|근데|그래서|그러면|하지만|는데|은데|지만|면서|려고|라고|하고|이랑|랑|서|고|면|음+|어+)$/i;
const SENTENCE_END = /[.!?。！？]$/;

function joinText(a, b) {
  return [String(a || '').trim(), String(b || '').trim()].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * 들린 말에 맞춰 '말 끝'까지 기다릴 시간을 고른다.
 *  · 연결어로 끝났거나 아직 한 낱말뿐이면 이어 말하는 중 → 1.4초
 *  · 마침표·물음표로 끝났으면 0.6초, 브라우저가 최종 결과로 끊었으면 0.8초
 *  · 그 밖에는 기본 1.0초 (말이 중간에 잘리지 않게 조금은 기다린다)
 * @param {string} text 지금까지 들린 말
 * @param {boolean} isFinal 브라우저가 최종 결과로 표시했는지
 * @param {number} [base] 기본 침묵 시간
 */
export function settleDelayFor(text, isFinal, base = DEFAULT_SETTLE_MS) {
  const value = String(text || '').trim();
  if (!value) return base;
  if (CONTINUER_END.test(value)) return Math.max(base, CONTINUE_SETTLE_MS);
  if (SENTENCE_END.test(value)) return FINAL_SETTLE_MS;
  const words = value.split(/\s+/).filter(Boolean).length;
  if (words < 2) return Math.max(base, CONTINUE_SETTLE_MS);
  if (isFinal) return Math.min(base, FINAL_SETTLE_MS + 200);
  return base;
}

/**
 * @param {object} opts
 * @param {number} [opts.settleMs=1000] 침묵 여유
 * @param {(text:string)=>void} [opts.onHeard] 지금까지 모인 문장(화면 표시용)
 * @param {(text:string, reason:string)=>void} [opts.onUtterance] 말이 끝남 → 전송
 * @param {()=>boolean} [opts.isBlocked] true 면 듣지 않는다(AI 발화 중·답변 작성 중)
 * @param {(text:string)=>boolean} [opts.isEcho] true 면 버린다(스피커 잔향)
 * @param {(message:string, code:string)=>void} [opts.onError] 마이크 권한 등 되돌릴 수 없는 오류
 */
export function createUtteranceCollector(opts = {}) {
  const settleMs = Number.isFinite(opts.settleMs) ? opts.settleMs : DEFAULT_SETTLE_MS;
  const { onHeard, onUtterance, isBlocked, isEcho, onError } = opts;

  let active = false;
  let rec = null;
  let base = ''; // 앞선 인식 세션에서 모인 문장
  let session = ''; // 지금 세션에서 들린 문장(전체)
  let settleTimer = 0;
  let restartTimer = 0;
  let stallTimer = 0;
  let quietSessions = 0; // 연속으로 아무 말도 못 들은 세션 수

  function clearTimerFlags() {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    if (restartTimer) { clearTimeout(restartTimer); restartTimer = 0; }
    if (stallTimer) { clearTimeout(stallTimer); stallTimer = 0; }
  }

  function heardText() {
    return joinText(base, session);
  }

  function armStall() {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      stallTimer = 0;
      if (!active) return;
      // 오래 아무 결과도 없었다 — 멈춘 인식기를 갈아 끼운다(모인 문장은 그대로 둔다)
      const r = rec;
      rec = null;
      if (r) { try { r.abort(); } catch (e) { /* noop */ } }
      scheduleRestart(SILENCE_RESTART_MS);
    }, STALL_MS);
  }

  function armSettle(ms) {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      flush('silence');
    }, ms);
  }

  function scheduleRestart(delay) {
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      restartTimer = 0;
      if (!active) return;
      openSession();
    }, delay);
  }

  function openSession() {
    if (!active || rec) return;
    if (typeof isBlocked === 'function' && isBlocked()) {
      scheduleRestart(RESTART_DELAY_MS * 2);
      return;
    }
    session = '';
    rec = createRecognizer({
      // continuous 를 켜 두면 숨 고르기로 세션이 끝나도 문장이 이어진다.
      // (지원이 불안정한 기기는 아래 onEnd 재시작이 그대로 받쳐 준다)
      continuous: true,
      fullSession: true,
      isBlocked,
      onResult: (delta, isFinal, fullText) => {
        if (!active) return;
        const full = String(fullText ?? delta ?? '').trim();
        if (full) session = full;
        const heard = heardText();
        if (!heard) return;
        if (typeof isEcho === 'function' && isEcho(heard)) return; // 스피커 잔향은 문장에 넣지 않는다
        quietSessions = 0;
        onHeard?.(heard);
        if (heard.length >= MAX_UTTERANCE_CHARS) { flush('length'); return; }
        armSettle(settleDelayFor(heard, isFinal, settleMs));
        armStall();
      },
      onEnd: () => {
        rec = null;
        if (!active) return;
        // 세션이 끝나도 들린 문장은 버리지 않는다
        base = joinText(base, session);
        session = '';
        if (base) {
          quietSessions = 0;
          armSettle(settleDelayFor(base, false, settleMs)); // 말이 이어지는 중 — 침묵 시계는 계속 돈다
        }
        scheduleRestart(base ? RESTART_DELAY_MS : SILENCE_RESTART_MS);
      },
      onError: (message, code) => {
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          stop();
          onError?.(message, code);
          return;
        }
        if (code === 'no-speech') quietSessions += 1;
        // 일시 오류·무음으로 마이크를 끄지 않는다. 다만 계속 안 들리면 한 번만 화면에 알린다.
        if (quietSessions === 3) onError?.(message, code);
      },
    });
    if (!rec) {
      stop();
      return;
    }
    try {
      rec.start();
      armStall();
    } catch (e) {
      rec = null;
      scheduleRestart(SILENCE_RESTART_MS);
    }
  }

  function stop() {
    const wasActive = active;
    active = false;
    clearTimerFlags();
    base = '';
    session = '';
    const r = rec;
    rec = null;
    if (r) { try { r.abort(); } catch (e) { /* noop */ } }
    return wasActive;
  }

  function flush(reason = 'manual') {
    if (!active) return false;
    const text = heardText();
    if (!text) return false; // 아직 아무 말도 없으면 계속 듣는다
    stop();
    onUtterance?.(text, reason);
    return true;
  }

  return {
    start() {
      if (active) return;
      active = true;
      base = '';
      session = '';
      quietSessions = 0;
      openSession();
    },
    stop,
    abort: stop, // 예전 인식기(rec.abort) 자리에서 그대로 부를 수 있게
    flush,
    getHeard: heardText,
    get active() { return active; },
  };
}
