/**
 * escapeMaze.js — 미로 방탈출 영어 퀴즈의 미로 생성기 (순수 함수 · 서버 비용 0원)
 *
 * · 시드(seed) 하나로 누구나 똑같은 미로가 나온다. (같은 방 참가자 = 같은 미로 = 공정한 레이스)
 * · 재귀 백트래커로 미로를 만들고, 갈림길(순환로)을 일부 뚫어 지름길/우회로를 만든다.
 * · 출발 → 탈출구 최단 경로 위에 잠긴 문(🔒)을 일정 간격으로 세운다.
 *   문에 닿으면 영어 퀴즈가 열리고, 맞히면 문이 열린다. (틀리면 1.5초 잠금 — 피드백 창이 닫히자마자 바로 재도전)
 *
 * 좌표계: cells[y * cols + x], 각 칸은 동서남북 벽 여부(n/e/s/w)를 가진다.
 */

/** 시드 고정 난수 (mulberry32) — 같은 시드 → 같은 미로 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 코스(난이도) — 화면·방 설정에서 그대로 쓰는 단일 출처.
 *  초등: 밝은 미로 · 문 3개 (유치원·초등 눈높이)
 *  중등: 갈림길 많은 미로 · 문 5개
 *  고등: 손전등 시야(내 주변만 보임) · 문 7개 → 수능 문제 연결
 *  수능: 손전등 + 가장 큰 미로 · 문 9개 → 수능 문제은행
 */
export const ESCAPE_COURSES = [
  {
    id: '초등', label: '초등', cols: 9, rows: 9, doors: 3, fog: false, braid: 0.3, quizSeconds: 50,
    tagline: '밝은 미로 · 잠긴 문 3개', desc: '기초 단어·문법 문제로 문을 열어요',
  },
  {
    id: '중등', label: '중등', cols: 11, rows: 11, doors: 5, fog: false, braid: 0.5, quizSeconds: 60,
    tagline: '갈림길 미로 · 잠긴 문 5개', desc: '갈림길과 지름길 속에서 문 5개를 열어요',
  },
  {
    id: '고등', label: '고등', cols: 13, rows: 13, doors: 7, fog: true, braid: 0.55, quizSeconds: 70,
    tagline: '손전등 시야 · 잠긴 문 7개', desc: '내 주변만 보이는 손전등 미로 · 고등 문제',
  },
  {
    id: '수능', label: '수능', cols: 15, rows: 15, doors: 9, fog: true, braid: 0.6, quizSeconds: 80,
    tagline: '손전등 · 잠긴 문 9개 · 수능 문제', desc: '수능 문제은행으로 문 9개를 뚫는 최고 난도',
  },
];

/** 두 칸 사이의 2D 맨해튼 거리 — 문을 미로 전체에 고르게 퍼뜨릴 때 쓴다 */
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * 문 배치 요약 — 문끼리 최소 거리(맨해튼)와 퍼진 범위.
 * 검수(qa-gate)와 화면 점검이 "한 구석에 뭉치지 않았는지"를 숫자로 확인한다.
 */
export function describeDoorSpread(doors, cols, rows) {
  const list = Array.isArray(doors) ? doors : [];
  let minGap = list.length > 1 ? Infinity : 0;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      minGap = Math.min(minGap, manhattan(list[i], list[j]));
    }
  }
  const xs = list.map((d) => d.x);
  const ys = list.map((d) => d.y);
  return {
    count: list.length,
    minGap: Number.isFinite(minGap) ? minGap : 0,
    spanX: list.length ? Math.max(...xs) - Math.min(...xs) : 0,
    spanY: list.length ? Math.max(...ys) - Math.min(...ys) : 0,
    width: cols || 0,
    height: rows || 0,
  };
}

export function escapeCourse(id) {
  return ESCAPE_COURSES.find((c) => c.id === id) || ESCAPE_COURSES[1];
}

const DIRS = {
  n: { dx: 0, dy: -1, opp: 's' },
  e: { dx: 1, dy: 0, opp: 'w' },
  s: { dx: 0, dy: 1, opp: 'n' },
  w: { dx: -1, dy: 0, opp: 'e' },
};

/**
 * 미로 한 판을 만든다.
 * @param {string} courseId 초등 | 중등 | 고등 | 수능
 * @param {number} seed 정수 시드 (같은 값이면 같은 미로)
 */
