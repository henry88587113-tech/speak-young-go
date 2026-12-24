import React, { useEffect, useState } from 'react';
import { Mic, MicOff, PhoneOff, Volume2, VolumeX, ChevronDown, Sparkles, Cpu, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import VoiceWaveBars from '@/components/tutor/VoiceWaveBars';
import InAppBrowserBanner from '@/components/system/InAppBrowserBanner';

/**
 * VideoCallStage — AI 선생님과의 대화를 '화상통화' 화면으로 보여 주는 전체 화면 무대.
 *
 *  · 위:  🔴 LIVE · 통화 시간 · 지금 어느 엔진이 답하는지(티키타카) · 상태
 *  · 가운데: 선생님 아바타가 화면 가득, 아래쪽에 자막(선생님이 말하는 문장 / 내가 한 말)
 *  · 오른쪽 아래: 내 화면(셀프뷰) — 마이크 상태와 음량 막대
 *  · 아래: 내 마이크 · 티키타카 상태 · 소리 · 통화 종료
 *  · 말하는 중에도 바로 넘길 수 있게 [말 끝 · 보내기] 를 둔다(침묵을 기다리지 않고 전송).
 *
 *  아바타의 입 모양·눈 깜박임은 각 사이트의 아바타 컴포넌트가 담당한다.
 *  이 컴포넌트는 '화상통화처럼 보이는 틀'만 그린다. (비용 0원 — 브라우저 안에서만 동작)
 */
function mmss(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function VideoCallStage({
  open = false,
  onEnd,
  onMinimize,
  avatar = null,
  name = 'Ava',
  subtitle = '',
  speaking = false,
  listening = false,
  thinking = false,
  seconds = 0,
  limitSeconds = 0,
  engine = 'local',
  engineLabel = '✨ 실시간 회화',
  localEngineLabel = '내장 엔진',
  caption = '',
  captionKo = '',
  heard = '',
  micOn = true,
  micLabel = '내 마이크',
  soundOn = true,
  onToggleSound,
  onSendHeard = null,
  onSendHeardText = null,
  onHoldStart = null,
  onHoldEnd = null,
  holdLabel = '🎙️ 꾹 누르고 말하기',
  holdDisabled = false,
  recLang = 'en-US',
  onToggleRecLang = null,
  turns = 0,
  primaryColor = '#00c78a',
  energyRef = null,
  labels = {},
}) {
  /* 화상통화 모달이 열려 있는 동안에는 전역 우하단 플로팅 버튼(💬 AI 도우미·버그 신고·설치)을 숨긴다 —
     통화 하단 [말 끝 · 보내기]/[통화 종료] 버튼과 겹치지 않도록 body 에 표시를 남긴다. */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (!open) return undefined;
    document.body.classList.add('vc-modal-open');
    // 통화 중에는 뒤 페이지를 스크롤하지 못하게 잠근다 — iOS Safari 주소창이 접히고 펴지며
    // 무대 높이가 바뀌면 사진이 다시 그려져 깜박이는 원인이 된다.
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.classList.remove('vc-modal-open');
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [open]);

  /* 내 말(heard) 편집 — 인식이 어긋나면 통화 중에도 화면에서 바로 고쳐 보낼 수 있게 */
  const [edited, setEdited] = useState(false);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    if (!listening) { setEdited(false); setDraft(''); }
  }, [listening]);
  useEffect(() => {
    if (!edited) setDraft(heard || '');
  }, [heard, edited]);

  /* 키보드 Space 를 누르고 있는 동안도 [꾹 누르고 말하기] (입력칸·버튼에 포커스가 있을 때는 제외) */
  useEffect(() => {
    if (!open || !onHoldStart) return undefined;
    const typing = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable || el.tagName === 'BUTTON');
    const down = (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (typing(e.target)) return;
      if (holdDisabled) return;
      e.preventDefault();
      if (e.repeat) return;
      onHoldStart();
    };
    const up = (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      onHoldEnd?.();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [open, onHoldStart, onHoldEnd, holdDisabled]);

  if (!open) return null;

  const heardValue = edited ? draft : (heard || '');
  const sendNow = () => {
    const value = String(heardValue || '').trim();
    if (!value) return;
    if (edited && typeof onSendHeardText === 'function') onSendHeardText(value);
    else if (typeof onSendHeardText === 'function' && !listening) onSendHeardText(value);
    else onSendHeard?.();
    setEdited(false);
  };

  const limited = Number(limitSeconds) > 0;
  const shown = limited ? Math.max(0, limitSeconds - seconds) : seconds;
  const urgent = limited && shown <= 30;
  const statusText = thinking
    ? (labels.thinking || '생각하는 중…')
    : speaking
      ? (labels.speaking || '선생님이 말하고 있어요')
      : listening
        ? (labels.listening || '듣고 있어요 — 편하게 말해 보세요')
        : (labels.ready || '연결됨');

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#05070d] text-white"
      data-testid="video-call-stage"
      data-call-state={thinking ? 'thinking' : speaking ? 'speaking' : listening ? 'listening' : 'ready'}
      role="dialog"
      aria-label={labels.title || 'AI 선생님과 화상통화'}
    >
      {/* 배경 빛 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(70% 50% at 50% 0%, ${primaryColor}22 0%, transparent 70%)` }}
      />

      {/* 인앱 브라우저(카카오톡 등) — 통화 화면 맨 위에 「🌐 크롬/사파리로 열기」 안내 (테스터 제보 #1) */}
      <div className="relative z-10 px-3 pt-3 sm:px-5 sm:pt-4">
        <InAppBrowserBanner variant="stage" />
      </div>

      {/* ── 위: LIVE · 시간 · 엔진 · 상태 ── */}
      <div className="relative z-10 flex items-center gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        <span
          className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-1 text-[11px] font-black tracking-wider shadow-sm"
          data-testid="video-call-live"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          LIVE
        </span>
        <span
          className={cn(
            'rounded-md bg-black/45 px-2 py-1 text-[12px] font-black tabular-nums ring-1 ring-inset ring-white/15',
            urgent && 'bg-rose-600 text-white ring-rose-300'
          )}
          data-testid="video-call-clock"
        >
          {limited ? '⏱ ' : ''}{mmss(shown)}
        </span>
        <span
          className={cn(
            'inline-flex max-w-[46%] items-center gap-1 truncate rounded-md px-2 py-1 text-[10.5px] font-bold ring-1 ring-inset',
            engine === 'gemini'
              ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/30'
              : 'bg-white/10 text-white/70 ring-white/15'
          )}
          data-testid="video-call-engine"
        >
          {engine === 'gemini' ? <Sparkles className="h-3 w-3" /> : <Cpu className="h-3 w-3" />}
          <span className="truncate">{engine === 'gemini' ? engineLabel : localEngineLabel}</span>
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              className="rounded-full bg-white/10 p-2 text-white/80 transition hover:bg-white/20"
              aria-label={labels.minimize || '화면 접기 (통화는 계속)'}
              data-testid="video-call-minimize"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── 가운데: 선생님 아바타 + 자막 + 내 화면 ── */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 pb-1 pt-2 sm:px-4">
        <div className="relative h-full w-full max-w-[560px] overflow-hidden rounded-3xl bg-slate-900 ring-1 ring-inset ring-white/10">
          {avatar}

          {/* 상태 띠 — 백드롭 블러를 빼고(아이폰 사파리 깜박임 방지) 불투명 배경색으로만 표시.
              파형↔점 전환도 언마운트 없이 opacity 로만 크로스페이드한다. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-colors duration-200',
                speaking && 'bg-emerald-600/90 text-white',
                listening && 'bg-sky-600/90 text-white',
                thinking && 'bg-amber-400/95 text-amber-950',
                !speaking && !listening && !thinking && 'bg-black/60 text-white/85'
              )}
              data-testid="video-call-status"
            >
              <span className="relative inline-flex h-3 w-[22px] items-center justify-center">
                <span
                  className="absolute inset-0 inline-flex items-center justify-center"
                  style={{ opacity: speaking ? 1 : 0, transition: 'opacity 180ms ease' }}
                  aria-hidden={!speaking}
                >
                  <VoiceWaveBars
                    speaking={speaking}
                    energyRef={energyRef}
                    height={12}
                    barWidth={2.5}
                    gap={2}
                    className="text-current"
                    testId="video-call-wave"
                  />
                </span>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-current"
                  style={{ opacity: speaking ? 0 : 1, transition: 'opacity 180ms ease' }}
                  aria-hidden={speaking}
                />
              </span>
              {statusText}
            </span>
          </div>

          {/* 자막 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3 pb-3 pt-10 sm:px-4">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1 space-y-1" data-testid="video-call-caption" aria-live="polite">
                {speaking && caption ? (
                  <>
                    {/* filter: drop-shadow 는 iOS Safari 레이어 깜박임을 만들 수 있어 text-shadow 로 대신한다 */}
                    <p
                      className="text-[15px] font-bold leading-snug text-white sm:text-[17px]"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
                    >
                      {caption}
                    </p>
                    {captionKo ? (
                      <p className="text-[12px] leading-snug text-white/75 sm:text-[13px]">{captionKo}</p>
                    ) : null}
                  </>
                ) : !thinking ? (
                  <div className="pointer-events-auto" data-testid="video-call-heard-row">
                    <p className="mb-1 text-[11px] font-bold text-sky-100/90">
                      {listening
                        ? `${labels.heard || '내 말'} — 인식이 틀리면 여기서 고쳐 보내세요`
                        : '직접 입력해서 보내도 돼요 (또는 꾹 누르고 말하기)'}
                    </p>
                    <input
                      type="text"
                      inputMode="text"
                      enterKeyHint="send"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="sentences"
                      spellCheck={false}
                      value={heardValue}
                      onChange={(e) => { setEdited(true); setDraft(e.target.value); }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent?.isComposing) { e.preventDefault(); sendNow(); }
                      }}
                      placeholder={listening
                        ? (labels.speakHint || '편하게 말해 보세요 — 여기에 내 말이 보여요')
                        : '여기에 입력하고 Enter — 또는 꾹 누르고 말하기'}
                      aria-label={labels.heard || '내 말'}
                      data-testid="video-call-heard-input"
                      className="h-9 w-full min-w-0 rounded-xl border border-sky-300/50 bg-black/65 px-2.5 text-[14px] font-semibold text-sky-50 outline-none placeholder:text-[12px] placeholder:font-medium placeholder:text-white/45 focus:border-sky-300"
                    />
                  </div>
                ) : (
                  <p className="text-[13px] font-medium leading-snug text-white/70">
                    {thinking
                      ? (labels.thinking || '생각하는 중…')
                      : listening
                        ? (labels.speakHint || '편하게 말해 보세요. 다 들으면 선생님이 바로 답해요.')
                        : (labels.ready || '연결됨')}
                  </p>
                )}
              </div>

              {/* 내 화면(셀프뷰) */}
              <div
                className="relative w-[74px] shrink-0 overflow-hidden rounded-xl border border-white/25 bg-slate-800/90 shadow-lg sm:w-[92px]"
                style={{ aspectRatio: '3 / 4' }}
                data-testid="video-call-self"
              >
                <div className="flex h-full w-full flex-col items-center justify-center gap-1">
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full',
                      micOn ? 'bg-white/15 text-white' : 'bg-rose-600/90 text-white'
                    )}
                  >
                    {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  </span>
                  <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={cn(
                          'w-[2px] rounded-full transition-colors duration-200',
                          listening && micOn ? 'bg-sky-300' : 'bg-white/25'
                        )}
                        style={{ animationDelay: `${i * 0.13}s`, height: `${4 + (i % 3) * 3}px` }}
                      />
                    ))}
                  </span>
                </div>
                <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-bold text-white/80">
                  {labels.me || '나'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 아래: 컨트롤 ── */}
      <div className="relative z-10 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-5 sm:pb-4">
        <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5 text-[10.5px]">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold',
              micOn ? 'bg-white/12 text-white/85' : 'bg-rose-600/25 text-rose-200'
            )}
            data-testid="video-call-mic"
          >
            {micOn ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
            {micLabel}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold',
              engine === 'gemini' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/12 text-white/80'
            )}
            data-testid="video-call-tikitaka"
          >
            <Sparkles className="h-3 w-3" />
            {(labels.tikitaka || '티키타카 진행 중')}{turns > 0 ? ` · ${turns}턴` : ''}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-1 font-bold text-white/80">
            {name}
          </span>
          {onToggleRecLang ? (
            <button
              type="button"
              onClick={onToggleRecLang}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-1 font-bold text-white/80 transition active:scale-95"
              aria-label="음성 인식 언어 바꾸기"
              title="음성 인식 언어 바꾸기 (영어 ↔ 한국어)"
              data-testid="video-call-rec-lang"
            >
              🎙 {recLang === 'ko-KR' ? '한국어 인식' : 'English 인식'}
            </button>
          ) : null}
        </div>

        {onHoldStart ? (
          <div className="mb-2">
            <button
              type="button"
              disabled={holdDisabled}
              onPointerDown={(e) => {
                e.preventDefault();
                if (holdDisabled) return;
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
                onHoldStart();
              }}
              onPointerUp={(e) => { e.preventDefault(); if (!holdDisabled) onHoldEnd?.(); }}
              onPointerCancel={() => onHoldEnd?.()}
              onLostPointerCapture={() => onHoldEnd?.()}
              onContextMenu={(e) => e.preventDefault()}
              aria-pressed={listening}
              className={cn(
                'flex h-14 w-full touch-none select-none items-center justify-center gap-2 rounded-2xl text-[14px] font-black text-white shadow-lg transition active:scale-[0.99]',
                listening ? 'bg-sky-700 ring-2 ring-sky-300' : 'bg-sky-600 active:bg-sky-700',
                holdDisabled && 'cursor-not-allowed opacity-45'
              )}
              data-testid="video-call-hold"
            >
              <Mic className="h-5 w-5" />
              {listening ? '듣는 중… 손을 떼면 바로 보내요' : holdLabel}
              {!listening ? <span className="text-[11px] font-bold text-sky-100">· 손 떼면 바로 보내기</span> : null}
            </button>
            <p className="mt-1 text-center text-[10px] leading-snug text-white/50">
              {holdDisabled
                ? '선생님이 말을 마치면 버튼을 누르고 말할 수 있어요.'
                : '꾹 누르고 있는 동안 말한 내용이 모여요. 다 말하면 손을 떼세요 — 바로 보내요.'}
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
          {onSendHeard && !speaking && !thinking ? (
            <button
              type="button"
              onClick={sendNow}
              disabled={!String(heardValue || '').trim()}
              className="flex h-10 items-center gap-1.5 rounded-full bg-emerald-500 px-3 text-[12.5px] font-black text-white shadow-lg transition hover:bg-emerald-600 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/60 sm:h-11 sm:px-4 sm:text-[13px]"
              aria-label={labels.sendHeard || '말 끝 · 보내기'}
              data-testid="video-call-send-heard"
            >
              <Check className="h-4 w-4 shrink-0" />
              {labels.sendHeard || '말 끝 · 보내기'}
            </button>
          ) : null}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/20 sm:h-11 sm:w-11"
              aria-label={soundOn ? (labels.soundOff || '소리 끄기') : (labels.soundOn || '소리 켜기')}
              data-testid="video-call-sound"
            >
              {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
          )}
          <button
            type="button"
            onClick={onEnd}
            className="flex h-12 items-center gap-2 rounded-full bg-rose-600 px-4 text-[13.5px] font-black text-white shadow-lg transition hover:bg-rose-700 active:scale-95 sm:h-14 sm:px-6 sm:text-[14px]"
            data-testid="video-call-end"
          >
            <PhoneOff className="h-5 w-5 shrink-0" />
            {labels.end || '통화 종료'}
          </button>
        </div>
        {subtitle ? (
          <p className="mt-2 text-center text-[10.5px] leading-relaxed text-white/45">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
