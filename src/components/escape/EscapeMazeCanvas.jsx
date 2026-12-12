import React, { useEffect, useRef } from 'react';

/**
 * EscapeMazeCanvas — 미로를 위에서 내려다보는 화면 (Canvas 2D, HUD는 캔버스 밖)
 *
 * · 내 아바타가 칸 단위로 움직이고, 화면은 그 칸을 천천히 따라간다.
 * · 고등·수능 코스는 손전등 시야(내 주변만 밝음) + 다녀간 길이 희미하게 남는다.
 * · 잠긴 문(자물쇠)은 금색, 열린 문은 초록, 탈출구는 초록 불빛.
 * · 폰에서는 칸이 작아지지 않도록 아바타 주변을 확대해 따라가는 카메라를 쓴다.
 */
export default function EscapeMazeCanvas({
  level, pos, openedDoors, cooldownUntil, frozen, size = 340, wrongFlash = 0, noFog = false,
}) {
  const canvasRef = useRef(null);
  const viewRef = useRef({ x: pos.x, y: pos.y });
  const visitedRef = useRef(new Set());
  const stateRef = useRef({ pos, openedDoors, cooldownUntil, frozen, wrongFlash });

  useEffect(() => {
    stateRef.current = { pos, openedDoors, cooldownUntil, frozen, wrongFlash };
  }, [pos, openedDoors, cooldownUntil, frozen, wrongFlash]);

  useEffect(() => {
    visitedRef.current = new Set();
    viewRef.current = { x: pos.x, y: pos.y };
  }, [level]);

  const isOpen = (id) => {
    const od = stateRef.current.openedDoors;
    if (!od) return false;
    return typeof od.has === 'function' ? od.has(id) : !!od[id];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !level) return undefined;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    let viewCells;
    if (noFog) viewCells = Math.max(level.cols, level.rows);
    else if (level.cols >= 13) viewCells = size < 420 ? 9 : 11;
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

        // 자물쇠 모양 직접 그리기 (기기별 이모지 차이 없이 또렷하게)
        ctx.strokeStyle = open ? '#6ee7b7' : '#ffd08a';
        ctx.fillStyle = open ? '#6ee7b7' : '#ffd08a';
        ctx.lineWidth = Math.max(1.2, cell * 0.06);
        const bw = cell * 0.34;
        const bh = cell * 0.26;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh * 0.15, bw, bh, cell * 0.05);
        ctx.fill();
        if (!open) {
          ctx.beginPath();
          ctx.arc(0, -bh * 0.2, cell * 0.12, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = 'rgba(12,18,38,0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, cell * 0.045, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(-cell * 0.1, -bh * 0.22, cell * 0.11, Math.PI * 0.9, Math.PI * 2.1);
          ctx.stroke();
        }

        // 오답 후 재도전 대기(5초) 남은 시간
        const cd = st.cooldownUntil?.[d.id] || 0;
        if (!open && cd > now) {
          ctx.fillStyle = 'rgba(8,15,28,0.82)';
          ctx.beginPath();
          ctx.roundRect(-r * 1.05, -r * 1.05, r * 2.1, r * 2.1, cell * 0.16);
          ctx.fill();
          ctx.fillStyle = '#fca5a5';
          ctx.font = `800 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(Math.ceil((cd - now) / 1000)), 0, 0);
        }
        ctx.restore();
      }

      // 탈출구 문
      ctx.save();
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

      // 벽
      ctx.strokeStyle = '#5b7292';
      ctx.lineWidth = Math.max(1.8, cell * 0.13);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const c of level.cells) {
        const x0 = px(c.x);
        const y0 = py(c.y);
        if (c.n) { ctx.moveTo(x0 + cell * 0.06, y0); ctx.lineTo(x0 + cell * 0.94, y0); }
        if (c.s) { ctx.moveTo(x0 + cell * 0.06, y0 + cell); ctx.lineTo(x0 + cell * 0.94, y0 + cell); }
        if (c.w) { ctx.moveTo(x0, y0 + cell * 0.06); ctx.lineTo(x0, y0 + cell * 0.94); }
        if (c.e) { ctx.moveTo(x0 + cell, y0 + cell * 0.06); ctx.lineTo(x0 + cell, y0 + cell * 0.94); }
      }
      ctx.stroke();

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
      if (level.fog && !noFog) {
        const fog = ctx.createRadialGradient(ax, ay, cell * 2.0, ax, ay, cell * 4.8);
        fog.addColorStop(0, 'rgba(4,7,18,0)');
        fog.addColorStop(0.45, 'rgba(4,7,18,0.3)');
        fog.addColorStop(1, 'rgba(4,7,18,0.86)');
        ctx.fillStyle = fog;
        ctx.fillRect(0, 0, size, size);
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
  }, [level, size, noFog]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="escape-canvas"
      className="block touch-none rounded-2xl ring-1 ring-white/10"
      style={{ width: size, height: size }}
    />
  );
}