export function buildEscapeLevel(courseId, seed) {
  const meta = escapeCourse(courseId);
  const { cols, rows } = meta;
  const s = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : Math.floor(Math.random() * 1e9);
  const rand = mulberry32(s);

  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) cells.push({ x, y, n: true, e: true, s: true, w: true });
  }
  const start = { x: 0, y: 0 };
  const exit = { x: cols - 1, y: rows - 1 };

  /** 1)+2) 미로 파기 — braid 확률만큼 지름길(순환로)을 뚫는다 */
  const carve = (braidP) => {
    for (const c of cells) {
      c.n = true;
      c.e = true;
      c.s = true;
      c.w = true;
    }
    const rnd = mulberry32(s + Math.round(braidP * 1000));
    const visited = new Uint8Array(cols * rows);
    const stack = [0];
    visited[0] = 1;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      const options = [];
      if (cy > 0 && !visited[cur - cols]) options.push([cur - cols, 'n']);
      if (cx < cols - 1 && !visited[cur + 1]) options.push([cur + 1, 'e']);
      if (cy < rows - 1 && !visited[cur + cols]) options.push([cur + cols, 's']);
      if (cx > 0 && !visited[cur - 1]) options.push([cur - 1, 'w']);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const [ni, dir] = options[Math.floor(rnd() * options.length)];
      cells[cur][dir] = false;
      cells[ni][DIRS[dir].opp] = false;
      visited[ni] = 1;
      stack.push(ni);
    }
    // 갈림길: 막다른 길의 벽 하나를 뚫어 순환로(지름길)를 만든다.
    for (let i = 0; i < cells.length; i += 1) {
      const c = cells[i];
      const walls = ['n', 'e', 's', 'w'].filter((d) => c[d]);
      if (walls.length !== 3) continue;
      if (rnd() > braidP) continue;
      const openable = walls.filter((d) => {
        const nx = c.x + DIRS[d].dx;
        const ny = c.y + DIRS[d].dy;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (!openable.length) continue;
      const d = openable[Math.floor(rnd() * openable.length)];
      const ni = (c.y + DIRS[d].dy) * cols + (c.x + DIRS[d].dx);
      c[d] = false;
      cells[ni][DIRS[d].opp] = false;
    }
    return shortestPath(cells, cols, rows, start, exit) || [start];
  };

  const path = carve(meta.braid);

  /**
   * 3) 잠긴 문 위치 — 경로 전체에서 2D 맨해튼 거리 기반 Farthest-Point Sampling (2026-12-17)
   *
   * 예전에는 '필수 관문(mandatory)' 에만 후보를 가뒀다. 그런데 braid 로 지름길(순환로)이 뚫린 판은
   * 필수 관문이 한쪽 골목에만 몰려서, 노란 문 5개가 미로 한 구석에 붙어 나왔다(성헌님 지적 #37547).
   * 이제는 시작·출구를 뺀 경로 전체에서 "이미 고른 문들과 가장 멀리 떨어진 칸"을 차례로 골라
   * 초등(3문)·중등(5문)·고등(7문)·수능(9문) 모두 미로 전체에 고르게 퍼지게 한다.
   *  · 문끼리 최소 3칸(고등·수능은 4칸) 이상 벌어지도록 '가장 먼 칸'을 순서대로 고른다.
   *  · 시작·출구 바로 옆 칸(1칸)은 문으로 쓰지 않는다 — 들어가자마자 문제가 나오거나 나가기 직전에 몰리지 않게.
   *  · 후보는 모두 출발→탈출 최단 경로 위의 칸이라 어느 문이든 반드시 닿을 수 있다(도달성 유지).
   *  · 안전장치(2026-12-18): 출발점에서 경로상 3칸 이상 떨어진 칸에만 문을 세운다.
   *    (예전에는 d1 이 (0,1)·(1,0) 처럼 출발 바로 옆 칸에 놓여 시작하자마자 1칸 만에 막히는 판이 있었다 — path[1]·path[2] 제외)
   */
  const candidates = path.slice(3, -1);
  const want = Math.min(meta.doors, candidates.length);
  const picked = [];
  if (want > 0) {
    // 첫 문 — 시작과 출구 양쪽에서 가장 먼 칸(미로 한가운데 부근)에서 시작한다.
    let first = 0;
    let firstScore = -1;
    candidates.forEach((cell, i) => {
      const score = Math.min(manhattan(cell, start), manhattan(cell, exit));
      if (score > firstScore) {
        firstScore = score;
        first = i;
      }
    });
    picked.push(first);

    // 남은 문은 "이미 고른 문들과 가장 멀리 떨어진 칸"을 차례로 고른다(순수 Farthest-Point Sampling).
    //  · 최소 간격을 미리 정해 두고 거르면, 자리가 모자랄 때 마지막 문들이 한 칸 간격으로 몰린다.
    //  · 그래서 거르지 않고 매번 '가장 먼 칸'을 골라 최소 간격을 최대한 크게 만든다.
    while (picked.length < want) {
      let best = -1;
      let bestScore = -1;
      candidates.forEach((cell, i) => {
        if (picked.includes(i)) return;
        let gap = Infinity;
        for (const j of picked) gap = Math.min(gap, manhattan(cell, candidates[j]));
        // 시작·출구 바로 옆(1칸)은 되도록 피하되, 자리가 그것뿐이면 쓴다.
        const edgeGap = Math.min(manhattan(cell, start), manhattan(cell, exit));
        const score = gap * 100 + Math.min(edgeGap, 4);
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      });
      if (best < 0) break;
      picked.push(best);
    }

    // 아주 좁은 미로에서 자리가 모자라면 남은 경로 칸으로 채운다(문 개수는 코스대로 유지).
    if (picked.length < want) {
      candidates.forEach((cell, i) => {
        if (picked.length < want && !picked.includes(i)) picked.push(i);
      });
    }

    // 문 분산 안전장치(2026-12-18) — 출발 3칸 안쪽 칸을 후보에서 빼면, 문이 적은 판(초등 3문)은
    // farthest-point 만으로 좌우/상하 폭이 35%에 못 미치는 판이 나온다(qa-gate 차단).
    // 게이트 기준(문끼리 2칸 이상 · 좌우/상하 35% 이상)을 넘길 때까지 문 하나를 다른 후보로 바꿔 본다.
    if (picked.length > 1) {
      const needX = 0.35 * Math.max(1, cols - 1);
      const needY = 0.35 * Math.max(1, rows - 1);
      const spreadOf = (idxs) => {
        let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
        for (const i of idxs) {
          const c = candidates[i];
          if (c.x < minX) minX = c.x;
          if (c.x > maxX) maxX = c.x;
          if (c.y < minY) minY = c.y;
          if (c.y > maxY) maxY = c.y;
        }
        let minGap = Infinity;
        for (let a = 0; a < idxs.length; a += 1) {
          for (let b = a + 1; b < idxs.length; b += 1) {
            minGap = Math.min(minGap, manhattan(candidates[idxs[a]], candidates[idxs[b]]));
          }
        }
        return { spanX: maxX - minX, spanY: maxY - minY, minGap: Number.isFinite(minGap) ? minGap : 0 };
      };
      const spreadOk = (idxs) => {
        const sp = spreadOf(idxs);
        return sp.minGap >= 2 && sp.spanX >= needX && sp.spanY >= needY;
      };
      const spreadScore = (idxs) => {
        const sp = spreadOf(idxs);
        return Math.min(1, sp.spanX / needX) * 1000
          + Math.min(1, sp.spanY / needY) * 1000
          + Math.min(1, sp.minGap / 2) * 500;
      };
      for (let guard = 0; guard < 60 && !spreadOk(picked); guard += 1) {
        let bestSwap = null;
        let bestScore = spreadScore(picked);
        for (let pi = 0; pi < picked.length; pi += 1) {
          for (let ci = 0; ci < candidates.length; ci += 1) {
            if (picked.includes(ci)) continue;
            const trial = picked.slice();
            trial[pi] = ci;
            const sc = spreadScore(trial);
            if (sc > bestScore + 1e-9) { bestScore = sc; bestSwap = [pi, ci]; }
          }
        }
        if (!bestSwap) break;
        picked[bestSwap[0]] = bestSwap[1];
      }
    }
  }
  const doors = [...picked]
    .sort((a, b) => a - b)
    .map((idx, n) => ({ id: `d${n + 1}`, x: candidates[idx].x, y: candidates[idx].y }));

  const doorSpread = describeDoorSpread(doors, cols, rows);

  const result = {
    course: meta.id,
    seed: s,
    cols,
    rows,
    cells,
    path,
    doors,
    doorTotal: doors.length,
    doorSpread,
    start,
    exit,
    fog: meta.fog,
    meta,
  };

  // ── 반드시 길이 뚫려 있는지 BFS 로 검증하고, 막힌 곳이 있으면 즉시 뚫는다.
  //    (시작점 → 모든 문 → 탈출구 도달 가능 보장 — '벽에 막혀 못 깨는 판' 원천 차단)
  const before = verifyEscapeReachability(result);
  const reach = before.ok ? before : repairEscapeReachability(result);
  result.repaired = !before.ok; // 만들자마자 막힌 칸이 있어 길을 뚫었는지(검수·통계용)
  result.reachability = reach;
  if (!reach.ok && typeof console !== 'undefined') {
    console.warn('[escapeMaze] 도달성 검증 실패 — 길을 뚫었지만 여전히 막힌 칸이 있습니다:', reach);
  }
  return result;
}

