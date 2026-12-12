/**
 * learningProgress.js — 게임 이력에서 '학습 효과 상승' 그래프용 숫자를 만든다.
 *
 * 입력: LearningResult[] (게임 1회 = 1건, score·accuracy·played_at)
 * 출력:
 *   · weekly  — 최근 8주 주간 평균 점수·정답률·게임 수
 *   · rounds  — 최근 회차(게임 5회 묶음) 평균 점수·정답률
 *   · overall — 최근 10회 / 이전 10회 평균과 상승폭
 *   · students — 학생별 초반 대비 최근 성장(점수·정답률)
 */

export function weekKey(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function accuracyOf(row) {
  if (typeof row.accuracy === 'number' && row.accuracy > 0) return row.accuracy;
  const total = Number(row.total_count || row.questions_total || 0);
  const correct = Number(row.correct_count || row.questions_correct || 0);
  if (!total) return 0;
  return Math.round((correct / total) * 100);
}

function timeOf(row) {
  return row.played_at || row.completed_date || row.created_date || '';
}

function average(list) {
  if (!list.length) return 0;
  return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
}

function sortedByTime(results) {
  return [...results].sort((a, b) => String(timeOf(a)).localeCompare(String(timeOf(b))));
}

function weekLabel(key) {
  const m = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!m) return key;
  return `${Number(m[2])}주`;
}

/** 최근 N주 주간 시리즈 (오래된 주 → 최근 주) */
export function buildWeeklySeries(results, { weeks = 8 } = {}) {
  const buckets = new Map();
  for (const r of results) {
    const key = weekKey(timeOf(r));
    if (!key) continue;
    if (!buckets.has(key)) buckets.set(key, { scores: [], accs: [], count: 0 });
    const b = buckets.get(key);
    b.scores.push(Number(r.score) || 0);
    b.accs.push(accuracyOf(r));
    b.count += 1;
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-weeks)
    .map(([key, b]) => ({
      key,
      label: weekLabel(key),
      avgScore: average(b.scores),
      accuracy: average(b.accs),
      count: b.count,
    }));
}

/** 회차(게임 5회 묶음) 시리즈 — 게임은 늘 5문제·10문제 단위라 5회씩 묶으면 '한 번의 학습'이 된다 */
export function buildRoundSeries(results, { groupSize = 5, rounds = 8 } = {}) {
  const sorted = sortedByTime(results);
  const out = [];
  for (let i = 0; i < sorted.length; i += groupSize) {
    const chunk = sorted.slice(i, i + groupSize);
    if (chunk.length < Math.min(groupSize, 2)) continue;
    const first = timeOf(chunk[0]).slice(5, 10);
    const last = timeOf(chunk[chunk.length - 1]).slice(5, 10);
    out.push({
      key: `R${i / groupSize + 1}`,
      label: first === last ? first : `${first}~${last}`,
      avgScore: average(chunk.map((r) => Number(r.score) || 0)),
      accuracy: average(chunk.map(accuracyOf)),
      count: chunk.length,
    });
  }
  return out.slice(-rounds);
}

/** 전체 추세 — 최근 10회 vs 이전 10회 */
export function buildOverallTrend(results) {
  const sorted = sortedByTime(results);
  const recent = sorted.slice(-10);
  const prev = sorted.slice(-20, -10);
  const recentAvg = average(recent.map((r) => Number(r.score) || 0));
  const prevAvg = prev.length ? average(prev.map((r) => Number(r.score) || 0)) : recentAvg;
  const recentAcc = average(recent.map(accuracyOf));
  const prevAcc = prev.length ? average(prev.map(accuracyOf)) : recentAcc;
  return {
    recentAvg,
    prevAvg,
    delta: recentAvg - prevAvg,
    recentAcc,
    prevAcc,
    accuracyDelta: recentAcc - prevAcc,
    count: sorted.length,
  };
}

/**
 * 학생별 성장률 — 각 학생의 기록을 시간순으로 절반으로 나눠
 * 앞 절반 평균(초반)과 뒤 절반 평균(최근)의 차이를 낸다.
 */
export function buildStudentGrowth(results, learners = []) {
  const nameOf = new Map(
    learners.filter((l) => l?.user_id).map((l) => [l.user_id, l.display_name || l.full_name || l.user_id])
  );
  const byUser = new Map();
  for (const r of results) {
    if (!r.user_id) continue;
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push(r);
  }

  const rows = [];
  for (const [userId, list] of byUser.entries()) {
    const sorted = sortedByTime(list);
    if (sorted.length < 2) {
      rows.push({
        userId,
        name: nameOf.get(userId) || userId,
        count: sorted.length,
        firstAvg: average(sorted.map((r) => Number(r.score) || 0)),
        lastAvg: average(sorted.map((r) => Number(r.score) || 0)),
        growth: 0,
        accuracy: average(sorted.map(accuracyOf)),
        accuracyGrowth: 0,
        series: sorted.slice(-6).map((r) => Number(r.score) || 0),
      });
      continue;
    }
    const half = Math.floor(sorted.length / 2);
    const early = sorted.slice(0, half);
    const late = sorted.slice(half);
    const earlyAvg = average(early.map((r) => Number(r.score) || 0));
    const lateAvg = average(late.map((r) => Number(r.score) || 0));
    const earlyAcc = average(early.map(accuracyOf));
    const lateAcc = average(late.map(accuracyOf));
    rows.push({
      userId,
      name: nameOf.get(userId) || userId,
      count: sorted.length,
      firstAvg: earlyAvg,
      lastAvg: lateAvg,
      growth: lateAvg - earlyAvg,
      accuracy: average(sorted.map(accuracyOf)),
      accuracyGrowth: lateAcc - earlyAcc,
      series: sorted.slice(-6).map((r) => Number(r.score) || 0),
    });
  }
  return rows.sort((a, b) => b.growth - a.growth);
}

export function buildGrowthReport({ results = [], learners = [] }) {
  return {
    weekly: buildWeeklySeries(results),
    rounds: buildRoundSeries(results),
    overall: buildOverallTrend(results),
    students: buildStudentGrowth(results, learners),
  };
}
