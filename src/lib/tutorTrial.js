/**
 * tutorTrial.js — AI 영어 아바타 체험 횟수 (브라우저 저장 · 1인 5회)
 *
 * 성헌님 지시: "일반 유저는 테스트 체험 횟수 제한(예: 1인 5회)을 걸고
 *              초과 시 내장 엔진으로 전환(또는 안내)되도록"
 *
 * · 학생 한 턴(=학생이 한 번 말함)마다 1회 차감한다. 선생님 인사·교정은 세지 않는다.
 * · 5회를 다 쓰면 Gemini 호출을 멈추고 내장 엔진이 계속 대화를 잇는다(대화가 끊기지 않음).
 * · localStorage 에만 저장한다(서버·계정 없음).
 */
const KEY = 'younggo_tutor_trial_v1';
const EVENT = 'younggo:tutor-trial';

export const GUEST_TRIAL_LIMIT = 5;

function read() {
  if (typeof window === 'undefined') return { used: 0 };
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const used = Number(parsed?.used);
    return { used: Number.isFinite(used) && used > 0 ? Math.floor(used) : 0 };
  } catch (e) {
    return { used: 0 };
  }
}

function write(next) {
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    /* 저장 실패해도 화면은 동작 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return next;
}

export function getTrialUsed() {
  return Math.min(GUEST_TRIAL_LIMIT, read().used);
}

export function getTrialRemaining() {
  return Math.max(0, GUEST_TRIAL_LIMIT - getTrialUsed());
}

export function addTrialTurn() {
  const used = Math.min(GUEST_TRIAL_LIMIT, read().used + 1);
  write({ used });
  return used;
}

export function resetTrial() {
  write({ used: 0 });
  return 0;
}

export function onTrialChange(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = () => handler(read());
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
