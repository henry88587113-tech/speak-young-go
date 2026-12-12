/**
 * localSession.js — 정적 배포용 데모 세션.
 *
 * Base44 로그인 서버가 없으므로, 시드에 들어 있는 데모 계정으로 로그인 상태를 만든다.
 * 화면 구석의 '데모 역할' 패널에서 학생 · 학부모 · 강사 · 최고관리자 역할을
 * 한 번의 클릭으로 바꿔 모든 화면을 확인할 수 있다.
 */
import { getDb } from './localDb.js';

const SESSION_KEY = 'younggo_demo_role_v2';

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
    const stored = localStorage.getItem(SESSION_KEY);
    if (DEMO_ROLES.some((r) => r.key === stored)) return stored;
  } catch (e) {
    /* noop */
  }
  return 'learner';
}

export function getDemoRole() {
  const key = getDemoRoleKey();
  return DEMO_ROLES.find((r) => r.key === key) || DEMO_ROLES[0];
}

export function setDemoRoleKey(key) {
  if (!DEMO_ROLES.some((r) => r.key === key)) return getDemoRole();
  try {
    localStorage.setItem(SESSION_KEY, key);
  } catch (e) {
    /* noop */
  }
  emit();
  return getDemoRole();
}

export function currentUser() {
  const role = getDemoRole();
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

export function logoutAndGo(target = '/') {
  navigate(target);
}
