import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic, MicOff, Square, Send, Volume2, VolumeX, RotateCcw, Sparkles,
  Phone, PhoneOff, Loader2, Wand2, AlertCircle, MessageSquare, Gamepad2, ChevronRight,
} from 'lucide-react';
import TutorAvatarStage from '@/components/tutor/TutorAvatarStage';
import {
  TUTOR_SCENARIOS, correctEnglish, buildTutorTurn, buildOpening, getScenario,
} from '@/lib/aiTutor';
import {
  speakTutor, speakKorean, stopTutorSpeech, primeSpeech, recognitionSupported,
  createRecognizer, ttsSupported,
} from '@/lib/tutorSpeech';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const CALL_TIP_KEY = 'younggo_tutor_call_tip_v1';
const SOUND_KEY = 'younggo_tutor_sound_v1';

function readBool(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw === '1';
  } catch (e) {
    return fallback;
  }
}

function writeBool(key, value) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch (e) {
    /* 저장 실패해도 화면은 동작 */
  }
}

export default function AiTutorPage() {
  const { t, isKo } = useI18n();
  const [scenarioId, setScenarioId] = useState('intro');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const [stats, setStats] = useState({ turns: 0, corrections: 0 });
  const [notice, setNotice] = useState('');
  const [soundOn, setSoundOn] = useState(() => readBool(SOUND_KEY, true));
  const [callActive, setCallActive] = useState(false);
  const [callState, setCallState] = useState('idle'); // idle | speaking | listening | thinking | paused
  const [callHeard, setCallHeard] = useState('');
  const [callTip, setCallTip] = useState(() => readBool(CALL_TIP_KEY, true));

  const energyRef = useRef(0);
  const speechRef = useRef(null);
  const recogRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const turnRef = useRef(0);
  const soundRef = useRef(soundOn);
  const callRef = useRef({ active: false, rec: null, timer: null, token: 0, silentTurns: 0 });
  const callStateRef = useRef('idle');
  const callTipRef = useRef(callTip);
  const sendRef = useRef(null);
  const beginListeningRef = useRef(null);
  const endCallRef = useRef(null);
  const scenarioRef = useRef(scenarioId);

  const micSupported = useMemo(() => recognitionSupported(), []);
  const voiceSupported = useMemo(() => ttsSupported(), []);
  const scenario = getScenario(scenarioId);

  useEffect(() => { soundRef.current = soundOn; writeBool(SOUND_KEY, soundOn); }, [soundOn]);
  useEffect(() => { callTipRef.current = callTip; writeBool(CALL_TIP_KEY, callTip); }, [callTip]);
  useEffect(() => { scenarioRef.current = scenarioId; }, [scenarioId]);

  const setCallPhase = useCallback((phase) => {
    callStateRef.current = phase;
    setCallState(phase);
  }, []);

  const scrollBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (bottomRef.current) bottomRef.current.scrollIntoView({ block: 'end', behavior: 'smooth' });
    });
  }, []);

  useEffect(() => { scrollBottom(); }, [messages, busy, scrollBottom]);

  const stopAllAudio = useCallback(() => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    energyRef.current = 0;
    setSpeaking(false);
    setPlayingId(null);
  }, []);

  const speak = useCallback((text, messageId, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    setSpeaking(true);
    setPlayingId(messageId || null);
    speechRef.current = speakTutor({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onStart: () => setSpeaking(true),
      onEnd: () => {
        energyRef.current = 0;
        setSpeaking(false);
        setPlayingId(null);
        if (onDone) onDone();
      },
    });
  }, []);

  const speakTipKo = useCallback((text, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    setSpeaking(true);
    speechRef.current = speakKorean({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onEnd: () => {
        energyRef.current = 0;
        setSpeaking(false);
        if (onDone) onDone();
      },
    });
  }, []);

  /* ── 통화 종료 ── */
  const endCall = useCallback(() => {
    const call = callRef.current;
    call.active = false;
    call.token += 1;
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.rec) {
      const rec = call.rec;
      call.rec = null;
      try { rec.abort(); } catch (e) { /* noop */ }
    }
    stopAllAudio();
    setCallActive(false);
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallHeard('');
  }, [stopAllAudio]);
  endCallRef.current = endCall;

  /* ── 처음부터 (같은 시나리오 다시 시작) ── */
  const resetScenario = useCallback((id) => {
    if (callRef.current.active) endCallRef.current?.();
    stopAllAudio();
    setScenarioId(id);
    scenarioRef.current = id;
    turnRef.current = 0;
    setStats({ turns: 0, corrections: 0 });
    setNotice('');
    setInput('');
    setCallHeard('');
    const opening = buildOpening(id);
    setMessages([
      { id: `t-open-${Date.now()}`, role: 'tutor', english: opening.english, korean: opening.korean, chips: opening.chips },
    ]);
  }, [stopAllAudio]);

  useEffect(() => {
    const opening = buildOpening('intro');
    setMessages([
      { id: `t-open-${Date.now()}`, role: 'tutor', english: opening.english, korean: opening.korean, chips: opening.chips },
    ]);
    return () => {
      stopAllAudio();
      const call = callRef.current;
      call.active = false;
      if (call.timer) clearTimeout(call.timer);
      if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 통화 모드: 선생님이 말한 뒤 자동으로 듣기 ── */
  const beginListening = useCallback(() => {
    const call = callRef.current;
    if (!call.active) return;
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }
    if (!recognitionSupported()) {
      setCallPhase('paused');
      setNotice(t('tutor.call.unsupported'));
      return;
    }
    const token = call.token;
    setNotice('');
    setCallHeard('');
    const rec = createRecognizer({
      continuous: false,
      onResult: (text, isFinal) => {
        if (!callRef.current.active || callRef.current.token !== token) return;
        setCallHeard(text);
        if (isFinal && text) {
          const c = callRef.current;
          c.silentTurns = 0;
          if (c.timer) clearTimeout(c.timer);
          c.timer = null;
          if (c.rec) { try { c.rec.abort(); } catch (e) { /* noop */ } c.rec = null; }
          sendRef.current?.(text, { fromCall: true });
        }
      },
      onEnd: () => {
        const c = callRef.current;
        if (!c.active || c.token !== token) return;
        if (callStateRef.current === 'listening' && !c.timer) {
          // 말이 끝난 뒤 결과가 없으면 한 번 더 듣는다. 두 번 비면 잠시 멈춘다.
          c.silentTurns += 1;
          if (c.silentTurns >= 2) {
            setCallPhase('paused');
          } else {
            c.timer = setTimeout(() => { c.timer = null; beginListeningRef.current?.(); }, 700);
          }
        }
      },
      onError: (message) => {
        setNotice(message);
        const c = callRef.current;
        if (c.active && c.token === token) setCallPhase('paused');
      },
    });
    if (!rec) {
      setCallPhase('paused');
      setNotice(t('tutor.call.unsupported'));
      return;
    }
    call.rec = rec;
    setCallPhase('listening');
    try {
      rec.start();
    } catch (e) {
      setCallPhase('paused');
      setNotice(t('tutor.call.unsupported'));
      return;
    }
    if (call.timer) clearTimeout(call.timer);
    call.timer = setTimeout(() => {
      const c = callRef.current;
      c.timer = null;
      if (!c.active) return;
      if (c.rec) { try { c.rec.abort(); } catch (e) { /* noop */ } c.rec = null; }
      c.silentTurns += 1;
      setCallPhase(c.silentTurns >= 2 ? 'paused' : 'thinking');
      if (c.silentTurns < 2) setTimeout(() => beginListeningRef.current?.(), 500);
    }, 9000);
  }, [setCallPhase, t]);
  beginListeningRef.current = beginListening;

  const startCall = useCallback(() => {
    primeSpeech();
    const opening = buildOpening(scenarioRef.current);
    const call = callRef.current;
    call.active = true;
    call.token += 1;
    call.silentTurns = 0;
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }
    setCallActive(true);
    setNotice(micSupported ? '' : t('tutor.call.unsupported'));
    setCallHeard('');
    setCallPhase('speaking');
    speak(opening.english, null, () => {
      if (!callRef.current.active) return;
      if (callTipRef.current && opening.korean) {
        speakTipKo(opening.korean, () => beginListeningRef.current?.());
      } else {
        beginListeningRef.current?.();
      }
    });
  }, [micSupported, speak, speakTipKo, setCallPhase, t]);

  /* ── 한 턴 보내기 (텍스트 · 음성 공용) ── */
  const send = useCallback(async (raw, opts = {}) => {
    const text = String(raw ?? input).trim();
    if (!text || busy) return;
    const fromCall = !!opts.fromCall;
    if (fromCall) setCallPhase('thinking');
    setInput('');
    setNotice('');
    setBusy(true);
    stopAllAudio();

    const correction = correctEnglish(text);
    const studentMsgId = `s-${Date.now()}`;
    setMessages((prev) => [...prev, {
      id: studentMsgId,
      role: 'student',
      text,
      correction: correction.hasIssues ? correction : null,
    }]);

    // 잠깐 생각하는 틈 — 화면이 즉시 튀지 않게
    await new Promise((resolve) => setTimeout(resolve, correction.hasIssues ? 420 : 260));

    const turn = turnRef.current;
    turnRef.current = turn + 1;
    const reply = buildTutorTurn({
      scenarioId: scenarioRef.current,
      turnIndex: turn,
      studentText: text,
      correction,
    });

    const tutorMsgId = `t-${Date.now()}`;
    setMessages((prev) => [...prev, {
      id: tutorMsgId,
      role: 'tutor',
      english: reply.english,
      korean: reply.korean,
      chips: reply.chips,
      praise: reply.praise,
      coachTip: reply.coachTip,
    }]);
    setStats((s) => ({
      turns: s.turns + 1,
      corrections: s.corrections + (correction.hasIssues ? 1 : 0),
    }));
    setBusy(false);

    const finishTurn = () => {
      if (fromCall && callRef.current.active) beginListeningRef.current?.();
    };

    if (fromCall) {
      setCallPhase('speaking');
      speak(reply.english, tutorMsgId, () => {
        if (!callRef.current.active) return;
        if (callTipRef.current && correction.hasIssues) {
          const first = correction.issues[0];
          const tip = first ? `${first.from} 대신 ${first.to}. ${first.why}` : correctionTipFallback(correction);
          speakTipKo(tip, finishTurn);
        } else {
          finishTurn();
        }
      });
    } else if (soundRef.current) {
      speak(reply.english, tutorMsgId);
    }
  }, [busy, input, speak, speakTipKo, stopAllAudio, setCallPhase]);
  sendRef.current = send;

  function correctionTipFallback(correction) {
    const tip = correction?.tips?.[0];
    return tip || '';
  }

  const toggleListening = useCallback(() => {
    if (listening) {
      if (recogRef.current) { try { recogRef.current.abort(); } catch (e) { /* noop */ } recogRef.current = null; }
      setListening(false);
      return;
    }
    primeSpeech();
    const rec = createRecognizer({
      continuous: false,
      onResult: (text, isFinal) => {
        setInput(text);
        if (isFinal && text) {
          if (recogRef.current) { try { recogRef.current.abort(); } catch (e) { /* noop */ } recogRef.current = null; }
          setListening(false);
          sendRef.current?.(text);
        }
      },
      onEnd: () => setListening(false),
      onError: (message) => { setNotice(message); setListening(false); },
    });
    if (!rec) { setNotice(t('tutor.micUnsupported')); return; }
    recogRef.current = rec;
    setNotice('');
    setListening(true);
    try { rec.start(); } catch (e) { setListening(false); setNotice(t('tutor.micUnsupported')); }
  }, [listening, t]);

  const avatarLabels = {
    speaking: t('tutor.status.speaking'),
    listening: t('tutor.status.listening'),
    thinking: t('tutor.status.thinking'),
    ready: t('tutor.status.ready'),
    nativeBadge: t('tutor.avatar.native'),
  };

  const avatarListening = listening || (callActive && callState === 'listening');
  const callStatusText = {
    speaking: t('tutor.call.speaking'),
    listening: t('tutor.call.listening'),
    thinking: t('tutor.call.thinking'),
    paused: t('tutor.call.paused'),
    idle: '',
  }[callState] || '';

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6 sm:py-10" data-testid="ai-tutor-page">
      {/* 머리말 */}
      <div className="mb-5 sm:mb-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-[11px] font-bold text-secondary">
            <Sparkles className="h-3.5 w-3.5" /> {t('tutor.badge')}
          </span>
          <span className="rounded-full bg-primary/5 px-2.5 py-1 text-[11px] font-bold text-primary/70">
            {t('tutor.freeTag')}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-primary sm:text-3xl">{t('tutor.title')}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t('tutor.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* 왼쪽: 아바타 · 통화 · 시나리오 */}
        <div className="space-y-3">
          <TutorAvatarStage
            speaking={speaking}
            listening={avatarListening}
            thinking={busy || callState === 'thinking'}
            energyRef={energyRef}
            primaryColor="#00c78a"
            labels={avatarLabels}
            subtitle={t('tutor.avatar.sub')}
            topRight={(
              <button
                type="button"
                onClick={() => setSoundOn((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-white/80 backdrop-blur-md transition-colors hover:bg-black/50"
                aria-label={soundOn ? t('tutor.soundOff') : t('tutor.soundOn')}
                data-testid="tutor-sound-toggle"
              >
                {soundOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                {soundOn ? 'ON' : 'OFF'}
              </button>
            )}
            className="aspect-[5/4] max-h-[320px] w-full shadow-sm sm:aspect-[4/3]"
          />

          {/* 실시간 음성 대화 */}
          <div
            className={cn(
              'rounded-2xl border p-3 transition-colors',
              callActive ? 'border-rose-200 bg-rose-50/70' : 'border-secondary/25 bg-secondary/[0.06]'
            )}
            data-testid="tutor-call-panel"
          >
            {!callActive ? (
              <>
                <button
                  type="button"
                  onClick={startCall}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-secondary to-emerald-500 px-3 py-3 text-[13px] font-bold text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
                  data-testid="tutor-call-start"
                >
                  <Phone className="h-4 w-4" />
                  {t('tutor.call.start')}
                </button>
                <p className="mt-1.5 flex items-start gap-1 text-[10.5px] leading-relaxed text-primary/60">
                  <Phone className="mt-0.5 h-3 w-3 shrink-0" /> {t('tutor.call.hint')}
                </p>
                {!micSupported && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                    <MicOff className="h-3 w-3" /> {t('tutor.call.unsupported')}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-bold text-rose-700"
                    data-testid="tutor-call-state"
                  >
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', callState === 'listening' ? 'animate-pulse bg-rose-500' : 'bg-rose-400')} />
                    <span className="truncate">{callStatusText || t('tutor.call.connecting')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={endCall}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-700"
                    data-testid="tutor-call-end"
                  >
                    <PhoneOff className="h-3 w-3" /> {t('tutor.call.end')}
                  </button>
                </div>

                {callState === 'paused' && (
                  <button
                    type="button"
                    onClick={() => { callRef.current.silentTurns = 0; setNotice(''); beginListeningRef.current?.(); }}
                    className="w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-700"
                    data-testid="tutor-call-resume"
                  >
                    {t('tutor.call.resume')}
                  </button>
                )}

                {callHeard && (
                  <p className="rounded-lg bg-white/80 px-2 py-1.5 text-[11px] leading-snug text-slate-600" data-testid="tutor-call-heard">
                    <span className="font-semibold text-secondary">{t('tutor.call.heard')}</span> “{callHeard}”
                  </p>
                )}

                <label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={callTip}
                    onChange={(e) => setCallTip(e.target.checked)}
                    className="h-3 w-3 accent-rose-600"
                    data-testid="tutor-call-tip-toggle"
                  />
                  {t('tutor.call.tip')}
                </label>
              </div>
            )}
          </div>

          {/* 시나리오 */}
          <div className="rounded-2xl border border-border bg-white p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" /> {t('tutor.scenario.title')}
            </p>
            <div className="grid grid-cols-2 gap-1.5" data-testid="tutor-scenarios">
              {TUTOR_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => resetScenario(s.id)}
                  data-testid={`tutor-scenario-${s.id}`}
                  className={cn(
                    'rounded-xl border px-2 py-2 text-left transition-colors',
                    s.id === scenarioId
                      ? 'border-secondary bg-secondary/10'
                      : 'border-border hover:border-secondary/40 hover:bg-secondary/[0.04]'
                  )}
                >
                  <span className="block text-[11px] font-bold text-primary">
                    {s.emoji} {t(`tutor.sc.${s.id}.title`)}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">{t(`tutor.sc.${s.id}.goal`)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 엔진 상태 */}
          <div className="rounded-2xl border border-border bg-muted/40 p-3" data-testid="tutor-engine-status">
            <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-primary/80">
              <Wand2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
              {t('tutor.engineLocal')}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{t('tutor.engineDetail')}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
              <span className={cn('rounded-full px-2 py-0.5', voiceSupported ? 'bg-white text-primary/70' : 'bg-amber-50 text-amber-700')}>
                {voiceSupported ? t('tutor.ttsOn') : t('tutor.ttsUnsupported')}
              </span>
              <span className={cn('rounded-full px-2 py-0.5', micSupported ? 'bg-white text-primary/70' : 'bg-amber-50 text-amber-700')}>
                {micSupported ? t('tutor.micOn') : t('tutor.micUnsupported')}
              </span>
            </div>
          </div>

          <Link
            to="/escape"
            className="flex items-center justify-between gap-2 rounded-2xl border border-primary/10 bg-primary px-3 py-2.5 text-white transition hover:bg-primary/90"
          >
            <span className="flex items-center gap-2 text-[12px] font-bold">
              <Gamepad2 className="h-4 w-4 text-secondary" /> {t('tutor.escapeLink')}
            </span>
            <ChevronRight className="h-4 w-4 text-white/60" />
          </Link>
        </div>

        {/* 오른쪽: 대화 */}
        <div className="flex min-h-0 flex-col rounded-2xl border border-border bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-primary">
                {scenario.emoji} {t(`tutor.sc.${scenario.id}.title`)}
              </p>
              <p className="text-[11px] text-muted-foreground">{t(`tutor.sc.${scenario.id}.goal`)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-primary/70" data-testid="tutor-stats">
                {t('tutor.turns', { n: stats.turns, m: stats.corrections })}
              </span>
              <button
                type="button"
                onClick={() => resetScenario(scenarioId)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted"
              >
                <RotateCcw className="h-3 w-3" /> {t('tutor.reset')}
              </button>
            </div>
          </div>

          <div
            className="h-[360px] space-y-3 overflow-y-auto bg-muted/30 px-3 py-4 sm:px-4 lg:h-[470px]"
            data-testid="tutor-thread"
          >
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                playing={playingId === m.id}
                onSpeak={speak}
                onChip={(chip) => send(chip)}
                isKo={isKo}
                t={t}
              />
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-border bg-white px-3.5 py-2.5 text-xs text-muted-foreground shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('tutor.thinking')}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 border-t border-border/70 px-3 pb-3 pt-2.5 sm:px-4">
            {notice && (
              <p className="mb-2 flex items-start gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800" data-testid="tutor-notice">
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" /> {notice}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                disabled={callActive}
                title={callActive ? t('tutor.call.inCall') : micSupported ? t('tutor.speak') : t('tutor.micUnsupported')}
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition',
                  listening ? 'border-rose-300 bg-rose-600 text-white' : 'border-border bg-white text-primary hover:border-secondary/50',
                  callActive && 'cursor-not-allowed opacity-40'
                )}
                aria-label={t('tutor.speak')}
                data-testid="tutor-mic"
              >
                {listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={listening ? t('tutor.input.listeningPh') : t('tutor.input.ph')}
                className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-white px-3 text-sm text-primary outline-none transition focus:border-secondary/60"
                data-testid="tutor-input"
                aria-label={t('tutor.input.ph')}
              />
              <button
                type="button"
                onClick={() => send()}
                disabled={!input.trim() || busy}
                className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-primary px-3 text-[12px] font-bold text-white transition hover:bg-primary/90 disabled:opacity-40"
                data-testid="tutor-send"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{t('tutor.send')}</span>
              </button>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
              <Wand2 className="h-3 w-3" /> {t('tutor.hint')}
              {listening && <span className="ml-1 font-semibold text-rose-500">● REC</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── 메시지 / 교정 카드 ─────────────────────────── */

function ChatMessage({ message, playing, onSpeak, onChip, isKo, t }) {
  if (message.role === 'student') {
    return (
      <div className="flex justify-end" data-testid="tutor-msg-student">
        <div className="max-w-[92%] space-y-1.5">
          <div className="rounded-2xl rounded-tr-md bg-primary px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
            {message.text}
          </div>
          {message.correction && <CorrectionCard correction={message.correction} t={t} />}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start" data-testid="tutor-msg-tutor">
      <div className="max-w-[94%] space-y-2">
        <div className="rounded-2xl rounded-tl-md border border-border bg-white px-3.5 py-2.5 shadow-sm">
          {message.praise && (
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-secondary">{message.praise}</p>
          )}
          <p className="text-[13.5px] leading-relaxed text-primary">{message.english}</p>
          {isKo && message.korean && (
            <p className="mt-1 border-t border-dashed border-border pt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              {message.korean}
            </p>
          )}
          {message.coachTip && (
            <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-[10.5px] leading-snug text-amber-800">
              💡 {message.coachTip}
            </p>
          )}
          <button
            type="button"
            onClick={() => onSpeak(message.english, message.id)}
            className={cn(
              'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition',
              playing ? 'bg-secondary/15 text-secondary' : 'bg-muted text-primary/60 hover:bg-secondary/10 hover:text-secondary'
            )}
            data-testid="tutor-speak"
          >
            <Volume2 className="h-3 w-3" /> {t('tutor.listenAgain')}
          </button>
        </div>
        {message.chips?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.chips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onChip(chip)}
                className="rounded-full border border-secondary/30 bg-white px-2.5 py-1 text-[11px] font-medium text-primary/80 transition hover:border-secondary hover:bg-secondary/5"
                data-testid="tutor-chip"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CorrectionCard({ correction, t }) {
  const { issues = [], tips = [], corrected } = correction;
  return (
    <div className="rounded-2xl border border-secondary/30 bg-secondary/[0.06] px-3 py-2" data-testid="tutor-correction">
      <p className="text-[10px] font-bold text-secondary">✓ {t('tutor.correction.title')}</p>
      <p className="mt-0.5 text-[12.5px] font-semibold leading-relaxed text-primary">{corrected}</p>
      {issues.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {issues.slice(0, 4).map((it, i) => (
            <li key={`${it.from}-${i}`} className="text-[10.5px] leading-snug text-primary/65">
              <span className="font-semibold text-rose-500 line-through">{it.from}</span>
              {' → '}
              <span className="font-semibold text-secondary">{it.to}</span>
              <span className="text-muted-foreground"> · {it.why}</span>
            </li>
          ))}
        </ul>
      )}
      {tips.length > 0 && (
        <p className="mt-1 text-[10.5px] leading-snug text-amber-700">💡 {tips[0]}</p>
      )}
    </div>
  );
}
