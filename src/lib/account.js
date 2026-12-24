/**
 * account.js — 영고 실제 회원가입 · 이메일 로그인 (정적 배포판)
 *
 * · Firebase Auth 의 Email/Password 제공자가 꺼져 있어도(auth/operation-not-allowed) 멈추지 않는다.
 *   → 회원 정보는 영고 Firestore `records`(User / UserProfile 엔티티)에 저장하고,
 *     이 브라우저의 세션(localSession)으로 로그인 상태를 만든다.
 * · 비밀번호는 평문으로 저장하지 않는다. PBKDF2-SHA256(12만 회) + 사용자별 salt 해시만 보관한다.
 *   (브라우저에 Web Crypto 가 없으면 반복 해시 폴백 — 그래도 평문은 남기지 않는다)
 * · 가입 즉시 관리자 화면 회원 목록에도 나타난다(UserProfile 이 Firestore 로 동기화됨).
 */
import { base44 } from '@/api/base44Client';
import { signInRealUser } from '@/api/localSession';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { ensureYounggoApp } from '@/lib/younggoFirebase';
import { getDeviceId, isDeviceLimitBypassed } from '@/lib/deviceId';
import { reportUserBlock } from '@/lib/errorReporter';

const ITERATIONS = 120000;

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  return btoa(out);
}

