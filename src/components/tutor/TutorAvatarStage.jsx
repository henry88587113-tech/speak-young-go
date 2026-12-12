import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * TutorAvatarStage — AI 영어 선생님 "Ava"의 무대.
 *
 *  · 기본은 사람 선생님 사진(public/tutor-ava-human.jpg) 아바타.
 *  · 사진을 못 불러오면(오프라인·차단) 같은 자리에 SVG 얼굴 아바타로 자동 대체한다.
 *  · 사진 위에 입 모양 오버레이·얼굴 뒤 빛·음성 파형을 얹어 "정말 말하는" 느낌을 만든다.
 *  · 말할 때는 음성 에너지(energyRef)에 맞춰 입이 열렸다 닫히고, 들을 때는 테두리가 맥동한다.
 */

const IMG_W = 768;
const IMG_H = 1152;
/** 사진 안에서의 입 위치 (비율) */
const MOUTH = { x: 0.5, y: 0.398 };

function SvgTutorFace({ speaking, energyRef }) {
  // 사진이 없을 때 쓰는 단순 도형 얼굴 — 입은 에너지에 맞춰 열린다.
  const mouthRef = useRef(null);
  useEffect(() => {
    let raf = 0;
    let current = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const target = speaking ? Math.min(1, Math.max(0, energyRef?.current || 0)) : 0;
      current += (target - current) * (target > current ? 0.45 : 0.18);
      if (mouthRef.current) {
        mouthRef.current.setAttribute('ry', String(3 + current * 13));
        mouthRef.current.setAttribute('opacity', String(0.55 + current * 0.45));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [speaking, energyRef]);

  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" role="img" aria-label="AI 영어 선생님 Ava">
      <defs>
        <radialGradient id="avaBg" cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#1f3a63" />
          <stop offset="100%" stopColor="#0b1730" />
        </radialGradient>
        <radialGradient id="avaFace" cx="42%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#fff7ed" />
          <stop offset="100%" stopColor="#fed7aa" />
        </radialGradient>
      </defs>
      <rect width="300" height="300" fill="url(#avaBg)" />
      <circle cx="150" cy="118" r="78" fill="url(#avaFace)" stroke="rgba(120,53,15,0.18)" strokeWidth="2" />
      <path d="M72 118c0-62 36-82 78-82s78 20 78 82c-18-30-44-40-78-40s-60 10-78 40z" fill="#312e81" />
      <ellipse cx="120" cy="126" rx="7" ry="9" fill="#1e1b4b" />
      <ellipse cx="180" cy="126" rx="7" ry="9" fill="#1e1b4b" />
      <circle cx="117" cy="122" r="2.4" fill="#fff" />
      <circle cx="177" cy="122" r="2.4" fill="#fff" />
      <ellipse cx="150" cy="168" rx="16" ry="4" fill="#9a3412" ref={mouthRef} opacity="0.6" />
      <circle cx="104" cy="152" r="10" fill="rgba(248,113,113,0.35)" />
      <circle cx="196" cy="152" r="10" fill="rgba(248,113,113,0.35)" />
      <path d="M105 226c18 22 72 22 90 0l16 74H89z" fill="#2563eb" />
      <path d="M150 226v74" stroke="#1d4ed8" strokeWidth="2" />
      <circle cx="150" cy="214" r="7" fill="#fed7aa" />
    </svg>
  );
}

export default function TutorAvatarStage({
  speaking = false,
  listening = false,
  thinking = false,
  energyRef: energyRefProp,
  primaryColor = '#2563EB',
  className,
  name = 'Ava',
  subtitle = '',
  topRight = null,
  labels = {},
}) {
  const stageRef = useRef(null);
  const mouthRef = useRef(null);
  const glowRef = useRef(null);
  const localEnergyRef = useRef(0);
  const energyRef = energyRefProp || localEnergyRef;
  const speakingRef = useRef(speaking);
  const [box, setBox] = useState({ w: 0, h: 0, left: 0, top: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      if (!cw || !ch) return;
      const scale = Math.max(cw / IMG_W, ch / IMG_H);
      const w = IMG_W * scale;
      const h = IMG_H * scale;
      // 세로로 긴 화면에서 입이 이름표에 가리지 않도록 사진을 위로 당긴다.
      const idealTop = ch * 0.54 - MOUTH.y * h;
      const top = Math.max(ch - h, Math.min(0, idealTop));
      setBox({ w, h, left: (cw - w) / 2, top });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    else window.addEventListener('resize', measure);
    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', measure);
    };
  }, [imgFailed]);

  /* 입 모양 — 말할 때 음성 에너지에 맞춰 벌어졌다 닫힌다. */
  useEffect(() => {
    let raf = 0;
    let current = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const target = speakingRef.current ? Math.min(1, Math.max(0, energyRef.current || 0)) : 0;
      current += (target - current) * (target > current ? 0.45 : 0.16);
      if (mouthRef.current) {
        mouthRef.current.style.transform = `translate(-50%, -50%) scale(${1 + current * 0.22}, ${0.5 + current * 1.5})`;
        mouthRef.current.style.opacity = String(current * 0.5);
      }
      if (glowRef.current) {
        glowRef.current.style.opacity = String(0.16 + current * 0.5);
        glowRef.current.style.transform = `translate(-50%, -50%) scale(${1 + current * 0.06})`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [energyRef]);

  const state = thinking ? 'thinking' : speaking ? 'speaking' : listening ? 'listening' : 'ready';
  const statusLabel = {
    thinking: labels.thinking || '생각 중…',
    speaking: labels.speaking || '말하는 중…',
    listening: labels.listening || '듣는 중…',
    ready: labels.ready || '준비됨',
  }[state];

  return (
    <div
      className={cn('relative overflow-hidden rounded-3xl bg-slate-900', className)}
      style={{ background: 'radial-gradient(120% 90% at 50% 10%, #24395f 0%, #14213a 55%, #0b1222 100%)' }}
      data-testid="tutor-avatar"
      data-avatar-state={state}
      data-avatar-kind={imgFailed ? 'svg' : 'photo'}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(52% 44% at 50% 30%, ${primaryColor}44 0%, transparent 72%)` }}
      />

      <div ref={stageRef} className="absolute inset-0 overflow-hidden">
        {imgFailed ? (
          <SvgTutorFace speaking={speaking} energyRef={energyRef} />
        ) : (
          box.w > 0 && (
            <div className="absolute" style={{ width: box.w, height: box.h, left: box.left, top: box.top }}>
              <img
                src={`${import.meta.env.BASE_URL}tutor-ava-human.jpg`}
                alt="AI 영어 선생님 Ava"
                className="h-full w-full select-none object-cover"
                draggable="false"
                onError={() => setImgFailed(true)}
              />

              {/* 말할 때 얼굴 뒤 따뜻한 빛 */}
              <div
                ref={glowRef}
                className="pointer-events-none absolute rounded-full"
                style={{
                  left: '50%',
                  top: '34%',
                  width: '62%',
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                  opacity: 0.16,
                  background: `radial-gradient(circle, ${primaryColor}66 0%, ${primaryColor}22 45%, transparent 70%)`,
                  mixBlendMode: 'screen',
                }}
              />

              {/* 입 — 말할 때 열리는 오버레이 */}
              <div
                ref={mouthRef}
                className="pointer-events-none absolute rounded-full"
                style={{
                  left: `${MOUTH.x * 100}%`,
                  top: `${MOUTH.y * 100}%`,
                  width: '9%',
                  height: '5%',
                  transform: 'translate(-50%, -50%) scale(1, 0.5)',
                  background: 'radial-gradient(ellipse at 50% 40%, rgba(70,20,28,0.9) 0%, rgba(110,40,50,0.55) 55%, transparent 100%)',
                  boxShadow: '0 0 10px rgba(0,0,0,0.18)',
                  filter: 'blur(2.2px)',
                  opacity: 0,
                  willChange: 'transform, opacity',
                }}
              />

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            </div>
          )
        )}
      </div>

      {listening && (
        <div
          className="pointer-events-none absolute inset-0 animate-pulse rounded-3xl"
          style={{ boxShadow: `inset 0 0 0 2px ${primaryColor}, inset 0 0 26px ${primaryColor}55` }}
        />
      )}

      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md transition-colors',
            state === 'speaking' && 'bg-emerald-400/25 text-emerald-100',
            state === 'listening' && 'bg-sky-400/25 text-sky-100',
            state === 'thinking' && 'bg-amber-300/25 text-amber-100',
            state === 'ready' && 'bg-white/12 text-white/80'
          )}
          data-testid="tutor-avatar-status"
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              state === 'speaking' && 'animate-pulse bg-emerald-300',
              state === 'listening' && 'animate-pulse bg-sky-300',
              state === 'thinking' && 'animate-ping bg-amber-300',
              state === 'ready' && 'bg-emerald-300/80'
            )}
          />
          {statusLabel}
        </span>
        <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium text-white/60 backdrop-blur-md">
          AI TUTOR
        </span>
      </div>

      {topRight && <div className="absolute right-3 top-3">{topRight}</div>}

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-4 pb-3 pt-10">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-white">
            {name}
            <span className="rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-200">
              {labels.nativeBadge || '원어민 선생님'}
            </span>
          </p>
          {subtitle ? <p className="truncate text-[10px] text-white/65">{subtitle}</p> : null}
        </div>
        {speaking ? (
          <span className="flex h-5 items-end gap-[2px]" data-testid="tutor-avatar-wave" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="w-[2px] animate-pulse rounded-full bg-emerald-300/90"
                style={{ animationDelay: `${i * 0.12}s`, height: `${6 + (i % 3) * 4}px` }}
              />
            ))}
          </span>
        ) : (
          <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-medium text-white/75">
            {state === 'listening' ? 'Listening' : state === 'thinking' ? 'Thinking' : 'Ready'}
          </span>
        )}
      </div>
    </div>
  );
}