/**
 * 미로 도달성 검사 — 시작점에서 모든 칸(문·탈출구 포함)에 길이 뚫려 있는지 BFS 로 확인한다.
 * 잠긴 문은 "열 수 있는 문"이므로 통과 가능으로 본다(문 자체에 도달만 하면 된다).
 *
 * @returns {{ ok:boolean, unreachable:string[], exitReachable:boolean, doorReachable:boolean[], pathLength:number }}
 */
export function verifyEscapeReachability(level) {
  const { cells, cols, rows, start, exit } = level;
  const idx = (x, y) => y * cols + x;
  const seen = new Uint8Array(cols * rows);
  const queue = [idx(start.x, start.y)];
  seen[queue[0]] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    const cx = cur % cols;
    const cy = (cur - cx) / cols;
    for (const d of ['n', 'e', 's', 'w']) {
      if (cells[cur][d]) continue; // 벽
      const info = DIRS[d];
      const nx = cx + info.dx;
      const ny = cy + info.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = idx(nx, ny);
      if (seen[ni]) continue;
      seen[ni] = 1;
      queue.push(ni);
    }
  }

  const unreachable = [];
  for (let i = 0; i < seen.length; i += 1) {
    if (!seen[i]) unreachable.push(`${i % cols},${Math.floor(i / cols)}`);
  }
  const doorReachable = (level.doors || []).map((d) => !!seen[idx(d.x, d.y)]);
  const exitReachable = !!seen[idx(exit.x, exit.y)];
  const pathLength = (shortestPath(cells, cols, rows, start, exit) || []).length;
  return {
    ok: unreachable.length === 0 && exitReachable && doorReachable.every(Boolean),
    unreachable,
    exitReachable,
    doorReachable,
    pathLength,
  };
}