function unb64(text) {
  const raw = atob(String(text));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function randomSalt() {
  const salt = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(salt);
  else for (let i = 0; i < salt.length; i += 1) salt[i] = Math.floor(Math.random() * 256);
  return salt;
}

/** Web Crypto 가 없는 환경용 폴백 — 평문은 절대 저장하지 않는다 */
function basicHash(password, saltB64) {
  const text = `${saltB64}::${password}::younggo`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let round = 0; round < 4000; round += 1) {
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i) + round;
      h1 = (h1 ^ code) >>> 0;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (h2 + Math.imul(code, 2654435761)) >>> 0;
      h2 = ((h2 << 5) | (h2 >>> 27)) >>> 0;
    }
  }
  return `b${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

async function makeHash(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : randomSalt();
  const saltOut = saltB64 || b64(salt);
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : null;
  if (!subtle) return { salt: saltOut, hash: basicHash(password, saltOut), algo: 'basic-4000' };
  try {
    const key = await subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, key, 256);
    return { salt: saltOut, hash: b64(bits), algo: `pbkdf2-sha256-${ITERATIONS}` };
  } catch (e) {
    return { salt: saltOut, hash: basicHash(password, saltOut), algo: 'basic-4000' };
  }
}

export const ROLE_OPTIONS = [
  { id: 'learner', label: '학습자(학생)', home: '/dashboard' },
  { id: 'parent', label: '학부모', home: '/parent' },
  { id: 'instructor', label: '강사', home: '/instructor' },
];

export function homeForRole(role) {
  return (ROLE_OPTIONS.find((r) => r.id === role) || ROLE_OPTIONS[0]).home;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

async function findByEmail(email) {
  try {
    const users = await base44.entities.User.filter({ email });
    if (Array.isArray(users) && users.length) return users[0];
  } catch (e) {
    /* noop */
  }
  try {
    const profiles = await base44.entities.UserProfile.filter({ email });
    if (Array.isArray(profiles) && profiles.length) {
      const id = profiles[0].user_id;
      if (id) {
        const list = await base44.entities.User.filter({ id });
        if (Array.isArray(list) && list.length) return list[0];
      }
    }
  } catch (e) {
    /* noop */
  }
  return null;
}

/**
 * 회원가입 — 성공하면 그대로 로그인 상태가 된다.
 * @param {{name:string,email:string,password:string,role?:string}} input
 */
export async function signUp({ name, email, password, role = 'learner' }) {
  const fullName = String(name || '').trim();
  const cleanEmail = normalizeEmail(email);
  const roleId = ROLE_OPTIONS.some((r) => r.id === role) ? role : 'learner';

  if (fullName.length < 1) return { ok: false, message: '이름을 입력해 주세요.' };
  if (!isEmail(cleanEmail)) return { ok: false, message: '이메일 형식을 확인해 주세요.' };
  if (String(password || '').length < 6) return { ok: false, message: '비밀번호는 6자 이상이어야 해요.' };

  const exists = await findByEmail(cleanEmail);
  if (exists) return { ok: false, message: '이미 가입된 이메일이에요. 이메일 로그인을 이용해 주세요.' };

  // 문자(SMS) 비용 0원 '1기기 1계정' — 같은 폰에서 추가 가입을 막는다(관리자·테스트 기기 예외).
  const deviceId = getDeviceId();
  if (!isDeviceLimitBypassed()) {
    try {
      const users = await base44.entities.User.list('-created_date', 1000);
      const used = (users || []).find((u) => u && u.signup_device_id && u.signup_device_id === deviceId);
      if (used) {
        return {
          ok: false,
          message:
            '이 기기에서는 이미 계정을 만들었어요. 같은 휴대폰으로는 1개 계정만 가입할 수 있습니다.\n' +
            '기존 계정으로 로그인해 주세요. (관리자·테스트 기기는 로그인 화면 아래 "관리자·테스트 기기 해제"에서 코드를 입력하세요.)',
        };
      }
    } catch (e) {
      // 회원 목록을 읽지 못하면 가입을 막지 않는다(정상 가입자 피해 방지).
    }
  }

  const { salt, hash, algo } = await makeHash(password);
  let userRow;
  try {
    userRow = await base44.entities.User.create({
      email: cleanEmail,
      full_name: fullName,
      role: 'user',
      signup_channel: 'younggo-web',
      signup_device_id: deviceId,
      password_salt: salt,
      password_hash: hash,
      password_algo: algo,
    });
  } catch (e) {
    reportUserBlock({ site: 'younggo', action: 'signup', code: e?.code || 'user-create-failed', message: e?.message || '회원 정보를 저장하지 못했어요.' });
    return { ok: false, message: '회원 정보를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  }

  let profileRow = null;
  try {
    profileRow = await base44.entities.UserProfile.create({
      user_id: userRow.id,
      email: cleanEmail,
      display_name: fullName,
      nickname: fullName.split(/\s+/)[0],
      primary_role: roleId,
      approval_status: 'approved',
      level: 1,
      school_type: '',
      total_score: 0,
      games_completed: 0,
      streak_days: 0,
      accuracy_word: 0,
      accuracy_sentence: 0,
      accuracy_pattern: 0,
      accuracy_shadowing: 0,
      ranking_public: true,
      signup_channel: 'younggo-web',
    });
  } catch (e) {
    profileRow = null;
  }

  signInRealUser(userRow, profileRow);
  return { ok: true, user: userRow, profile: profileRow, home: homeForRole(roleId) };
}

/** 이메일 로그인 — 가입 때 저장한 해시와 비교한다 */
export async function signInEmail({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  if (!isEmail(cleanEmail)) return { ok: false, message: '이메일 형식을 확인해 주세요.' };
  if (!password) return { ok: false, message: '비밀번호를 입력해 주세요.' };

  const user = await findByEmail(cleanEmail);
  if (!user) {
    reportUserBlock({ site: 'younggo', action: 'login', code: 'user-not-found', message: '가입된 이메일이 없어요.' });
    return { ok: false, message: '가입된 이메일이 없어요. 먼저 회원가입을 해 주세요.' };
  }
  if (!user.password_hash || !user.password_salt) {
    reportUserBlock({ site: 'younggo', action: 'login', code: 'email-login-unsupported', message: '이 계정은 이메일 로그인을 지원하지 않아요.' });
    return { ok: false, message: '이 계정은 이메일 로그인을 지원하지 않아요. 데모 체험으로 들어가 주세요.' };
  }

  const { hash } = await makeHash(password, user.password_salt);
  if (hash !== user.password_hash) {
    reportUserBlock({ site: 'younggo', action: 'login', code: 'wrong-password', message: '비밀번호가 맞지 않아요.' });
    return { ok: false, message: '비밀번호가 맞지 않아요.' };
  }

  let profile = null;
  try {
    const list = await base44.entities.UserProfile.filter({ user_id: user.id });
    profile = list?.[0] || null;
  } catch (e) {
    profile = null;
  }
  signInRealUser(user, profile);
  return { ok: true, user, profile, home: homeForRole(profile?.primary_role || 'learner') };
}

/** 구글 원클릭 로그인 / 가입 */
export async function signInGoogle() {
  try {
    const { auth } = await ensureYounggoApp();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const fbUser = result?.user;
    if (!fbUser) return { ok: false, message: '구글 로그인을 완료하지 못했어요.' };

    const email = normalizeEmail(fbUser.email);
    const name = String(fbUser.displayName || email.split('@')[0] || '회원').trim();

    let userRow = await findByEmail(email);
    let profileRow = null;

    if (!userRow) {
      // 구글 '신규 가입'도 같은 원칙 — 이 기기로 이미 만든 계정이 있으면 가입을 막는다.
      if (!isDeviceLimitBypassed()) {
        try {
          const users = await base44.entities.User.list('-created_date', 1000);
          const used = (users || []).find((u) => u && u.signup_device_id && u.signup_device_id === getDeviceId());
          if (used) {
            return {
              ok: false,
              message:
                '이 기기에서는 이미 계정을 만들었어요. 같은 휴대폰으로는 1개 계정만 가입할 수 있습니다.\n' +
                '기존 계정으로 로그인해 주세요. (관리자·테스트 기기는 로그인 화면 아래 "관리자·테스트 기기 해제"에서 코드를 입력하세요.)',
            };
          }
        } catch (e) {
          /* 목록을 읽지 못하면 가입을 막지 않는다 */
        }
      }
      userRow = await base44.entities.User.create({
        email,
        full_name: name,
        role: 'user',
        signup_channel: 'google-oauth',
        signup_device_id: getDeviceId(),
      });
      profileRow = await base44.entities.UserProfile.create({
        user_id: userRow.id,
        email,
        display_name: name,
        nickname: name.split(/\s+/)[0] || '학습자',
        primary_role: 'learner',
        approval_status: 'approved',
        level: 1,
        school_type: '',
        total_score: 0,
        games_completed: 0,
        streak_days: 0,
        ranking_public: true,
        signup_channel: 'google-oauth',
      });
    } else {
      const list = await base44.entities.UserProfile.filter({ user_id: userRow.id });
      profileRow = list?.[0] || null;
      if (!profileRow) {
        try {
          profileRow = await base44.entities.UserProfile.create({
            user_id: userRow.id,
            email,
            display_name: name,
            nickname: name.split(/\s+/)[0] || '학습자',
            primary_role: 'learner',
            approval_status: 'approved',
            level: 1,
            ranking_public: true,
            signup_channel: 'google-oauth',
          });
        } catch (err) {
          profileRow = null;
        }
      }
    }

    signInRealUser(userRow, profileRow);
    return { ok: true, user: userRow, profile: profileRow, home: homeForRole(profileRow?.primary_role || 'learner') };
  } catch (err) {
    if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
      reportUserBlock({ site: 'younggo', action: 'login', code: err.code, message: '구글 로그인을 취소했어요.' });
      return { ok: false, message: '구글 로그인을 취소했어요.' };
    }
    reportUserBlock({ site: 'younggo', action: 'login', code: err?.code || 'google-failed', message: err?.message || '구글 로그인 오류' });
    return { ok: false, message: `구글 로그인 오류: ${err?.message || err?.code || '잠시 후 다시 시도해 주세요.'}` };
  }
}
