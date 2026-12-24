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
 *  · 예전 1.6초 고정 → 0.6~1.4초 사이에서 고른다(settleDelayFor).
 * 2026-12-16 저녁 — 그 0.6초가 더 큰 문제를 만들었다. 성헌님이 폰으로 통화해 보시고
 *  "내가 말할 때는 계속 듣고 있어야 하는데 중간에 계속 끊어지니까 앞에 있는 걸 아바타가 못 알아들어"
 *  라고 하셨다. → 침묵 대기는 **최소 1.6초** 로 되돌리고(1.6~2.1초),
 *    인식 결과는 버리지 않고 병합한다(mergeHeardText). 안드로이드 크롬이 같은 세션에서도
 *    event.results 를 비우고 새 조각만 보내면, 예전에는 앞말이 통째로 사라졌다.
 *  · 긴 문장은 [누르고 말하기](holdStart~holdEnd)로 말한다 — 누르고 있는 동안은 침묵 타이머가
 *    아예 돌지 않고, 손을 떼는 순간 0초 대기로 보낸다.
 *
 * 쓰는 쪽(화면)은 이렇게만 하면 된다.
 *   const listener = createUtteranceCollector({ onHeard, onUtterance, isBlocked, isEcho });
 *   listener.start();      // 듣기 시작
 *   listener.flush();      // [말 끝 · 보내기] — 모인 문장을 즉시 넘긴다
 *   listener.stop();       // 통화 종료·화면 이탈
 */
import { createRecognizer, isIOS } from './tutorSpeech.js';
import { getMicGuard } from './micAccess.js';
import { reportUserBlock } from './errorReporter.js';

/* 2026-12-24 테스터 제보 #1 — 인식기 자동 재시작 가드
 * 예전에는 세션이 끝날 때마다(결과 없음·오류·12초 멈춤) 아무 제한 없이 다시 켰다.
 * 안드로이드 카카오톡 인앱 브라우저에서는 start() 마다 마이크 권한 창이 다시 떠
 * 자동 재시작이 곧 권한 창 반복 루프가 됐다. → micAccess 의 공용 가드가 허락할 때만 다시 켠다. */

/** 마지막으로 들린 말 뒤 이만큼 조용하면 '말이 끝났다'로 본다 — 숨 고르기(0.8~1.5초)보다 길게 */
export const DEFAULT_SETTLE_MS = 1700;
/** 완성된 문장(. ! ?)으로 끝난 '최종 결과'도 1.6초는 기다린다(최소값) */
export const FINAL_SETTLE_MS = 1600;
/** 아직 이어 말하는 중으로 보일 때(연결어로 끝남·아직 한 낱말) — 넉넉히 기다린다 */
export const CONTINUE_SETTLE_MS = 2100;
/** 말이 이어지는 중 인식이 끊겼을 때 다시 켜기까지 */
const RESTART_DELAY_MS = 150;
/** 아직 아무 말도 못 들었을 때 다시 켜기까지 */
const SILENCE_RESTART_MS = 320;
/** iOS Safari — 세션 재시작(오디오 세션 전환)이 느리고 onend 가 잦아 여유를 조금 더 준다 */
const IOS_RESTART_DELAY_MS = 240;
/** iOS — 세션이 끊긴 뒤 새 세션이 첫 소리를 받아올 때까지 침묵 시계를 조금 더 늦춘다(2.1~2.5초) */
const IOS_END_GRACE_MS = 420;
/** 결과가 이 시간 동안 하나도 없으면 인식기를 갈아 끼운다(멈춘 인식기 복구) */
const STALL_MS = 12000;
/** AI 가 말하는 중(isBlocked)이라 세션을 못 여는 동안 다시 시도할 최대 횟수(무한 재시도 방지) */
const MAX_BLOCKED_TICKS = 40;
/** 한 문장으로 모으는 최대 길이 — 넘으면 그대로 보낸다(무한정 길어지지 않게) */
const MAX_UTTERANCE_CHARS = 600;

/** 아직 이어 말할 것 같은 끝 (연결어·군말·연결 어미) */
const CONTINUER_END = /(and|but|because|so|then|or|um+|uh+|like|그리고|그런데|근데|그래서|그러면|하지만|는데|은데|지만|면서|려고|라고|하고|이랑|랑|서|고|면|음+|어+)$/i;
const SENTENCE_END = /[.!?。！？]$/;

