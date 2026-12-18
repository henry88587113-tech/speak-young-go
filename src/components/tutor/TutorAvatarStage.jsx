import React, { memo, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import VoiceWaveBars from '@/components/tutor/VoiceWaveBars';

/**
 * TutorAvatarStage — AI 영어 선생님 "Ava"의 무대.
 *
 *  · 기본은 사람 선생님 사진(public/tutor-ava-human.jpg) 아바타.
 *  · 사진을 못 불러오면(오프라인·차단) 같은 자리에 SVG 얼굴 아바타로 자동 대체한다.
 *  · 사진은 그대로 두고(가짜 입 스티커 없음), 상태(말하기·듣기·생각)는 테두리 빛 링과
 *    작은 음성 파형으로 보여 준다.
 *
 *  ⚠️ 2026-12-18 아이폰 Safari '화면 깜박임' 완전 수리 — 이 파일의 렌더 원칙
 *    · 사진(<img>)은 **절대 매 프레임 움직이지 않는다**. translate/rotate/scale 을 rAF 로
 *      바꾸면 iOS Safari 가 큰 이미지 레이어를 매 프레임 다시 래스터화하다가 레이어를
 *      비워 버려 사진이 순간적으로 사라지며 깜박인다(주은 양 아이폰 17:41 영상에서
 *      말하는 동안 사진이 약 5Hz 로 사라졌다 나타났다).
 *    · 큰 레이어(사진·전체 크기 빛 링)에는 will-change / filter(blur·drop-shadow) / 매 프레임
 *      transform·opacity 변경을 쓰지 않는다.
 *    · 상태가 바뀔 때만(턴당 몇 번) opacity·색이 CSS transition 으로 부드럽게 바뀐다.
 *    · 입 모양 파형(VoiceWaveBars)은 작은 막대의 transform(scaleY) 만 매 프레임 바꾼다(합성 레이어).
 *  · 그래서 이 컴포넌트에는 rAF 루프가 없다. energyRef 는 호환용으로 받아만 둔다.
 */

const IMG_W = 768;
const IMG_H = 1152;
/** 사진에서 화면 중심에 두고 싶은 지점(입 부근) 비율 — 구도 잡기용 */
const FACE_FOCUS = { y: 0.43 };
/** 사진 안에서의 눈 위치 (비율) — 깜박임 오버레이용 */
const EYES = [{ x: 0.349, y: 0.306 }, { x: 0.651, y: 0.306 }];

/** '#2563EB' → 'rgba(37,99,235,0.42)' */
function withAlpha(hex, alpha) {
  const raw = String(hex || '#2563eb').replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n) || full.length !== 6) return `rgba(37,99,235,${alpha})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function SvgTutorFace() {
  // 사진이 없을 때 쓰는 단순 도형 얼굴 — 정적(깜박임 원인인 rAF 입 움직임 없음).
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
      <ellipse cx="150" cy="168" rx="16" ry="4" fill="#9a3412" opacity="0.6" />
      <circle cx="104" cy="152" r="10" fill="rgba(248,113,113,0.35)" />
      <circle cx="196" cy="152" r="10" fill="rgba(248,113,113,0.35)" />
      <path d="M105 226c18 22 72 22 90 0l16 74H89z" fill="#2563eb" />
      <path d="M150 226v74" stroke="#1d4ed8" strokeWidth="2" />
      <circle cx="150" cy="214" r="7" fill="#fed7aa" />
    </svg>
  );
}

function TutorAvatarStage({
  speaking = false,
  listening = false,
  thinking = false,
  energyRef: energyRefProp,
  primaryColor = '#2563EB',
  className,
  name = 'Ava',
  subtitle = '',
  topRight = null,
  minimal = false,
  labels = {},
}) {
  const stageRef = useRef(null);
  const localEnergyRef = useRef(0);
  const energyRef = energyRefProp || localEnergyRef;
  const [box, setBox] = useState({ w: 0, h: 0, left: 0, top: 0 });
  const [imgFailed, setImgFailed] = useState(false);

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
      const idealTop = ch * 0.54 - FACE_FOCUS.y * h;
      const top = Math.max(ch - h, Math.min(0, idealTop));
      // 같은 크기면 그대로 둔다 — iOS Safari 주소창/키보드 변화로 ResizeObserver 가 반복돼도 재렌더·재페인트하지 않게
      setBox((prev) => (prev.w === w && prev.h === h && prev.left === (cw - w) / 2 && prev.top === top
        ? prev : { w, h, left: (cw - w) / 2, top }));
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

  const state = thinking ? 'thinking' : speaking ? 'speaking' : listening ? 'listening' : 'ready';
  const statusLabel = {
    thinking: labels.thinking || '생각 중…',
    speaking: labels.speaking || '말하는 중…',
    listening: labels.listening || '듣는 중…',
    ready: labels.ready || '준비됨',
  }[state];

  /* 상태별 테두리 색 — 상태가 바뀔 때만 바뀐다(매 프레임 변경 없음) */
  const ringColor = state === 'speaking'
    ? primaryColor
    : state === 'listening'
      ? '#38bdf8'
      : state === 'thinking'
        ? '#fbbf24'
        : withAlpha(primaryColor, 0.5);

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
          <SvgTutorFace />
        ) : (
          /* 아바타 그림은 상태(말하기↔듣기)가 바뀌어도 언마운트·변형 없이 고정 — iOS 깜박임 방지 */
          <div
            className="absolute"
            style={box.w > 0 ? { width: box.w, height: box.h, left: box.left, top: box.top } : { inset: 0 }}
          >
            <img
              src={`${import.meta.env.BASE_URL}tutor-ava-human.jpg`}
              alt="AI 영어 선생님 Ava"
              className="h-full w-full select-none object-cover"
              draggable="false"
              onError={() => setImgFailed(true)}
            />

            {/* 눈꺼풀 — 작은 점 두 개가 CSS 애니메이션(opacity·scaleY)으로만 깜박인다.
                filter: blur / rAF transform 은 iOS 레이어 재래스터화를 일으켜 제거했다. */}
            {EYES.map((eye, i) => (
              <span
                key={i}
                className="ava-blink pointer-events-none absolute"
                style={{
                  left: `${eye.x * 100}%`,
                  top: `${eye.y * 100}%`,
                  width: '4.4%',
                  height: '2.2%',
                  borderRadius: '999px',
                  background: 'linear-gradient(to bottom, rgba(38,26,22,0.85) 0%, rgba(60,42,34,0.35) 100%)',
                }}
                aria-hidden="true"
              />
            ))}
          </div>
        )}

        {/* 아래쪽 그라데이션 — 자막 가독성 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
      </div>

      {/* 상태 테두리 빛 — 요소는 항상 하나만 두고, 상태가 바뀔 때만 색·투명도가 CSS transition 으로 바뀐다.
          (rAF 로 매 프레임 box-shadow·transform 을 바꾸던 예전 방식은 iOS Safari 에서 깜박임을 일으켰다) */}
      <div
        className="pointer-events-none absolute inset-0 rounded-3xl"
        style={{
          boxShadow: `inset 0 0 0 2px ${ringColor}, inset 0 0 26px ${withAlpha(ringColor, state === 'ready' ? 0.16 : 0.34)}`,
          opacity: state === 'ready' ? 0.55 : 1,
          transition: 'opacity 220ms linear, box-shadow 220ms linear',
        }}
        data-testid="tutor-avatar-halo"
        aria-hidden="true"
      />
      {/* 듣는 중 테두리 — 예전처럼 조건부 마운트하지 않고 항상 두고 opacity 로만 전환한다(테스트 계약 유지) */}
      <div
        className="pointer-events-none absolute inset-0 rounded-3xl"
        style={{
          boxShadow: `inset 0 0 0 2px ${primaryColor}, inset 0 0 26px ${primaryColor}55`,
          opacity: listening ? 1 : 0,
          transition: 'opacity 260ms linear',
        }}
        data-testid="tutor-avatar-listening-glow"
        aria-hidden="true"
      />

      {!minimal && (
      <>
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors',
            state === 'speaking' && 'bg-emerald-700/80 text-emerald-50',
            state === 'listening' && 'bg-sky-700/80 text-sky-50',
            state === 'thinking' && 'bg-amber-600/85 text-amber-50',
            state === 'ready' && 'bg-black/45 text-white/80'
          )}
          data-testid="tutor-avatar-status"
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              state === 'speaking' && 'bg-emerald-300',
              state === 'listening' && 'bg-sky-300',
              state === 'thinking' && 'bg-amber-300',
              state === 'ready' && 'bg-emerald-300/80'
            )}
          />
          {statusLabel}
        </span>
        <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/70">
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
        {/* 파형↔상태 배지 — 조건부 언마운트 없이 겹쳐 두고 opacity 로만 바꾼다 */}
        <span className="relative inline-flex h-6 min-w-[64px] items-end justify-end">
          <span
            className="absolute right-0 bottom-0 inline-flex h-6 items-end"
            style={{ opacity: speaking ? 1 : 0, transition: 'opacity 180ms linear' }}
            data-testid="tutor-avatar-wave"
            aria-hidden={!speaking}
          >
            <VoiceWaveBars
              speaking={speaking}
              energyRef={energyRef}
              bars={5}
              height={24}
              barWidth={3}
              gap={3}
              className="text-emerald-200"
              testId="tutor-avatar-wave-bars"
            />
          </span>
          <span
            className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/80"
            style={{ opacity: speaking ? 0 : 1, transition: 'opacity 180ms linear' }}
            aria-hidden={speaking}
          >
            {state === 'listening' ? 'Listening' : state === 'thinking' ? 'Thinking' : 'Ready'}
          </span>
        </span>
      </div>
      </>
      )}
    </div>
  );
}

/* React.memo — 통화 중 0.5초 시계·중간 인식결과로 부모가 다시 그려져도 아바타는 그대로 둔다 */
export default memo(TutorAvatarStage);
