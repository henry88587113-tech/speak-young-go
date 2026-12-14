/**
 * localSession.js — 정적 배포용 데모 세션.
 *
 * Base44 로그인 서버가 없으므로, 시드에 들어 있는 데모 계정으로 로그인 상태를 만든다.
 * 화면 구석의 '데모 역할' 패널에서 학생 · 학부모 · 강사 · 최고관리자 역할을
 * 한 번의 클릭으로 바꿔 모든 화면을 확인할 수 있다.
 */
import { getDb } from './localDb.js';

// v3 — 저장 키를 올려, 예전 버전이 브라우저에 자동 저장해 둔 데모 역할도 함께 초기화한다.
// (첫 방문자는 반드시 로그아웃(비로그인) 상태로 시작한다.)
const SESSION_KEY = 'younggo_demo_role_v3';
/** 예전 버전 키 — 값이 남아 있어도 읽지 않고 지운다 */
const LEGACY_SESSION_KEYS = ['younggo_demo_role_v2', 'younggo_demo_role_v1'];
/** 실제 회원(이메일 가입) 세션 — 이 브라우저에만 저장한다 */
const REAL_SESSION_KEY = 'younggo_session_user_v1';
/** 실제 로그아웃 상태 — 어떤 데모 역할도 선택되지 않은 상태 */
export const LOGGED_OUT = 'logged_out';

export const DEMO_ROLES = [
  {
    key: 'learner',
    label: '학생',
    name: '이하늘',
    description: '게임 학습 · 마이페이지 · 성적표',
    user_id: 'u_demo_learner',
    home: '/dashboard',
  },
  {
    key: 'parent',
    label: '학부모',
    name: '이정민',
    description: '자녀 학습 현황 · 주간 리포트',
    user_id: 'u_demo_parent',
    home: '/parent',
  },
  {
    key: 'instructor',
    label: '강사',
    name: '김지은 선생님',
    description: '학생 관리 · 숙제 · 피드백',
    user_id: 'u_demo_instructor',
    home: '/instructor',
  },
  {
    key: 'admin',
    label: '최고관리자',
    name: '성헌',
    description: '콘텐츠 · 회원 · 알림 · 통계 관리',
    user_id: 'u_demo_admin',
    home: '/admin',
  },
];

const listeners = new Set();
let navigateFn = null;

export function registerNavigator(fn) {
  navigateFn = fn;
}

export function navigate(path) {
  if (navigateFn) navigateFn(path);
  else window.location.assign(`#${path}`);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of Array.from(listeners)) {
    try {
      fn();
    } catch (e) {
      /* noop */
    }
  }
}

export function getDemoRoleKey() {
  try {
    for (const legacy of LEGACY_SESSION_KEYS) localStorage.removeItem(legacy);
  } catch (e) {
    /* noop */
  }
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (DEMO_ROLES.some((r) => r.key === stored)) return stored;
  } catch (e) {
    /* noop */
  }
  // 저장된 값이 없으면 로그아웃(비로그인) 상태 — 예전처럼 '학생'으로 자동 로그인하지 않는다.
  return null;
}

/** 로그아웃 상태인지 — 실제 로그인도 없고, 데모 역할도 선택되지 않은 상태 */
export function isLoggedOut() {
  try {
    if (localStorage.getItem(REAL_SESSION_KEY)) return false;
    const stored = localStorage.getItem(SESSION_KEY);
    return !DEMO_ROLES.some((r) => r.key === stored);
  } catch (e) {
    return true;
  }
}

export function getDemoRole() {
  const key = getDemoRoleKey();
  if (!key) return null;
  return DEMO_ROLES.find((r) => r.key === key) || DEMO_ROLES[0];
}

export function setDemoRoleKey(key) {
  if (!DEMO_ROLES.some((r) => r.key === key)) return getDemoRole();
  try {
    localStorage.removeItem(REAL_SESSION_KEY);
    localStorage.setItem(SESSION_KEY, key);
  } catch (e) {
    /* noop */
  }
  emit();
  return getDemoRole();
}

/** 실제 회원 세션 읽기 (없으면 null) */
export function readRealSession() {
  try {
    const raw = localStorage.getItem(REAL_SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.id ? parsed : null;
  } catch (e) {
    return null;
  }
}

/** 실제 회원 로그인 — 가입/이메일 로그인 직후 호출한다 */
export function signInRealUser(user, profile) {
  if (!user?.id) return null;
  const session = {
    id: user.id,
    email: user.email || '',
    full_name: user.full_name || profile?.display_name || '회원',
    role: user.role || 'user',
    primary_role: profile?.primary_role || user.primary_role || 'learner',
    level: profile?.level ?? user.level ?? 1,
    signed_in_at: Date.now(),
  };
  try {
    localStorage.setItem(REAL_SESSION_KEY, JSON.stringify(session));
    localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    /* noop */
  }
  emit();
  return session;
}

/** 실제 회원 로그아웃 */
export function signOutRealUser() {
  try {
    localStorage.removeItem(REAL_SESSION_KEY);
  } catch (e) {
    /* noop */
  }
  emit();
}

export function currentUser() {
  // ① 실제 회원(이메일 가입) 세션이 있으면 그 사람으로 로그인 상태
  const real = readRealSession();
  if (real) {
    const db = getDb();
    const fresh = (db.User || []).find((u) => u.id === real.id);
    const profile = (db.UserProfile || []).find((p) => p.user_id === real.id);
    const merged = {
      ...real,
      ...(fresh || {}),
      primary_role: profile?.primary_role || fresh?.primary_role || real.primary_role || 'learner',
      level: profile?.level ?? fresh?.level ?? real.level ?? 1,
      demo_role: undefined,
      session: 'real',
    };
    return merged;
  }
  const role = getDemoRole();
  // 로그아웃 상태 — 로그인한 사용자가 없다.
  if (!role) return null;
  const db = getDb();
  const user = (db.User || []).find((u) => u.id === role.user_id);
  if (user) return { ...user, demo_role: role.key };
  return {
    id: role.user_id,
    email: `${role.key}@younggo.kr`,
    full_name: role.name,
    role: role.key === 'admin' ? 'admin' : 'user',
    demo_role: role.key,
  };
}

/** 로그아웃 — 데모 역할을 비우고(로그인 전 상태), 화면을 알린다. */
export function logoutSession() {
  try {
    localStorage.removeItem(REAL_SESSION_KEY);
    localStorage.setItem(SESSION_KEY, LOGGED_OUT);
  } catch (e) {
    /* noop */
  }
  emit();
}

export function logoutAndGo(target = '/') {
  logoutSession();
  navigate(target);
}