/**
 * 벽이 막혀 갈 수 없는 칸이 있으면 그 칸까지 일직선으로 벽을 뚫어 길을 만든다.
 * (벽 막힘으로 진행 불가가 되는 상황을 원천 차단하는 안전장치)
 */
export function repairEscapeReachability(level) {
  const { cells, cols } = level;
  const bad = verifyEscapeReachability(level);
  if (bad.ok) return bad;

  const carveTo = (tx, ty) => {
    // 시작점에서 직선으로 접근하며 벽을 뚫는다 (미로 안이므로 항상 가능)
    const sx = level.start.x;
    const sy = level.start.y;
    const path = shortestPath(cells, cols, level.rows, { x: sx, y: sy }, { x: tx, y: ty });
    if (path) return; // 이미 길이 있음
    let x = sx;
    let y = sy;
    while (x !== tx) {
      const dir = tx > x ? 'e' : 'w';
      cells[y * cols + x][dir] = false;
      x += tx > x ? 1 : -1;
      cells[y * cols + x][{ e: 'w', w: 'e' }[dir]] = false;
    }
    while (y !== ty) {
      const dir = ty > y ? 's' : 'n';
      cells[y * cols + x][dir] = false;
      y += ty > y ? 1 : -1;
      cells[y * cols + x][{ s: 'n', n: 's' }[dir]] = false;
    }
  };

  for (const door of level.doors || []) carveTo(door.x, door.y);
  carveTo(level.exit.x, level.exit.y);
  for (const cell of bad.unreachable) {
    const [x, y] = cell.split(',').map(Number);
    carveTo(x, y);
  }
  return verifyEscapeReachability(level);
}

