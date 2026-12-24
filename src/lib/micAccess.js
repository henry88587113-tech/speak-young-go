/**
 * micAccess.js — 마이크 권한 · 인앱 브라우저 가드 (2026-12-24 테스터 제보 #1)
 *
 *  증상: 안드로이드 카카오톡 인앱 브라우저에서 `Ava` 실시간 회화 중
 *        "https://…에서 마이크를 사용하려고 합니다" 권한 창이 계속 반복됐다.
 *  원인: 음성 인식기(SpeechRecognition)를 세션이 끝날 때마다(결과 없음·오류·중단·12초 무응답)
 *        아무 제한 없이 자동으로 다시 켰고, 인앱 웹뷰에서는 start() 를 부를 때마다
 *        권한 창이 다시 뜬다. → 자동 재시작이 곧 권한 창 반복 루프가 됐다.
 *
 *  해결: 마이크 권한 상태/인앱 여부/시작 간격을 한 곳(createMicGuard)에서 관리한다.
 *    · 권한 오류(not-allowed·service-not-allowed) 뒤에는 자동 재시작 금지
 *    · 인앱 브라우저에서는 권한이 'granted' 로 확인된 경우에만 자동 재시작
 *    · 아직 'prompt'(허용 전)면 자동 재시작 금지 — 사용자가 버튼을 다시 눌러야 한다
 *    · 결과 없는 자동 재시작은 횟수 제한 + 점점 길어지는 백오프
 *    · 사용자가 버튼을 연타해도 권한 창이 연달아 뜨지 않게 최소 간격(쿨다운)
 */

/** 인앱 브라우저 감지 — 카카오톡·페이스북·인스타그램·라인·네이버 앱 안 브라우저 */
export const IN_APP_UA_RE = /KAKAOTALK|FBAN|FBAV|Instagram|Line|NAVER/i;

/** 사용자가 다시 누를 때 인식기를 여는 최소 간격 (권한 창 연속 발생 방지) */
export const START_COOLDOWN_MS = 1200;
/** 결과가 없을 때 자동 재시작 허용 횟수(그 뒤에는 멈추고 안내) */
export const MAX_QUIET_AUTO_RESTARTS = 4;
/** 결과 없는 자동 재시작의 첫 대기 — 다음부터 2배씩 */
export const QUIET_BACKOFF_BASE_MS = 400;
export const QUIET_BACKOFF_MAX_MS = 2400;

function readUserAgent(ua) {
  if (typeof ua === 'string') return ua;
  return typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
}

/** 인앱 브라우저인지 + 어떤 앱인지 */
export function detectInAppBrowser(ua) {
  const s = readUserAgent(ua);
  const isAndroid = /Android/i.test(s);
  const isIOS = /iPad|iPhone|iPod/i.test(s) || (/Macintosh/i.test(s) && /Mobile/i.test(s));
  if (!IN_APP_UA_RE.test(s)) return { inApp: false, app: 'browser', isAndroid, isIOS };
  const app = /KAKAOTALK/i.test(s) ? 'kakaotalk'
    : /Instagram/i.test(s) ? 'instagram'
      : /FBAN|FBAV/i.test(s) ? 'facebook'
        : /NAVER/i.test(s) ? 'naver'
          : /Line/i.test(s) ? 'line'
            : 'inapp';
  return { inApp: true, app, isAndroid, isIOS };
}

export function isInAppUserAgent(ua) {
  return detectInAppBrowser(ua).inApp;
}

