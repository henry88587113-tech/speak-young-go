import React, { useEffect, useRef } from 'react';
import { shortestPath } from '@/lib/escapeMaze';

/**
 * EscapeMazeCanvas — 미로를 위에서 내려다보는 화면 (Canvas 2D, HUD는 캔버스 밖)
 *
 * · 내 아바타가 칸 단위로 움직이고, 화면은 그 칸을 천천히 따라간다.
 * · 고등·수능 코스는 손전등 시야(내 주변만 밝음) + 다녀간 길이 희미하게 남는다.
 * · 잠긴 문(자물쇠)은 금색, 열린 문은 초록, 탈출구는 초록 불빛.
 * · 폰에서는 칸이 작아지지 않도록 아바타 주변을 확대해 따라가는 카메라를 쓴다.
 */
export default function EscapeMazeCanvas({
  level, pos, openedDoors, cooldownUntil, frozen, size = 340, wrongFlash = 0, noFog = false, allDoorsOpen = false,
  bossDoorId = '', peers = [],
}) {
  const canvasRef = useRef(null);
  const viewRef = useRef({ x: pos.x, y: pos.y });
  const visitedRef = useRef(new Set());
  const stateRef = useRef({ pos, openedDoors, cooldownUntil, frozen, wrongFlash, allDoorsOpen, bossDoorId, peers });
  const guideRef = useRef([]);

  // 다른 참가자 위치는 2~3초 폴링으로 늦게 들어온다 — 캔버스 효과를 다시 걸지 않도록 ref 로만 건넨다.
  const peersRef = useRef(peers || []);
  peersRef.current = Array.isArray(peers) ? peers : [];

  // 미로는 (course, seed) 두 값으로 완전히 정해진다. 부모가 같은 미로를 새 객체로 다시 넘겨도
  // 캔버스를 다시 잡지 않도록, 효과의존성은 객체가 아니라 이 두 값만 본다(깜박임 방지).
  const levelSeed = level?.seed ?? null;
  const levelCourse = level?.course ?? null;

  useEffect(() => {
    stateRef.current = { pos, openedDoors, cooldownUntil, frozen, wrongFlash, allDoorsOpen, bossDoorId };
  }, [pos, openedDoors, cooldownUntil, frozen, wrongFlash, allDoorsOpen, bossDoorId]);

  /** 다른 참가자 마커 색 — 사람마다 고정된 색이 나오게 pid 해시로 고른다 */
  const peerColor = (pid) => {
    const palette = ['#f472b6', '#38bdf8', '#facc15', '#a78bfa', '#fb923c', '#4ade80', '#22d3ee', '#f87171', '#e879f9'];
    let h = 0;
    const s = String(pid || '');
    for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 100003;
    return palette[h % palette.length];
  };

  // 탈출구까지 가는 다음 칸들(빛나는 점 + 작은 화살표) — 벽에 막혀 헤매지 않게 길을 보여 준다.
  // 잠긴 문은 문제를 풀면 열리므로 길로 본다(문에 닿으면 문제가 열린다).
  // 단, 문 칸·탈출구 칸에는 마커를 그리지 않는다 — 자물쇠·열린 문·남은 시간 숫자·탈출구 그림과 겹치지 않게.
  // 화살 방향은 마커 사이가 아니라 실제 경로의 이전 칸(path[j - 1])을 기준으로 구한다.
  useEffect(() => {
    if (!level) { guideRef.current = []; return; }
    const path = shortestPath(level.cells, level.cols, level.rows, pos, level.exit) || [];
    const skip = new Set();
    for (const d of level.doors || []) skip.add(`${d.x},${d.y}`);
    skip.add(`${level.exit.x},${level.exit.y}`);
    const out = [];
    for (let j = 1; j < path.length && out.length < 6; j += 1) {
      const c = path[j];
      if (skip.has(`${c.x},${c.y}`)) continue;
      const p = path[j - 1];
      out.push({ x: c.x, y: c.y, ang: Math.atan2(c.y - p.y, c.x - p.x) });
    }
    guideRef.current = out;
  }, [levelSeed, levelCourse, pos]);

  useEffect(() => {
    visitedRef.current = new Set();
    viewRef.current = { x: pos.x, y: pos.y };
  }, [levelSeed, levelCourse]);

  const isOpen = (id) => {
    const od = stateRef.current.openedDoors;
    if (!od) return false;
    if (typeof od.has === 'function') return od.has(id);
    // 화면에서는 열린 문 목록을 배열로 넘긴다 — 배열도 '열림'으로 인식해야 한다.
    // (예전에는 배열을 객체로만 읽어서, 문을 다 열어도 자물쇠가 그대로 남아 있었다)
    if (Array.isArray(od)) return od.includes(id);
    return !!od[id];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !level) return undefined;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    // 같은 크기면 canvas.width 를 다시 대입하지 않는다 — 대입하는 순간 캔버스가 지워져 깜박인다.
    const wantPx = Math.round(size * dpr);
    if (canvas.width !== wantPx || canvas.height !== wantPx) {
      canvas.width = wantPx;
      canvas.height = wantPx;
    }
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    let viewCells;
    if (noFog) viewCells = Math.max(level.cols, level.rows);
    else if (level.cols >= 13) viewCells = size < 420 ? 10 : 12;
    else viewCells = size < 420 ? Math.max(7, level.cols - 2) : level.cols;
    const cell = size / viewCells;
    canvas.dataset.viewCells = String(viewCells);

    let raf = 0;
    let last = performance.now();

    const draw = (now) => {
      const dt = Math.min(64, now - last);
      last = now;
      const st = stateRef.current;
      const target = st.pos;
      const view = viewRef.current;
      const ease = Math.min(1, (dt / 1000) * 13);
      view.x += (target.x - view.x) * ease;
      view.y += (target.y - view.y) * ease;
      if (Math.abs(target.x - view.x) < 0.004) view.x = target.x;
      if (Math.abs(target.y - view.y) < 0.004) view.y = target.y;
      visitedRef.current.add(`${target.x},${target.y}`);

      const clampCam = (v, maxV) => Math.max(0, Math.min(maxV, v));
      const camX = viewCells < level.cols ? clampCam(view.x + 0.5 - viewCells / 2, level.cols - viewCells) : (level.cols - viewCells) / 2;
      const camY = viewCells < level.rows ? clampCam(view.y + 0.5 - viewCells / 2, level.rows - viewCells) : (level.rows - viewCells) / 2;
      const ox = -camX * cell;
      const oy = -camY * cell;
      const px = (cx) => ox + cx * cell;
      const py = (cy) => oy + cy * cell;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // 바닥
      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, '#0b1a30');
      bg.addColorStop(1, '#10233d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // 다녀간 길
      ctx.fillStyle = 'rgba(0,199,138,0.10)';
      for (const key of visitedRef.current) {
        const [vx, vy] = key.split(',').map(Number);
        ctx.fillRect(px(vx) + cell * 0.18, py(vy) + cell * 0.18, cell * 0.64, cell * 0.64);
      }

      // 탈출구 불빛
      const exitPulse = 0.45 + Math.sin(now / 500) * 0.15;
      const ex = px(level.exit.x) + cell / 2;
      const ey = py(level.exit.y) + cell / 2;
      const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, cell * 2.4);
      glow.addColorStop(0, `rgba(0,199,138,${exitPulse})`);
      glow.addColorStop(1, 'rgba(0,199,138,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(ex - cell * 2.4, ey - cell * 2.4, cell * 4.8, cell * 4.8);

      // 잠긴 문 / 열린 문
      for (const d of level.doors) {
        const open = isOpen(d.id);
        const cx = px(d.x) + cell / 2;
        const cy = py(d.y) + cell / 2;
        const r = cell * 0.36;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.roundRect(-r, -r, r * 2, r * 2, cell * 0.16);
        if (open) {
          ctx.fillStyle = 'rgba(0,199,138,0.22)';
          ctx.strokeStyle = 'rgba(52,211,153,0.85)';
        } else {
          ctx.fillStyle = 'rgba(255,183,77,0.16)';
          ctx.strokeStyle = 'rgba(255,183,77,0.95)';
          ctx.shadowColor = 'rgba(255,183,77,0.55)';
          ctx.shadowBlur = cell * 0.5;
        }
        ctx.lineWidth = Math.max(1.4, cell * 0.07);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // 열린 문은 자물쇠가 아니라 '열린 문' 그림으로 — 다 연 문에 자물쇠가 남아 보이던 문제 수정
        if (open) {
          const dw = cell * 0.52;
          const dh = cell * 0.58;
          ctx.strokeStyle = '#6ee7b7';
          ctx.lineWidth = Math.max(1.3, cell * 0.055);
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          // 문틀
          ctx.beginPath();
          ctx.moveTo(-dw / 2, dh / 2);
          ctx.lineTo(-dw / 2, -dh / 2);
          ctx.lineTo(dw / 2, -dh / 2);
          ctx.lineTo(dw / 2, dh / 2);
          ctx.stroke();
          // 활짝 열린 문짝(바깥으로 젖혀진 모양)
          ctx.beginPath();
          ctx.moveTo(-dw / 2, dh / 2);
          ctx.lineTo(-dw / 2 - dw * 0.6, -dh * 0.15);
          ctx.stroke();
          // 통과 화살표
          ctx.beginPath();
          ctx.moveTo(-dw * 0.1, dh * 0.08);
          ctx.lineTo(dw * 0.3, dh * 0.08);
          ctx.moveTo(dw * 0.3, dh * 0.08);
          ctx.lineTo(dw * 0.1, -dh * 0.1);
          ctx.moveTo(dw * 0.3, dh * 0.08);
          ctx.lineTo(dw * 0.1, dh * 0.26);
          ctx.stroke();
        } else {
          // 잠긴 문 — 자물쇠 모양 직접 그리기 (기기별 이모지 차이 없이 또렷하게)
          ctx.strokeStyle = '#ffd08a';
          ctx.fillStyle = '#ffd08a';
          ctx.lineWidth = Math.max(1.2, cell * 0.06);
          const bw = cell * 0.34;
          const bh = cell * 0.26;
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bh * 0.15, bw, bh, cell * 0.05);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, -bh * 0.2, cell * 0.12, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = 'rgba(12,18,38,0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, cell * 0.045, 0, Math.PI * 2);
          ctx.fill();
        }

        // 보스 문 — 잠긴 동안 왕관을 얹어 한눈에 구분한다 (연속 3~5문제 미션)
        if (!open && st.bossDoorId && d.id === st.bossDoorId) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♛', 0, -r * 0.92);
        }

        // 오답 후 재도전 대기(1.5초) 남은 시간 — 정수 초만, 한 곳에만 표시한다.
        // (예전에는 rAF 시간(now)과 Date.now() 타임스탬프를 빼서 1.7e12 같은 긴 숫자가 미로 위에 겹쳐 찍혔다)
        const cd = Number(st.cooldownUntil?.[d.id]) || 0;
        const cdLeftMs = cd - Date.now();
        if (!open && cdLeftMs > 0) {
          ctx.fillStyle = 'rgba(8,15,28,0.82)';
          ctx.beginPath();
          ctx.roundRect(-r * 1.05, -r * 1.05, r * 2.1, r * 2.1, cell * 0.16);
          ctx.fill();
          ctx.fillStyle = '#fca5a5';
          ctx.font = `800 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.max(1, Math.ceil(cdLeftMs / 1000))), 0, 0);
        }
        ctx.restore();
      }

      // 탈출구 문
      ctx.save();
      // 문을 다 연 뒤에는 탈출구가 더 또렷하게 보이도록 바깥으로 퍼지는 초록 파문을 한 번 더 그린다
      if (st.allDoorsOpen) {
        const ringR = cell * (0.55 + ((now / 900) % 1) * 0.7);
        ctx.beginPath();
        ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(52,211,153,${Math.max(0, 0.5 - ((now / 900) % 1) * 0.5)})`;
        ctx.lineWidth = Math.max(2, cell * 0.09);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,199,138,0.22)';
      ctx.strokeStyle = 'rgba(52,211,153,0.9)';
      ctx.lineWidth = Math.max(1.4, cell * 0.07);
      ctx.beginPath();
      ctx.roundRect(px(level.exit.x) + cell * 0.14, py(level.exit.y) + cell * 0.1, cell * 0.72, cell * 0.8, cell * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(167,243,208,0.95)';
      const dx = px(level.exit.x) + cell * 0.2;
      const dy = py(level.exit.y) + cell * 0.16;
      const dw = cell * 0.6;
      const dh = cell * 0.7;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, cell * 0.08);
      ctx.fill();
      ctx.fillStyle = 'rgba(6,40,26,0.85)';
      ctx.beginPath();
      ctx.arc(dx + dw * 0.78, dy + dh * 0.55, cell * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 벽 — 칸 전체 폭으로 그려 '통로(문 열린 곳)'가 한눈에 보이게 한다.
      // (예전에는 벽 끝을 조금씩 비우고 그려서, 칸이 작을 때 입구가 막힌 것처럼 보였다)
      ctx.strokeStyle = '#6b83a3';
      ctx.lineWidth = Math.max(2, cell * 0.11);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (const c of level.cells) {
        const x0 = px(c.x);
        const y0 = py(c.y);
        if (c.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
        if (c.s) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
        if (c.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
        if (c.e) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
      }
      ctx.stroke();

      // 탈출구까지 가는 길 안내 — 다음 몇 칸에 부드럽게 빛나는 점(•)과 작은 화살촉(▶)을 그린다.
      // (예전에는 ∨ 꺾쇠를 세로로 쌓아 초록 체크표시(✔️)처럼 보였다 — 모양을 바꾸고 문 칸에는 그리지 않는다)
      const guide = guideRef.current;
      if (guide.length) {
        ctx.save();
        for (let i = 0; i < guide.length; i += 1) {
          const g = guide[i];
          const gx = px(g.x) + cell / 2;
          const gy = py(g.y) + cell / 2;
          const alpha = Math.max(0.3, 0.95 - i * 0.13) * (0.82 + 0.18 * Math.sin(now / 320 + i * 0.7));

          // 부드럽게 퍼지는 초록빛 점
          const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, cell * 0.3);
          halo.addColorStop(0, `rgba(167,243,208,${0.9 * alpha})`);
          halo.addColorStop(0.4, `rgba(52,211,153,${0.5 * alpha})`);
          halo.addColorStop(1, 'rgba(52,211,153,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(gx, gy, cell * 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(209,250,229,${0.95 * alpha})`;
          ctx.beginPath();
          ctx.arc(gx, gy, cell * 0.075, 0, Math.PI * 2);
          ctx.fill();

          // 진행 방향을 분명히 가리키는 작은 화살촉
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(g.ang);
          ctx.fillStyle = `rgba(110,231,183,${alpha})`;
          ctx.shadowColor = 'rgba(52,211,153,0.75)';
          ctx.shadowBlur = cell * 0.2;
          ctx.beginPath();
          ctx.moveTo(cell * 0.32, 0);
          ctx.lineTo(cell * 0.1, -cell * 0.12);
          ctx.lineTo(cell * 0.1, cell * 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 다른 참가자 — 각자 다른 색 마커 + 닉네임 말풍선.
      // (2026-12-15 뮤즈 검수 FAIL: 순위만 동기화되고 미로에는 내 캐릭터만 보였음 → 방 참가자의 실시간 좌표를 그린다.
      //  내 위치·열린 문과는 완전히 별개 값이라 서로 섞이지 않는다.)
      for (const peer of peersRef.current) {
        const gx = Number(peer?.px);
        const gy = Number(peer?.py);
        if (!Number.isFinite(gx) || !Number.isFinite(gy)) continue;
        if (gx < 0 || gy < 0 || gx >= level.cols || gy >= level.rows) continue;
        const cx = px(gx) + cell / 2;
        const cy = py(gy) + cell / 2;
        if (cx < -cell || cy < -cell || cx > size + cell || cy > size + cell) continue;
        const col = peerColor(peer.pid);
        ctx.save();
        ctx.globalAlpha = peer.escaped ? 0.55 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy + cell * 0.18, cell * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = Math.max(1.1, cell * 0.045);
        ctx.stroke();
        // 이름표
        const label = String(peer.name || '참가자').slice(0, 10);
        ctx.font = `800 ${Math.max(9, Math.round(cell * 0.28))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(label).width;
        const bw = tw + cell * 0.34;
        const bh = Math.max(11, cell * 0.38);
        const bx = Math.max(1, Math.min(size - bw - 1, cx - bw / 2));
        const by = Math.max(1, cy - cell * 0.72 - bh / 2);
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, bh * 0.35);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = 'rgba(8,15,28,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#08111f';
        ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }

      // 아바타
      const ax = ox + (view.x + 0.5) * cell;
      const ay = oy + (view.y + 0.5) * cell;
      const torch = ctx.createRadialGradient(ax, ay, 0, ax, ay, cell * 2.1);
      torch.addColorStop(0, 'rgba(253,224,71,0.28)');
      torch.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = torch;
      ctx.fillRect(ax - cell * 2.1, ay - cell * 2.1, cell * 4.2, cell * 4.2);

      const dirX = target.x - view.x;
      const dirY = target.y - view.y;
      const lookX = Math.max(-1, Math.min(1, dirX * 4));
      const lookY = Math.max(-1, Math.min(1, dirY * 4));

      ctx.beginPath();
      ctx.ellipse(ax, ay + cell * 0.3, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fill();

      // 몸통
      ctx.beginPath();
      ctx.arc(ax, ay + cell * 0.12, cell * 0.29, 0, Math.PI * 2);
      ctx.fillStyle = '#1d4ed8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(199,210,254,0.85)';
      ctx.lineWidth = Math.max(1, cell * 0.035);
      ctx.stroke();

      // 얼굴
      const faceR = cell * 0.3;
      const faceX = ax;
      const faceY = ay - cell * 0.04;
      const face = ctx.createRadialGradient(faceX - faceR * 0.3, faceY - faceR * 0.35, faceR * 0.2, faceX, faceY, faceR);
      face.addColorStop(0, '#fff7ed');
      face.addColorStop(1, '#fed7aa');
      ctx.beginPath();
      ctx.arc(faceX, faceY, faceR, 0, Math.PI * 2);
      ctx.fillStyle = face;
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,0.25)';
      ctx.lineWidth = Math.max(0.8, cell * 0.02);
      ctx.stroke();

      // 앞머리
      ctx.beginPath();
      ctx.arc(faceX, faceY - faceR * 0.18, faceR * 0.98, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fillStyle = '#312e81';
      ctx.fill();

      // 눈
      const eyeDX = faceR * 0.38;
      const eyeY = faceY + faceR * 0.1 + lookY * faceR * 0.08;
      const eyeRr = Math.max(1.2, faceR * 0.19);
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(faceX + sgn * eyeDX + lookX * faceR * 0.08, eyeY, eyeRr, 0, Math.PI * 2);
        ctx.fillStyle = '#1e1b4b';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(faceX + sgn * eyeDX + lookX * faceR * 0.08 - eyeRr * 0.3, eyeY - eyeRr * 0.35, eyeRr * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }

      // 입 + 볼
      ctx.beginPath();
      ctx.arc(faceX + lookX * faceR * 0.05, faceY + faceR * 0.42, faceR * 0.22, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = Math.max(0.9, cell * 0.03);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(faceX - faceR * 0.62, faceY + faceR * 0.3, faceR * 0.16, 0, Math.PI * 2);
      ctx.arc(faceX + faceR * 0.62, faceY + faceR * 0.3, faceR * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248,113,113,0.45)';
      ctx.fill();

      // 확대 화면에서 탈출구가 화면 밖이면 가장자리에 초록 화살표
      if (viewCells < level.cols || viewCells < level.rows) {
        const exitCx = px(level.exit.x) + cell / 2;
        const exitCy = py(level.exit.y) + cell / 2;
        if (exitCx < 0 || exitCx > size || exitCy < 0 || exitCy > size) {
          const cxp = Math.max(cell * 0.6, Math.min(size - cell * 0.6, exitCx));
          const cyp = Math.max(cell * 0.6, Math.min(size - cell * 0.6, exitCy));
          ctx.save();
          ctx.translate(cxp, cyp);
          ctx.rotate(Math.atan2(exitCy - cyp || exitCy - size / 2, exitCx - cxp || exitCx - size / 2));
          ctx.fillStyle = 'rgba(52,211,153,0.9)';
          ctx.beginPath();
          ctx.moveTo(cell * 0.26, 0);
          ctx.lineTo(-cell * 0.14, cell * 0.18);
          ctx.lineTo(-cell * 0.14, -cell * 0.18);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 손전등 시야 (고등·수능) — 중계 화면에서는 전체 지도
      // 너무 어두워 안 보이던 문제: 밝은 반경을 넓히고 어둠을 옅게 한다.
      if (level.fog && !noFog) {
        const fog = ctx.createRadialGradient(ax, ay, cell * 3.0, ax, ay, cell * 6.4);
        fog.addColorStop(0, 'rgba(4,7,18,0)');
        fog.addColorStop(0.5, 'rgba(4,7,18,0.16)');
        fog.addColorStop(1, 'rgba(4,7,18,0.7)');
        ctx.fillStyle = fog;
        ctx.fillRect(0, 0, size, size);
      }

      // 문을 다 연 뒤에는 손전등 시야 밖이어도 탈출구 방향 화살표를 항상 띄운다
      if (st.allDoorsOpen) {
        const exitCx = px(level.exit.x) + cell / 2;
        const exitCy = py(level.exit.y) + cell / 2;
        const onScreen = exitCx > cell * 0.7 && exitCx < size - cell * 0.7 && exitCy > cell * 0.7 && exitCy < size - cell * 0.7;
        const cxp = Math.max(cell * 0.7, Math.min(size - cell * 0.7, exitCx));
        const cyp = Math.max(cell * 0.7, Math.min(size - cell * 0.7, exitCy));
        const ang = Math.atan2(exitCy - ay, exitCx - ax);
        if (!onScreen) {
          ctx.save();
          ctx.translate(cxp, cyp);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(52,211,153,0.95)';
          ctx.shadowColor = 'rgba(52,211,153,0.8)';
          ctx.shadowBlur = cell * 0.5;
          ctx.beginPath();
          ctx.moveTo(cell * 0.34, 0);
          ctx.lineTo(-cell * 0.18, cell * 0.24);
          ctx.lineTo(-cell * 0.18, -cell * 0.24);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          // 화면 안에 보이면 아바타에서 탈출구로 향하는 점선 화살표
          ctx.save();
          ctx.strokeStyle = 'rgba(110,231,183,0.85)';
          ctx.lineWidth = Math.max(2, cell * 0.08);
          ctx.lineCap = 'round';
          ctx.setLineDash([cell * 0.18, cell * 0.16]);
          ctx.beginPath();
          ctx.moveTo(ax + Math.cos(ang) * cell * 0.55, ay + Math.sin(ang) * cell * 0.55);
          ctx.lineTo(cxp - Math.cos(ang) * cell * 0.5, cyp - Math.sin(ang) * cell * 0.5);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (st.wrongFlash && now - st.wrongFlash < 320) {
        ctx.fillStyle = 'rgba(248,113,113,0.16)';
        ctx.fillRect(0, 0, size, size);
      }
      if (st.frozen) {
        ctx.fillStyle = 'rgba(8,12,24,0.35)';
        ctx.fillRect(0, 0, size, size);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [levelSeed, levelCourse, size, noFog]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="escape-canvas"
      className="block touch-none rounded-2xl ring-1 ring-white/10"
      style={{ width: size, height: size }}
    />
  );
}
