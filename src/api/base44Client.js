/**
 * base44Client.js — Base44 없이 동작하는 독립(Standalone) 클라이언트.
 *
 * Base44 SDK와 같은 표면을 제공한다.
 *   base44.entities.<Name>.list / filter / get / create / bulkCreate / update / delete / count
 *   base44.asServiceRole.entities.<Name>...
 *   base44.auth.me / isAuthenticated / logout / redirectToLogin / updateMe
 *   base44.integrations.Core.UploadFile / InvokeLLM
 *   base44.functions.invoke(name, payload)
 *
 * 저장소는 이 브라우저의 localStorage 이며, 서버 함수는 src/api/localFunctions.js 가
 * 브라우저에서 그대로 실행한다. (GitHub Pages 정적 호스팅용)
 */
import { createEntityProxy, resetDb, dbStats, subscribe } from './localDb.js';
import { invokeLocalFunction } from './localFunctions.js';
import {
  DEMO_ROLES,
  currentUser,
  getDemoRole,
  getDemoRoleKey,
  setDemoRoleKey,
  logoutAndGo,
  navigate,
} from './localSession.js';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

const auth = {
  async me() {
    return currentUser();
  },
  async isAuthenticated() {
    return !!currentUser();
  },
  async updateMe(patch = {}) {
    const me = currentUser();
    const { createEntityApi } = await import('./localDb.js');
    const users = createEntityApi('User', () => me);
    const saved = await users.update(me.id, patch);
    return saved;
  },
  setToken() {
    return true;
  },
  async logout() {
    // 서버 세션이 없으므로 '로그아웃'은 데모 기본 계정(학생)으로 되돌린다.
    setDemoRoleKey('learner');
    logoutAndGo('/');
    return true;
  },
  redirectToLogin() {
    navigate('/role-select');
  },
};

const integrations = {
  Core: {
    async UploadFile({ file }) {
      if (!file) throw new Error('파일이 없습니다.');
      const file_url = await fileToDataUrl(file);
      return { file_url, file_name: file.name, file_size: file.size };
    },
    async UploadPrivateFile({ file }) {
      if (!file) throw new Error('파일이 없습니다.');
      const file_url = await fileToDataUrl(file);
      return { file_url, file_name: file.name, file_size: file.size };
    },
    async CreateFileSignedUrl({ file_url }) {
      return { signed_url: file_url };
    },
    async InvokeLLM({ prompt } = {}) {
      return {
        output:
          '이 브라우저 단독 실행 버전에서는 외부 AI 호출을 사용하지 않습니다. ' +
          'CSV 업로드로 문제를 등록하거나 규칙 기반 생성(교재 텍스트 입력)을 이용해 주세요.' +
          (prompt ? '' : ''),
      };
    },
  },
};

const entities = createEntityProxy(() => currentUser());
const serviceRoleEntities = createEntityProxy(() => ({ id: 'service', email: 'system@younggo.local' }));

export const base44 = {
  entities,
  asServiceRole: { entities: serviceRoleEntities },
  auth,
  integrations,
  functions: {
    async invoke(name, payload) {
      return invokeLocalFunction(name, payload);
    },
  },
  __demo: {
    resetDb: async () => {
      const db = resetDb();
      return db;
    },
    stats: dbStats,
    subscribe,
    getDemoRole,
    getDemoRoleKey,
    setDemoRole: setDemoRoleKey,
    listDemoRoles: () => DEMO_ROLES,
    navigate,
  },
};

export default base44;