function joinText(a, b) {
  return [String(a || '').trim(), String(b || '').trim()].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

/** 앞말의 꼬리와 뒷말의 머리가 겹치는 낱말 수 (겹친 자리를 두 번 붙이지 않으려고) */
function suffixPrefixOverlap(aWords, bWords) {
  const max = Math.min(aWords.length, bWords.length);
  for (let k = max; k >= 1; k -= 1) {
    let same = true;
    for (let i = 0; i < k; i += 1) {
      if (aWords[aWords.length - k + i] !== bWords[i]) { same = false; break; }
    }
    if (same) return k;
  }
  return 0;
}

/**
 * 앞말을 **절대 잃지 않는** 병합.
 *
 * 안드로이드 크롬의 음성 인식은 같은 세션 안에서도 event.results 를 비우고 새 조각만 담아 보내는 일이 있다.
 * 그 값을 그대로 덮어쓰면 앞에서 말한 절반이 조용히 사라져 아바타가 뒷부분만 듣고 엉뚱하게 답한다.
 *  · 새 값이 앞말을 포함해 늘어났으면 → 새 값
 *  · 새 값이 앞말의 일부로 줄었으면 → 긴 쪽(앞말) 유지
 *  · 앞말의 꼬리와 새 값의 머리가 겹치면 → 겹친 자리는 한 번만
 *  · 첫 낱말이 같으면 같은 문장을 고쳐 말한 것 → 더 긴 쪽
 *  · 그 밖에는 새로 들린 말 → 앞말 뒤에 이어 붙인다
 */
export function mergeHeardText(prev, next) {
  const a = String(prev || '').trim();
  const b = String(next || '').trim();
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;
  if (b.startsWith(a)) return b;
  if (a.startsWith(b)) return a;
  if (a.includes(b)) return a;
  if (b.includes(a)) return b;
  const aWords = a.split(/\s+/).filter(Boolean);
  const bWords = b.split(/\s+/).filter(Boolean);
  const over = suffixPrefixOverlap(aWords, bWords);
  if (over > 0 && over < bWords.length) return joinText(a, bWords.slice(over).join(' '));
  if (over > 0 && over === bWords.length) return a;
  if (aWords[0] === bWords[0]) return bWords.length >= aWords.length ? b : a;
  return joinText(a, b);
}

/** 앞선 인식 세션(base)과 새 세션(session)을 이어 붙인다 — 새 세션이 앞말을 다시 들려 준 경우 중복을 제거한다. */
function mergeAcrossSessions(base, session) {
  const a = String(base || '').trim();
  const b = String(session || '').trim();
  if (!a) return b;
  if (!b) return a;
  if (b.startsWith(a)) return b; // 새 세션이 앞말부터 다시 인식한 경우 → 새 세션 것이 더 길다
  if (a.includes(b)) return a;
  if (a.startsWith(b)) return a;
  const aWords = a.split(/\s+/).filter(Boolean);
  const bWords = b.split(/\s+/).filter(Boolean);
  const over = suffixPrefixOverlap(aWords, bWords);
  if (over > 0) return joinText(a, bWords.slice(over).join(' '));
  return joinText(a, b);
}

/**
 * 들린 말에 맞춰 '말 끝'까지 기다릴 시간을 고른다 — 어떤 경우에도 1.6초보다 짧게 자르지 않는다.
 *  · 연결어로 끝났거나 아직 한 낱말뿐이면 이어 말하는 중 → 2.1초
 *  · 마침표·물음표로 끝난 문장 → 1.6초
 *  · 그 밖에는 기본 1.7초 (말이 중간에 잘리지 않게)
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
  return Math.max(base, FINAL_SETTLE_MS);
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
  const lang = opts.lang || 'en-US';
  const { onHeard, onUtterance, isBlocked, isEcho, onError } = opts;
  const ios = isIOS();

  let active = false;
  let rec = null;
  let base = ''; // 앞선 인식 세션에서 모인 문장
  let session = ''; // 지금 세션에서 들린 문장(전체)
  let settleTimer = 0;
  let restartTimer = 0;
  let stallTimer = 0;
  let quietSessions = 0; // 연속으로 아무 말도 못 들은 세션 수
  let holding = false; // [누르고 말하기] — 누르고 있는 동안은 절대 자동 전송하지 않는다
  let deferredFlush = false;
  let blockedTicks = 0; // isBlocked 로 세션을 못 연 연속 횟수
  let recSeq = 0; // 지금 살아 있는 인식기 세션 번호 — 버린 인식기의 늦은 onend/onerror 를 무시한다
  const guard = getMicGuard();

  function clearTimerFlags() {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    if (restartTimer) { clearTimeout(restartTimer); restartTimer = 0; }
    if (stallTimer) { clearTimeout(stallTimer); stallTimer = 0; }
  }

  function heardText() {
    // 앞선 세션(base)과 지금 세션(session)을 합칠 때도 앞말 중복을 막는다 —
    // iOS 는 세션이 다시 열리면 앞말부터 통째로 다시 들려 주는 일이 잦아
    // 그냥 join 하면 "I am thirteen I am thirteen years old" 처럼 겹쳐 들어간다.
    return mergeAcrossSessions(base, session);
  }

  /** 자동 재시작이 가드에 막혔을 때 — 조용히 멈추고 한 번만 알린다 */
  function failStop(reason) {
    const wasActive = stop();
    if (!wasActive) return;
    // 🚨 채팅 마이크가 멈춘 사용자 실패를 관제탑에 1줄로 신고(개인정보 0 · 30초 중복 차단)
    reportUserBlock({
      site: 'younggo',
      action: 'mic',
      code: reason === 'permission' ? 'not-allowed' : reason === 'in-app' ? 'mic-inapp-guard' : reason === 'prompt' ? 'mic-permission-prompt' : reason === 'limit' ? 'mic-restart-limit' : 'silence-limit',
      message: reason === 'in-app' ? '인앱 브라우저 마이크 권한 반복 차단' : '마이크 인식이 멈춰 재시작을 멈춤 (' + reason + ')',
    });
    if (reason === 'in-app') {
      onError?.(
        '마이크 권한 창이 반복되지 않도록 잠시 멈췄어요. 크롬/사파리로 열면 한 번만 허용하고 편하게 말할 수 있어요.',
        'mic-inapp-guard',
      );
    } else if (reason === 'prompt') {
      onError?.('마이크 권한 창에서 허용을 눌러 주세요. 버튼을 다시 누르면 이어서 들을 수 있어요.', 'mic-permission-prompt');
    } else if (reason === 'permission') {
      onError?.('마이크 권한이 꺼져 있어요. 브라우저 주소창의 마이크 권한을 허용해 주세요.', 'not-allowed');
    } else {
      onError?.('소리가 잘 안 들렸어요. 버튼을 다시 눌러 말해 주세요.', 'silence-limit');
    }
  }

  function armStall() {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      stallTimer = 0;
      if (!active) return;
      // 오래 아무 결과도 없었다 — 멈춘 인식기를 갈아 끼운다(모인 문장은 그대로 둔다)
      // 단, 권한 창이 반복될 수 있는 상황(인앱·권한 미허용·권한 오류)이면 다시 켜지 않고 멈춘다.
      const r = rec;
      rec = null;
      recSeq += 1;
      if (r) { try { r.abort(); } catch (e) { /* noop */ } }
      const gate = guard.autoRestart({ hadResult: false, baseDelay: SILENCE_RESTART_MS });
      if (!gate.ok) { failStop(gate.reason); return; }
      scheduleRestart(gate.delayMs);
    }, STALL_MS);
  }

  function armSettle(ms) {
    if (settleTimer) clearTimeout(settleTimer);
    if (holding) { settleTimer = 0; return; } // 누르고 있는 동안에는 침묵 타이머를 돌리지 않는다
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
      // AI 가 말하는 중 — 잠시 뒤 다시 본다. 오래 막혀 있으면 무한 재시도하지 않고 멈춘다.
      blockedTicks += 1;
      if (blockedTicks > MAX_BLOCKED_TICKS) { failStop('limit'); return; }
      scheduleRestart(RESTART_DELAY_MS * 2);
      return;
    }
    blockedTicks = 0;
    session = '';
    recSeq += 1;
    const mySeq = recSeq;
    rec = createRecognizer({
      // continuous 를 켜 두면 숨 고르기로 세션이 끝나도 문장이 이어진다.
      // (지원이 불안정한 기기는 아래 onEnd 재시작이 그대로 받쳐 준다)
      continuous: true,
      fullSession: true,
      lang,
      isBlocked,
      onResult: (delta, isFinal, fullText) => {
        if (mySeq !== recSeq || !active) return;
        deferredFlush = false;
        // 같은 세션에서 결과 배열이 비워져도 앞말을 지킨다(덮어쓰지 않고 병합)
        const full = String(fullText ?? delta ?? '').trim();
        if (!full) return;
        const candidate = mergeHeardText(session, full);
        // 스피커 잔향은 **버퍼에 넣기 전에** 버린다 — 넣은 뒤 버리면 그 시점의
        // heard(누적 문장)가 영원히 에코 문자열을 포함해 정상 발화까지 막힌다.
        if (typeof isEcho === 'function' && isEcho(candidate)) return;
        session = candidate;
        const heard = heardText();
        if (!heard) return;
        quietSessions = 0;
        guard.noteResult();
        onHeard?.(heard);
        if (heard.length >= MAX_UTTERANCE_CHARS) { flush('length'); return; }
        armSettle(settleDelayFor(heard, isFinal, settleMs));
        armStall();
      },
      onEnd: () => {
        if (mySeq !== recSeq) return;
        rec = null;
        recSeq += 1;
        if (!active) return;
        // 세션이 끝나도 들린 문장은 버리지 않는다
        const hadResult = !!String(session || '').trim();
        base = mergeAcrossSessions(base, session);
        session = '';
        if (base) {
          if (hadResult) quietSessions = 0;
          // 말이 이어지는 중 — 침묵 시계는 계속 돈다. iOS 는 새 세션 시작이 느려 여유를 더 준다.
          armSettle(settleDelayFor(base, false, settleMs) + (ios ? IOS_END_GRACE_MS : 0));
        }
        if (!hadResult) {
          quietSessions += 1;
          if (quietSessions === 3) onError?.('소리가 잘 안 들렸어요. 한 번 더 말해 주세요.', 'no-speech');
        }
        /* 2026-12-24 — 자동 재시작은 가드가 허락할 때만. 결과 없이 끝난 세션이
           인앱 브라우저·권한 허용 전·권한 오류 상태면 다시 켜지 않고 멈춘다(권한 창 반복 방지). */
        const gate = guard.autoRestart({
          hadResult,
          baseDelay: ios ? IOS_RESTART_DELAY_MS : RESTART_DELAY_MS,
        });
        if (!gate.ok) {
          if (!base) { failStop(gate.reason); return; }
          return; // 앞선 세션에서 들린 말이 있으면 침묵 시계가 flush → stop 으로 마무리한다
        }
        scheduleRestart(gate.delayMs);
      },
      onError: (message, code) => {
        if (mySeq !== recSeq) return;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          // 권한 오류 — 이 뒤로는 자동 재시작하지 않는다(권한 창 반복 방지)
          guard.notePermissionError();
          stop();
          reportUserBlock({ site: 'younggo', action: 'mic', code: code || 'not-allowed', message: message || '마이크 권한 오류' });
          onError?.(message, code);
          return;
        }
        // 그 밖의 일시 오류·무음은 세션이 끝난 뒤(onEnd)의 재시작 가드가 판단한다.
      },
    });
    if (!rec) {
      stop();
      return;
    }
    try {
      guard.noteStart();
      rec.start();
      armStall();
    } catch (e) {
      rec = null;
      recSeq += 1;
      // start() 실패 — 예전에는 무한히 다시 켰다. 이제는 가드를 따르고, 허락되면 한 번만 더 시도한다.
      const gate = guard.autoRestart({ hadResult: false, baseDelay: ios ? SILENCE_RESTART_MS + 80 : SILENCE_RESTART_MS });
      if (gate.ok) scheduleRestart(gate.delayMs);
      else failStop(gate.reason);
    }
  }

  function stop() {
    const wasActive = active;
    active = false;
    holding = false;
    deferredFlush = false;
    clearTimerFlags();
    base = '';
    session = '';
    const r = rec;
    rec = null;
    recSeq += 1;
    if (r) { try { r.abort(); } catch (e) { /* noop */ } }
    return wasActive;
  }

  function flush(reason = 'manual') {
    if (!active) return false;
    // 누르고 있는 중에는 어떤 자동 전송도 하지 않는다(손을 떼는 순간에만 보낸다)
    if (holding && (reason === 'silence' || reason === 'length')) return false;
    // AI 가 말하는 중(스피커 잔향 구간)이면 보내지 않고, 말이 끝난 뒤에 다시 판단한다
    if (reason === 'silence' && typeof isBlocked === 'function' && isBlocked()) {
      armSettle(settleDelayFor(heardText(), false, settleMs));
      return false;
    }
    const text = heardText();
    if (!text) return false; // 아직 아무 말도 없으면 계속 듣는다
    // 인식기를 다시 켜는 아주 짧은 틈에 잘라 보내면 그 틈에 이어 말한 앞부분이 사라진다 → 한 번만 미룬다
    if (reason === 'silence' && !rec && restartTimer && !deferredFlush) {
      deferredFlush = true;
      armSettle(RESTART_DELAY_MS + 240);
      return false;
    }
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
      holding = false;
      deferredFlush = false;
      blockedTicks = 0;
      // 사용자가 방금 눌렀을 때 권한 창이 연달아 뜨지 않도록 쿨다운 — 필요하면 그만큼 뒤에 연다
      const wait = guard.userStartDelay();
      if (wait > 0) scheduleRestart(wait);
      else openSession();
    },
    stop,
    abort: stop, // 예전 인식기(rec.abort) 자리에서 그대로 부를 수 있게
    flush,
    /** [누르고 말하기] 시작 — 누르고 있는 동안 침묵 타이머가 돌지 않는다 */
    holdStart() {
      holding = true;
      if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    },
    /** [누르고 말하기] 손을 뗌 — 0초 대기로 바로 보낸다 */
    holdEnd() {
      holding = false;
      if (!active) return false;
      return flush('hold');
    },
    isHolding() { return holding; },
    getHeard: heardText,
    get active() { return active; },
  };
}
