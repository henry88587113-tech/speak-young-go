/**
 * confetti.js — 영고 폭죽(팡파레) 공용 래퍼
 *
 * canvas-confetti 를 그대로 부르지 않고 이 파일을 거치게 하는 이유:
 *  ① 접근성 — 기기의 '동작 줄이기(prefers-reduced-motion: reduce)' 를 켠 사용자에게는
 *     폭죽을 터뜨리지 않는다. (어지럼증·전정기관 장애가 있는 사용자에게 화면이 요동치면 안 된다)
 *  ② 안전 — 폭죽은 '축하'라서 실패해도 게임 결과에는 영향이 없어야 한다.
 *     캔버스를 못 만들거나 라이브러리가 예외를 던져도 게임·결과 화면은 그대로 진행된다.
 *  ③ 한 곳에서 모양 관리 — 승리·탈출·콤보의 색·모양을 여기서만 바꾼다.
 *
 * 쓰는 곳:
 *  · components/games/GameComplete.jsx — 15종 게임 결과(정답률 90%+ 또는 기기 신기록)
 *  · pages/EscapePage.jsx              — 방탈출 탈출 성공
 *  · components/games/GameStageShell.jsx — 게임 중 콤보 5·10·15…
 *  · pages/LevelTest.jsx · pages/games/PatternTrainingGame.jsx — 기존 직접 호출 자리
 *
 * 되돌리기 쉬움: 이 파일의 함수가 false 를 돌려주면 아무 일도 일어나지 않는다.
 */
import confetti from "canvas-confetti";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** 기기 설정이 '동작 줄이기'인가? (판단할 수 없으면 '아니오') */
export function prefersReducedMotion() {
  try {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia(REDUCED_MOTION_QUERY).matches === true;
  } catch (e) {
    return false;
  }
}

/** 지금 폭죽을 터뜨려도 되는가? — 숨은 탭이나 동작 줄이기에서는 뛰지 않는다. */
export function canFireConfetti() {
  if (prefersReducedMotion()) return false;
  try {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  } catch (e) {
    /* visibilityState 를 못 읽어도 폭죽은 계속 */
  }
  return true;
}

/** 예외가 나도 게임 진행을 막지 않는 단일 발사 */
function fire(options) {
  if (!canFireConfetti()) return false;
  try {
    confetti(options);
    return true;
  } catch (e) {
    return false;
  }
}

/** 조금 뒤에 한 번 더 — 타이머가 막힌 환경에서도 조용히 넘어간다. */
function fireLater(delayMs, options) {
  try {
    if (typeof window === "undefined" || typeof window.setTimeout !== "function") return;
    window.setTimeout(() => fire(options), delayMs);
  } catch (e) {
    /* 예약 실패는 무시 */
  }
}

const PARTY_COLORS = ["#2563EB", "#F59E0B", "#10B981", "#EF4444", "#8B5CF6", "#EC4899"];

/**
 * 승리·고득점 팡파레 — 가운데 큰 폭발 + 좌우에서 두 번 더.
 * 15종 게임 결과 화면(정답률 90% 이상 · 기기 신기록)에서 쓴다.
 */
export function fireWinConfetti() {
  const first = fire({
    particleCount: 140,
    spread: 100,
    startVelocity: 46,
    origin: { x: 0.5, y: 0.55 },
    colors: PARTY_COLORS,
    disableForReducedMotion: true,
  });
  fireLater(160, {
    particleCount: 70,
    angle: 60,
    spread: 70,
    origin: { x: 0.02, y: 0.72 },
    colors: PARTY_COLORS,
    disableForReducedMotion: true,
  });
  fireLater(240, {
    particleCount: 70,
    angle: 120,
    spread: 70,
    origin: { x: 0.98, y: 0.72 },
    colors: PARTY_COLORS,
    disableForReducedMotion: true,
  });
  return first;
}

/**
 * 방탈출 탈출 성공 — 아래에서 위로 솟는 금빛/초록 폭죽(문이 열리고 빠져나온 느낌).
 */
export function fireEscapeConfetti() {
  const first = fire({
    particleCount: 120,
    spread: 75,
    startVelocity: 52,
    angle: 90,
    origin: { x: 0.5, y: 0.95 },
    colors: ["#F59E0B", "#FBBF24", "#10B981", "#34D399", "#FFFFFF"],
    gravity: 0.9,
    scalar: 1.1,
    disableForReducedMotion: true,
  });
  fireLater(180, {
    particleCount: 60,
    spread: 120,
    startVelocity: 38,
    origin: { x: 0.5, y: 0.6 },
    colors: ["#F59E0B", "#34D399", "#60A5FA"],
    scalar: 0.9,
    disableForReducedMotion: true,
  });
  return first;
}

/**
 * 콤보 축하 — 게임 도중 5·10·15… 연속 정답에서 작게 한 번.
 * 화면을 가리지 않도록 위쪽에서 짧게 터뜨린다.
 */
export function fireComboConfetti() {
  return fire({
    particleCount: 45,
    spread: 60,
    startVelocity: 30,
    gravity: 1.1,
    origin: { x: 0.5, y: 0.1 },
    colors: ["#F59E0B", "#FDE68A", "#60A5FA"],
    scalar: 0.8,
    ticks: 110,
    disableForReducedMotion: true,
  });
}

export default { fireWinConfetti, fireEscapeConfetti, fireComboConfetti, canFireConfetti, prefersReducedMotion };