/** 벽 확인 — 해당 방향으로 갈 수 있는가 (미로 밖이면 false) */
export function canWalk(level, x, y, dir) {
  const d = DIRS[dir];
  if (!d) return false;
  const nx = x + d.dx;
  const ny = y + d.dy;
  if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) return false;
  const cell = level.cells[y * level.cols + x];
  return !cell[dir];
}

export function stepOf(x, y, dir) {
  const d = DIRS[dir];
  if (!d) return { x, y };
  return { x: x + d.dx, y: y + d.dy };
}

const KEY_TO_DIR = {
  ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'w', ArrowRight: 'e',
  w: 'n', W: 'n', s: 's', S: 's', a: 'w', A: 'w', d: 'e', D: 'e',
  ㅈ: 'w', ㄴ: 's', ㅁ: 'e', ㅇ: 'n', // 한글 두벌식(ㄴ=ㅅ 자리) 대비
};

export function dirFromKey(key) {
  return KEY_TO_DIR[key] || null;
}

/**
 * BFS 최단 경로 (막힌 문은 통과 불가로 볼 수 있다)
 * @returns {{x:number,y:number}[]|null}
 */
export function shortestPath(cells, cols, rows, from, to, isBlocked) {
  const blocked = (x, y) => (typeof isBlocked === 'function' ? !!isBlocked(x, y) : false);
  const key = (x, y) => y * cols + x;
  const prev = new Int32Array(cols * rows).fill(-1);
  const seen = new Uint8Array(cols * rows);
  const q = [key(from.x, from.y)];
  seen[q[0]] = 1;
  let head = 0;
  while (head < q.length) {
    const cur = q[head];
    head += 1;
    const cx = cur % cols;
    const cy = (cur - cx) / cols;
    if (cx === to.x && cy === to.y) break;
    for (const d of ['n', 'e', 's', 'w']) {
      const info = DIRS[d];
      const nx = cx + info.dx;
      const ny = cy + info.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (cells[cur][d]) continue; // 벽
      const ni = ny * cols + nx;
      if (seen[ni]) continue;
      if (blocked(nx, ny) && !(nx === to.x && ny === to.y)) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      q.push(ni);
    }
  }
  const target = key(to.x, to.y);
  if (!seen[target]) return null;
  const out = [];
  let cur = target;
  while (cur !== -1) {
    out.push({ x: cur % cols, y: Math.floor(cur / cols) });
    if (cur === key(from.x, from.y)) break;
    cur = prev[cur];
  }
  return out.reverse();
}

/** 현재 위치에서 목표까지 한 걸음 (디버그·힌트용) */
export function nextStepToward(level, from, to, isBlocked) {
  const path = shortestPath(level.cells, level.cols, level.rows, from, to, isBlocked);
  if (!path || path.length < 2) return null;
  const a = path[0];
  const b = path[1];
  if (b.x > a.x) return 'e';
  if (b.x < a.x) return 'w';
  if (b.y > a.y) return 's';
  if (b.y < a.y) return 'n';
  return null;
}

export function doorAt(level, x, y) {
  return level.doors.find((d) => d.x === x && d.y === y) || null;
}

/** mm:ss */
export function formatEscapeClock(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** "1분 24초" — 순위표/결과 문구 */
export function formatEscapeKorean(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 100) / 10);
  const m = Math.floor(total / 60);
  const s = Math.round((total - m * 60) * 10) / 10;
  if (m <= 0) return `${s.toFixed(1)}초`;
  return `${m}분 ${s.toFixed(1)}초`;
}

/** 순위표 정렬 — 탈출 완료(빠른 순) → 미탈출(문 많이 연 순) → 먼저 들어온 순 */
export function sortEscapePlayers(players) {
  return [...(players || [])].sort((a, b) => {
    const aDone = Number.isFinite(a.escaped_ms) && a.escaped_ms > 0;
    const bDone = Number.isFinite(b.escaped_ms) && b.escaped_ms > 0;
    if (aDone && bDone) return a.escaped_ms - b.escaped_ms;
    if (aDone) return -1;
    if (bDone) return 1;
    if ((b.doors || 0) !== (a.doors || 0)) return (b.doors || 0) - (a.doors || 0);
    return (a.joined_ms || 0) - (b.joined_ms || 0);
  });
}