/** 안드로이드 카카오톡 인앱 브라우저 → 기본 외부 브라우저(크롬 등)로 한 번에 열기 */
export function kakaoExternalOpenUrl(href) {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(String(href || ''))}`;
}

/**
 * 인앱 브라우저 안내 배너의 '🌐 크롬/사파리로 열기' 링크 주소.
 *  · 안드로이드 카카오톡: kakaotalk://web/openExternal?url=… (원클릭 외부 브라우저)
 *  · 그 밖의 인앱: 지금 주소 그대로(새 창/외부 브라우저로 열기)
 *  · 인앱이 아니면 빈 문자열
 */
export function buildExternalOpenLink(href, ua) {
  const info = detectInAppBrowser(ua);
  if (!info.inApp) return '';
  if (info.app === 'kakaotalk' && info.isAndroid) return kakaoExternalOpenUrl(href);
  return String(href || '');
}

/**
 * 마이크 권한·재시작 가드 상태 기계 (순수 로직 — 테스트하기 쉽게 타이머는 now() 로만 본다)
 */
export function createMicGuard({ ua = '', now = () => Date.now() } = {}) {
  const inApp = isInAppUserAgent(ua);
  let permission = 'unknown'; // 'granted' | 'prompt' | 'denied' | 'unknown' (Permissions API 미지원)
  let lastStartAt = -Infinity;
  let permissionBlocked = false;
  let quietAutoRestarts = 0;

  return {
    get inApp() { return inApp; },
    get permission() { return permission; },

    /** Permissions API 로 읽은 마이크 권한 상태 반영 */
    setPermission(state) {
      if (state !== 'granted' && state !== 'prompt' && state !== 'denied' && state !== 'unknown') return;
      permission = state;
      if (state === 'granted') permissionBlocked = false;
    },

    /**
     * 사용자가 직접 누른 시작 — 쿨다운 중이면 그만큼 기다렸다가 연다.
     * @returns {number} 기다릴 ms (0이면 바로)
     */
    userStartDelay() {
      quietAutoRestarts = 0;
      const t = now();
      const since = t - lastStartAt;
      if (since >= START_COOLDOWN_MS) return 0;
      // 권한이 아직 확정되지 않은 상황(허용 전·거부·인앱)에서만 쿨다운을 건다.
      // 이미 허용된 일반 브라우저는 재시작이 권한 창을 띄우지 않으므로 지연하지 않는다.
      const risky = permissionBlocked || permission === 'prompt' || permission === 'denied' || (inApp && permission !== 'granted');
      if (!risky) return 0;
      return Math.max(0, START_COOLDOWN_MS - since);
    },

    /** 인식기를 실제로 열기 직전 */
    noteStart() {
      lastStartAt = now();
      permissionBlocked = false;
    },

    /** 알아들은 말이 있었다 — 조용한 재시작 횟수 초기화 */
    noteResult() {
      quietAutoRestarts = 0;
    },

    /** 권한 오류(not-allowed 등) — 이 뒤로는 자동 재시작하지 않는다 */
    notePermissionError() {
      permissionBlocked = true;
    },

    /**
     * 세션이 끝났을 때 자동으로 다시 켜도 되는지.
     * @returns {{ok:boolean, delayMs?:number, reason?:string}}
     *   reason: 'permission'(권한 오류·거부) | 'in-app' | 'prompt' | 'limit'
     */
    autoRestart({ hadResult = false, baseDelay = 150 } = {}) {
      if (permissionBlocked || permission === 'denied') return { ok: false, reason: 'permission' };
      if (hadResult) {
        // 말이 이어지는 중 — 계속 듣는다 (말이 끊기지 않게)
        quietAutoRestarts = 0;
        return { ok: true, delayMs: Math.max(0, Number(baseDelay) || 0) };
      }
      if (inApp && permission !== 'granted') return { ok: false, reason: 'in-app' };
      if (permission === 'prompt') return { ok: false, reason: 'prompt' };
      quietAutoRestarts += 1;
      if (quietAutoRestarts > MAX_QUIET_AUTO_RESTARTS) return { ok: false, reason: 'limit' };
      const delayMs = Math.min(QUIET_BACKOFF_MAX_MS, QUIET_BACKOFF_BASE_MS * (2 ** (quietAutoRestarts - 1)));
      return { ok: true, delayMs };
    },
  };
}

let sharedGuard = null;

/** 화면 전체가 함께 쓰는 가드 (쿨다운이 인식기 인스턴스마다 초기화되지 않게) */
export function getMicGuard() {
  if (!sharedGuard) {
    sharedGuard = createMicGuard({ ua: readUserAgent() });
    // 가드를 새로 만들 때마다 현재 마이크 권한 상태를 읽어 둔다(비동기 → 바뀌면 갱신)
    const bound = sharedGuard;
    watchMicPermission((state) => { if (sharedGuard === bound) bound.setPermission(state); });
  }
  return sharedGuard;
}

/** 테스트용 — 공용 가드를 새로 만든다 */
export function resetMicGuardForTest() {
  sharedGuard = null;
}

/**
 * navigator.permissions 로 마이크 권한 상태를 읽고, 바뀔 때마다 onState 로 알린다.
 * Permissions API 가 없는 브라우저(iOS 사파리 일부 등)는 아무 일도 하지 않는다.
 * @returns {() => void} 정리 함수
 */
export function watchMicPermission(onState) {
  try {
    const perms = typeof navigator !== 'undefined' ? navigator.permissions : null;
    if (!perms || typeof perms.query !== 'function') return () => {};
    const p = perms.query({ name: 'microphone' });
    if (!p || typeof p.then !== 'function') return () => {};
    let cancelled = false;
    p.then((status) => {
      if (cancelled || !status) return;
      if (status.state) onState(status.state);
      try {
        status.onchange = () => { if (!cancelled && status.state) onState(status.state); };
      } catch (e) { /* noop */ }
    }).catch(() => { /* 'microphone' 을 모르는 브라우저 */ });
    return () => { cancelled = true; };
  } catch (e) {
    return () => {};
  }
}
