import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, Square, Volume2, Mic, Headphones, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { speakTutor, speakKorean, stopTutorSpeech, primeSpeech } from '@/lib/tutorSpeech';
import { cn } from '@/lib/utils';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function atText(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

const ROLE_META = {
  tutor: { label: 'Ava', icon: Headphones, tone: 'bg-white border-border' },
  student: { label: '학생', icon: Mic, tone: 'bg-primary/[0.06] border-primary/15' },
  tip: { label: '교정 팁', icon: Volume2, tone: 'bg-amber-50 border-amber-200' },
};

/**
 * CallReplayModal — 통화 대본·교정 리포트를 자막 하이라이트 + Ava 성우 음성으로 다시 듣는다.
 *
 *  · 관리자 화면(#/admin › 예약 전화 현황)과 학생 화면(#/ai-tutor)에서 함께 쓴다.
 *  · Ava 발화는 tutorSpeech(성우 API → 브라우저 음성 자동 폴백)로 읽고,
 *    학생 발화는 자막만 보여 주며 잠깐 멈춘다(그때 학생이 무슨 말을 했는지 읽는다).
 *  · 통화 중 녹음한 오디오(audioUrl)가 있으면 함께 재생·다운로드할 수 있다.
 */
export default function CallReplayModal({ open, onOpenChange, replay, title = '▶ 통화 리플레이', audioUrl = '' }) {
  const turns = Array.isArray(replay?.turns) ? replay.turns : [];
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(-1);
  const [engine, setEngine] = useState('api');

  const idxRef = useRef(0);
  const runRef = useRef(0);
  const timerRef = useRef(null);
  const listRef = useRef(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stop = useCallback(() => {
    runRef.current += 1;
    clearTimer();
    stopTutorSpeech();
    setPlaying(false);
    setPaused(false);
    setActive(-1);
    idxRef.current = 0;
  }, []);

  useEffect(() => {
    if (!open) stop();
    return () => { if (!open) stop(); };
  }, [open, stop]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector(`[data-turn-index="${active}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active, open]);

  const step = useCallback((run) => {
    const list = turns;
    const i = idxRef.current;
    if (run !== runRef.current) return;
    if (i >= list.length) {
      setPlaying(false);
      setPaused(false);
      idxRef.current = 0;
      setActive(list.length ? list.length - 1 : -1);
      return;
    }
    setActive(i);
    const turn = list[i];
    const advance = () => {
      if (run !== runRef.current) return;
      idxRef.current = i + 1;
      timerRef.current = setTimeout(() => step(run), 220);
    };
    const text = String(turn?.en || turn?.note || '').trim();
    if (turn?.role === 'student') {
      timerRef.current = setTimeout(advance, Math.max(900, Math.min(3200, text.length * 42)));
      return;
    }
    if (!text) {
      timerRef.current = setTimeout(advance, 300);
      return;
    }
    if (turn?.role === 'tip') {
      speakKorean({ text, onEngine: setEngine, onEnd: advance });
      return;
    }
    speakTutor({ text, onEngine: setEngine, onEnd: advance });
  }, [turns]);

  const play = useCallback(() => {
    if (!turns.length) return;
    primeSpeech();
    if (paused) {
      setPaused(false);
      setPlaying(true);
      const run = runRef.current + 1;
      runRef.current = run;
      step(run);
      return;
    }
    runRef.current += 1;
    const run = runRef.current;
    idxRef.current = 0;
    setPlaying(true);
    setPaused(false);
    step(run);
  }, [paused, step, turns.length]);

  const pause = useCallback(() => {
    runRef.current += 1;
    clearTimer();
    stopTutorSpeech();
    setPlaying(false);
    setPaused(true);
  }, []);

  const close = () => {
    stop();
    onOpenChange?.(false);
  };

  const total = turns.length;
  const started = replay?.started_at ? new Date(Number(replay.started_at)) : null;

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange?.(true) : close())}>
      <DialogContent className="max-h-[92vh] w-[96vw] max-w-2xl overflow-hidden p-0" data-testid="call-replay-modal">
        <DialogHeader className="border-b border-border/70 px-4 py-3">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Headphones className="h-4 w-4 text-secondary" /> {title}
          </DialogTitle>
          <DialogDescription className="text-[11.5px] leading-relaxed">
            {replay?.student_name || '학생'}
            {replay?.scenario ? ` · ${replay.scenario}` : ''}
            {replay?.minutes ? ` · ${replay.minutes}분 통화` : ''}
            {started ? ` · ${started.getMonth() + 1}/${started.getDate()} ${pad2(started.getHours())}:${pad2(started.getMinutes())}` : ''}
            {' · '}대화 {total}턴
            {replay?.trimmed ? ' (길어서 일부만 저장)' : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-muted/40 px-4 py-2">
          {!playing ? (
            <button
              type="button"
              onClick={play}
              className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 text-[11.5px] font-bold text-white"
              data-testid="call-replay-play"
            >
              <Play className="h-3.5 w-3.5" /> {paused ? '이어 듣기' : '처음부터 다시 듣기'}
            </button>
          ) : (
            <button
              type="button"
              onClick={pause}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-[11.5px] font-bold text-primary"
              data-testid="call-replay-pause"
            >
              <Pause className="h-3.5 w-3.5" /> 일시정지
            </button>
          )}
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-primary"
            data-testid="call-replay-stop"
          >
            <Square className="h-3.5 w-3.5" /> 정지
          </button>
          <span className="ml-auto text-[10.5px] font-semibold text-muted-foreground" data-testid="call-replay-progress">
            {active < 0 ? `0 / ${total}` : `${active + 1} / ${total}`}
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-primary/60">
            {engine === 'browser' ? '브라우저 음성' : '🎙️ 성우 음성(Ava)'}
          </span>
        </div>

        {audioUrl && (
          <div className="border-b border-border/70 bg-white px-4 py-2">
            <p className="mb-1 text-[10.5px] font-bold text-primary">🎙️ 통화 녹음 (이 기기에만 저장)</p>
            <audio controls src={audioUrl} className="w-full" data-testid="call-replay-audio" />
            <a
              href={audioUrl}
              download={`younggo-call-${replay?.log_id || Date.now()}.webm`}
              className="mt-1 inline-block text-[10.5px] font-semibold text-secondary underline underline-offset-2"
            >
              녹음 파일 내려받기
            </a>
          </div>
        )}

        <div ref={listRef} className="max-h-[52vh] space-y-2 overflow-y-auto bg-muted/30 px-3 py-3" data-testid="call-replay-turns">
          {total === 0 ? (
            <p className="py-8 text-center text-[12px] text-muted-foreground">
              저장된 대화 대본이 없습니다. (통화가 너무 짧았거나 저장에 실패했어요)
            </p>
          ) : turns.map((t, i) => {
            const meta = ROLE_META[t.role] || ROLE_META.tutor;
            const Icon = meta.icon;
            const isActive = i === active;
            return (
              <div
                key={`${i}-${t.at}`}
                data-turn-index={i}
                data-active={isActive ? 'true' : 'false'}
                data-testid="call-replay-turn"
                className={cn(
                  'rounded-xl border px-3 py-2 transition-all',
                  meta.tone,
                  isActive && 'ring-2 ring-secondary shadow-md',
                )}
              >
                <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-muted-foreground">
                  <Icon className="h-3 w-3" /> {meta.label}
                  <span className="font-mono">{atText(t.at)}</span>
                </div>
                {t.en && <p className="mt-0.5 text-[12.5px] leading-relaxed text-primary">{t.en}</p>}
                {t.ko && <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{t.ko}</p>}
                {t.note && <p className="mt-0.5 text-[10.5px] leading-snug text-amber-800">💡 {t.note}</p>}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 px-4 py-2">
          <p className="text-[10px] text-muted-foreground">
            ※ 성우 음성 서버가 없을 때는 브라우저 음성으로 자동 대체됩니다. (0원 · Firestore 작은 문서)
          </p>
          <button
            type="button"
            onClick={close}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-bold text-primary"
            data-testid="call-replay-close"
          >
            <X className="h-3 w-3" /> 닫기
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
