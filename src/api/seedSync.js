/**
 * seedSync.js — 내장 웹진(Webzine) 시드의 서버(Firestore) 갱신.
 *
 * 배포 전에 이미 Firestore(`records` 컬렉션, `Webzine:*`)에 저장된 교재 문서가 있으면
 * 새로 배포한 앱의 시드 내용(책 속 페이지)이 화면에 나타나지 않는다(서버 스냅숏이 로컬을 덮어씀).
 * 그래서 접속할 때마다 교재 시드의 판번호(seed_rev)를 비교해, 오래된 교재 문서만 콘텐츠 필드로 갱신한다.
 *
 *  · 갱신 대상: Webzine 문서 가운데 seed_rev < 현재 시드 판번호 인 것만
 *  · 보존 대상: 사용자 학습 기록(LearningResult·GameAnswer 등)은 이 함수가 건드리지 않는다.
 *  · 보존 대상: 교재별 조회수·좋아요·게시 여부처럼 서버에서 쌓인 값은 서버 값을 유지한다.
 */
import { buildSeed } from './seedData.js';
import { cloudUpsert, isCloud } from './cloudSync.js';
import { getDb, applyRemote, getServerRows } from './localDb.js';

export async function syncWebzineSeed() {
  if (!isCloud()) return { skipped: 'local-mode' };

  let seedRows = [];
  try {
    seedRows = buildSeed().Webzine || [];
  } catch (e) {
    return { skipped: 'seed-error' };
  }
  if (!seedRows.length) return { skipped: 'no-seed' };

  const db = getDb();
  // 서버에 저장된 교재(마지막 스냅숏)를 기준으로 비교한다.
  // 로컬 캐시로 비교하면 새 시드(seed_rev 높음)가 옛 서버 문서를 가려 버려서 갱신이 영영 일어나지 않는다.
  const serverRows = getServerRows('Webzine');
  const current = serverRows.length ? serverRows : Array.isArray(db.Webzine) ? db.Webzine : [];
  const byId = new Map(current.map((r) => [r.id, r]));
  const seedIds = new Set(seedRows.map((r) => r.id));

  const merged = [];
  const pending = [];

  for (const seed of seedRows) {
    const cur = byId.get(seed.id);
    if (cur && Number(cur.seed_rev || 0) >= Number(seed.seed_rev || 0)) {
      merged.push(cur);
      continue;
    }
    // 서버에서 쌓인 값은 유지하고, 교재 콘텐츠만 새 시드로 바꾼다.
    const next = cur
      ? {
          ...cur,
          ...seed,
          view_count: cur.view_count ?? seed.view_count,
          like_count: cur.like_count ?? seed.like_count,
          is_published: cur.is_published ?? seed.is_published,
          is_deleted: cur.is_deleted ?? seed.is_deleted,
          created_date: cur.created_date || seed.created_date,
        }
      : seed;
    merged.push(next);
    pending.push(next);
  }

  // 서버에만 있는 교재(관리자가 추가한 교재)는 그대로 둔다.
  for (const row of current) {
    if (!seedIds.has(row.id)) merged.push(row);
  }

  if (!pending.length) return { pushed: 0 };

  for (const row of pending) {
    await cloudUpsert('Webzine', row);
  }
  // 서버 스냅숏을 기다리지 않고 화면에도 바로 반영한다.
  applyRemote({ Webzine: merged });
  return { pushed: pending.length };
}

/**
 * syncDemoBuddyLinks — 데모 강사(김지은)와 데모 학생의 연결을 한 번 채워 둔다.
 *
 * 정적 이식판에는 '학생 초대 수락' 화면이 없어서, 서버에 연결 문서가 하나도 없으면
 * 강사 대시보드(담당 학생·숙제 미완료·학습 상승 그래프)가 영원히 빈 화면이 된다.
 * 그래서 서버에 같은 연결이 하나도 없을 때만 시드의 데모 연결 3건을 올린다.
 * (실제 강사·학생 연결 문서는 건드리지 않는다.)
 */
export async function syncDemoBuddyLinks() {
  if (!isCloud()) return { skipped: 'local-mode' };

  let seedRows = [];
  try {
    seedRows = buildSeed().BuddyStudentLink || [];
  } catch (e) {
    return { skipped: 'seed-error' };
  }
  if (!seedRows.length) return { skipped: 'no-seed' };

  const db = getDb();
  const serverRows = getServerRows('BuddyStudentLink');
  const current = serverRows.length ? serverRows : Array.isArray(db.BuddyStudentLink) ? db.BuddyStudentLink : [];
  const exists = new Set(current.map((r) => `${r.buddy_id}|${r.learner_id}`));
  const missing = seedRows.filter((r) => !exists.has(`${r.buddy_id}|${r.learner_id}`));
  if (!missing.length) return { pushed: 0 };

  for (const row of missing) await cloudUpsert('BuddyStudentLink', row);
  applyRemote({ BuddyStudentLink: [...current, ...missing] });
  return { pushed: missing.length };
}
