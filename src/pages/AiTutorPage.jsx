import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Square, Send, Volume2, VolumeX, RotateCcw, Sparkles,
  Phone, PhoneOff, Loader2, Wand2, AlertCircle, MessageSquare, Gamepad2, ChevronRight,
  KeyRound, PlugZap, Eye, EyeOff, ShieldCheck, Zap, Trash2, ExternalLink, Lock, Mail,
  Timer, History, Lightbulb, Brain,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import TutorAvatarStage from '@/components/tutor/TutorAvatarStage';
import VideoCallStage from '@/components/tutor/VideoCallStage';
import ScheduledCallCard from '@/components/tutor/ScheduledCallCard';
import CallReplayModal from '@/components/tutor/CallReplayModal';
import {
  TUTOR_SCENARIOS, correctEnglish, buildTutorTurn, buildOpening, getScenario,
} from '@/lib/aiTutor';
import { SCENARIO_IDS, buildPhoneGreeting, loadSchedule, saveSchedule } from '@/lib/scheduledCall';
import { isLikelyEcho, rememberAiSpeech } from '@/lib/echoGuard';
import { logCallEvent, getDeviceId } from '@/lib/callTelemetry';
import {
  DEFAULT_CALL_MINUTES, assignmentToSchedule, bumpAiUsage, bumpCallStat,
  isAdminIdentity, myIdentity, myStatKey, registerDevice, saveCallReplay, subscribeMyAssignment,
} from '@/lib/callAssignment';
import {
  speakTutor, speakKorean, stopTutorSpeech, primeSpeech, recognitionSupported,
  createRecognizer, ttsSupported, isIOS,
} from '@/lib/tutorSpeech';
import { createUtteranceCollector, DEFAULT_SETTLE_MS as HEARD_SETTLE_MS } from '@/lib/tutorUtterance';
import {
  loadGeminiSettings, saveGeminiSettings, clearGeminiSettings, requestGeminiTutor,
  testGeminiKey, maskApiKey, GEMINI_MODEL, GEMINI_STUDIO_URL, GEMINI_FREE_QUOTA,
} from '@/lib/geminiTutor';
import { askFastTutor } from '@/lib/fastTutor';
import { easyReasonOf, cleanEasyTip } from '@/lib/easyCorrection';
import {
  loadTutorMemory, saveTutorMemory, clearTutorMemory, emptyTutorMemory, recordTutorTurn,
} from '@/lib/tutorMemory';
import { buildHints } from '@/lib/tutorHints';
import {
  GUEST_TRIAL_LIMIT, getTrialUsed, addTrialTurn, onTrialChange,
} from '@/lib/tutorTrial';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/* v2 — 예전 기기에 남아 있던 '한국어 교정 음성 켜기'(v1='1')를 무시하고 모든 기기에서 영어만으로 시작한다. */
const CALL_TIP_KEY = 'younggo_tutor_call_tip_v2';
const CALL_TIP_LEGACY_KEYS = ['younggo_tutor_call_tip_v1', 'younggo_call_tip_v1'];
const SOUND_KEY = 'younggo_tutor_sound_v1';
/* 유료 이용 문의 창구 — 유료 이용권(구독) 안내를 요청받는 주소 */
const SUPPORT_EMAIL = 'henry7113@gmail.com';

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

function mmss(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function AiTutorPage() {
  const { t, isKo } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [scenarioId, setScenarioId] = useState('intro');
  /* 지난 대화 기억 — 이 기기 localStorage 에 최근 5줄(이름·좋아하는 것·계획·자주 틀린 표현) */
  const [memory, setMemory] = useState(() => loadTutorMemory());
  const [hintOpen, setHintOpen] = useState(false);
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
  const [callTip, setCallTip] = useState(() => readBool(CALL_TIP_KEY, false));
  const [gemini, setGemini] = useState({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'loading' });
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyReveal, setKeyReveal] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyResult, setKeyResult] = useState(null);
  const [trialUsed, setTrialUsed] = useState(() => getTrialUsed());
  const [engineNotice, setEngineNotice] = useState('');
  const [lastEngine, setLastEngine] = useState('local');
  const [voiceEngine, setVoiceEngine] = useState('api'); // api = 성우 음성, browser = 폴백
  const [paywallOpen, setPaywallOpen] = useState(false);
  /* 배정(관리자 지정) · 통화 제한 시간 · 리플레이 */
  const [assignment, setAssignment] = useState(null);
  const [assignLoading, setAssignLoading] = useState(true);
  const [remainingSec, setRemainingSec] = useState(null);
  const [callLimitMin, setCallLimitMin] = useState(DEFAULT_CALL_MINUTES);
  const [lastReplay, setLastReplay] = useState(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const [callAudioUrl, setCallAudioUrl] = useState('');
  const [callRecOn, setCallRecOn] = useState(false);
  const [timeUpNotice, setTimeUpNotice] = useState('');
  /* 화상통화 스테이지 — 통화 중에는 아바타를 크게 보여 준다 */
  const [callStageOpen, setCallStageOpen] = useState(false);
  const [callElapsed, setCallElapsed] = useState(0);
  const [speakLine, setSpeakLine] = useState({ en: '', ko: '' });
  /* 음성 인식 언어 — 기본 영어, 필요하면 통화 중에 한국어로 바꿔 말할 수 있다 */
  const [recLang, setRecLang] = useState('en-US');

  const energyRef = useRef(0);
  const speechRef = useRef(null);
  const recogRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const turnRef = useRef(0);
  /* 자문자답(에코 루프) 차단용 — AI 발화 중에는 어떤 인식 결과도 처리하지 않는다 */
  const isAiSpeakingRef = useRef(false);
  /** 발화가 '끝난 순간'부터 잠시(ms) — 폰 스피커 잔향이 마이크로 들어오는 구간을 한 번 더 막는다 */
  const aiSpeechEndAtRef = useRef(0);
  /** 발화 종료 직후 '짧은 잔향 구간'에만 문장 에코 가드를 건다(학생이 AI 단어를 따라 말해도 버리지 않게) */
  const echoGuardUntilRef = useRef(0);
  const recLangRef = useRef('en-US');
  /** [누르고 말하기] 를 누르고 있는 중인지 */
  const holdToTalkRef = useRef(false);
  const busyRef = useRef(false);
  const aiSpeechRef = useRef([]); // 직전 1~2턴 AI 발화(문장 유사도 비교용)
  const startHoldToTalkRef = useRef(null);
  const soundRef = useRef(soundOn);
  const callRef = useRef({
    active: false, rec: null, timer: null, pauseTimer: null, token: 0, silentTurns: 0, echoDrop: false,
    source: null, startedAt: 0, scenario: 'intro', limitMin: DEFAULT_CALL_MINUTES, countdown: null,
    timeUpDone: false, recorder: null, studentKey: '',
  });
  const transcriptRef = useRef([]);
  const assignmentRef = useRef(null);
  const callRecRef = useRef(false);
  const timeUpRef = useRef(null);
  const callStateRef = useRef('idle');
  const callTipRef = useRef(callTip);
  const sendRef = useRef(null);
  const beginListeningRef = useRef(null);
  const endCallRef = useRef(null);
  const scenarioRef = useRef(scenarioId);
  /* 메아리·기억이 있는 이전 대화의 ref — 통화·전송 콜백에서 최신값을 즉시 본다 */
  const memoryRef = useRef(memory);
  const hintPanelRef = useRef(null);
  const historyRef = useRef([]);
  const geminiRef = useRef(gemini);
  const startCallRef = useRef(null);
  const autostartRef = useRef({ key: '', timer: null });
  /* Gemini 재시도는 통화·대화 중 한 번만 — 키가 없을 때 매 턴 서버를 다시 읽지 않는다 */
  const geminiRetryRef = useRef(0);

  const micSupported = useMemo(() => recognitionSupported(), []);
  /* 음성 재생 가능 여부 — 성우 음성(MP3) 엔진이 있으면 브라우저 내장 음성이 없어도 정상 지원 */
  const voiceSupported = useMemo(() => ttsSupported(), []);
  const scenario = getScenario(scenarioId);

  /* 관리자 배정 회원 · 관리자 본인은 '무료 체험 횟수' 제한 없이 통화한다 */
  const identity = useMemo(() => myIdentity(), []);
  const adminMode = useMemo(() => isAdminIdentity(identity), [identity]);
  const assigned = !!assignment?.enabled;
  const paidAccess = assigned || adminMode;
  const callMinutes = assignment?.minutes || DEFAULT_CALL_MINUTES;

  useEffect(() => { soundRef.current = soundOn; writeBool(SOUND_KEY, soundOn); }, [soundOn]);
  useEffect(() => { memoryRef.current = memory; }, [memory]);

  /* 💡 힌트 보기를 열면 힌트 패널이 화면 안으로 들어오게 부드럽게 스크롤한다 */
  useEffect(() => {
    if (!hintOpen) return undefined;
    const id = requestAnimationFrame(() => {
      try { hintPanelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* noop */ }
    });
    return () => cancelAnimationFrame(id);
  }, [hintOpen]);
  useEffect(() => { recLangRef.current = recLang; }, [recLang]);
  useEffect(() => { callTipRef.current = callTip; writeBool(CALL_TIP_KEY, callTip); }, [callTip]);
  useEffect(() => { scenarioRef.current = scenarioId; }, [scenarioId]);
  useEffect(() => { geminiRef.current = gemini; }, [gemini]);

  /* Gemini 키 불러오기 (Firestore 공용 설정 > 이 브라우저) */
  useEffect(() => {
    let alive = true;
    loadGeminiSettings()
      .then((settings) => {
        if (!alive) return;
        setGemini(settings);
        if (settings.connected) setEngineNotice('');
      })
      .catch(() => {
        if (alive) setGemini({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'error' });
      });
    return () => { alive = false; };
  }, []);

  /* 구버전 저장값('한국어 교정 음성 켜기'=1)을 지운다 — 기기에 남아 있어도 이제 영어만 나간다 */
  useEffect(() => {
    try { CALL_TIP_LEGACY_KEYS.forEach((key) => localStorage.removeItem(key)); } catch (e) { /* 저장소를 못 쓰면 그냥 기본값 */ }
  }, []);

  /* 체험 횟수 — 다른 탭에서 쓴 횟수도 즉시 따라간다 */
  useEffect(() => {
    setTrialUsed(getTrialUsed());
    return onTrialChange(() => setTrialUsed(getTrialUsed()));
  }, []);

  /* 내 AI 전화 배정 — 관리자가 배정하면 바로 화면에 반영된다 */
  useEffect(() => {
    let alive = true;
    // 이 기기를 관리자 「회원 AI 전화 배정」 목록에 올린다(학생은 열기만 하면 배정 대상이 된다)
    registerDevice().catch(() => {});
    const unsub = subscribeMyAssignment((found) => {
      if (!alive) return;
      setAssignment(found);
      setAssignLoading(false);
    });
    const guard = setTimeout(() => { if (alive) setAssignLoading(false); }, 6000);
    return () => {
      alive = false;
      clearTimeout(guard);
      try { unsub(); } catch (e) { /* noop */ }
    };
  }, []);

  useEffect(() => { assignmentRef.current = assignment; }, [assignment]);
  useEffect(() => { callRecRef.current = callRecOn; }, [callRecOn]);

  /* 배정받은 시간이 있으면 이 기기 예약에도 그대로 반영한다(알람 워처가 그 시간에 울리게) */
  useEffect(() => {
    if (!assignment?.enabled) return;
    const current = loadSchedule();
    const next = assignmentToSchedule(assignment, current);
    if (!next) return;
    const same = current.enabled === next.enabled
      && current.hour === next.hour
      && current.minute === next.minute
      && current.scenario === next.scenario
      && current.repeat === 'custom'
      && String(current.days) === String(next.days);
    if (!same) saveSchedule(next);
  }, [assignment]);

  const setCallPhase = useCallback((phase) => {
    callStateRef.current = phase;
    setCallState(phase);
  }, []);

  /* 발화 중 표시(state + ref) — ref 는 인식 결과 차단에 즉시 쓰인다 */
  const setAiSpeaking = useCallback((value) => {
    isAiSpeakingRef.current = !!value;
    setSpeaking(!!value);
  }, []);

  useEffect(() => { busyRef.current = !!busy; }, [busy]);

  const scrollBottom = useCallback(() => {
    requestAnimationFrame(() => {
      // 대화창 '안'만 아래로 내린다. scrollIntoView 는 창(window)까지 같이 내려서
      // 페이지를 열자마자 화면이 중간으로 점프하는 원인이었다.
      const box = bottomRef.current?.parentElement;
      if (box) {
        box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
        return;
      }
      if (bottomRef.current) bottomRef.current.scrollIntoView({ block: 'nearest' });
    });
  }, []);

  useEffect(() => { scrollBottom(); }, [messages, busy, scrollBottom]);

  /* 통화 경과 시간 — 화상통화 스테이지 시계 */
  useEffect(() => {
    if (!callActive) { setCallElapsed(0); return undefined; }
    const started = callRef.current.startedAt || Date.now();
    const id = setInterval(() => {
      setCallElapsed(Math.max(0, Math.round((Date.now() - started) / 1000)));
    }, 500);
    return () => clearInterval(id);
  }, [callActive]);

  const stopAllAudio = useCallback(() => {
    if (speechRef.current) speechRef.current.cancel();
    stopTutorSpeech();
    energyRef.current = 0;
    setAiSpeaking(false);
    setPlayingId(null);
  }, [setAiSpeaking]);

  /* AI 가 말하는 동안에는 마이크 인식을 멈춘다 — 아바타 목소리를 자기 말로 인식하지 않게 */
  const pauseMicForSpeech = useCallback(() => {
    const call = callRef.current;
    if (call.pauseTimer) { clearTimeout(call.pauseTimer); call.pauseTimer = null; }
    // 발화 중에 '다시 듣기' 타이머(9초 무음·에코 재청취)가 마이크를 켜지 않도록 함께 지운다
    if (call.timer) { clearTimeout(call.timer); call.timer = null; }
    if (call.rec) {
      try { call.rec.abort(); } catch (e) { /* noop */ }
      call.rec = null;
    }
    if (recogRef.current) {
      try { recogRef.current.abort(); } catch (e) { /* noop */ }
      recogRef.current = null;
      setListening(false);
    }
  }, []);

  const speak = useCallback((text, messageId, onDone, opts = {}) => {
    if (speechRef.current) speechRef.current.cancel();
    pauseMicForSpeech();
    aiSpeechRef.current = rememberAiSpeech(aiSpeechRef.current, text);
    setAiSpeaking(true);
    setPlayingId(messageId || null);
    setSpeakLine({ en: '', ko: '' });
    speechRef.current = speakTutor({
      text,
      lang: opts.lang || 'en-US',
      voice: opts.voice,
      apiRate: opts.apiRate,
      rate: opts.rate ?? 0.94,
      onEnergy: (energy) => { energyRef.current = energy; },
      onStart: () => setAiSpeaking(true),
      onEngine: (engine) => setVoiceEngine(engine),
      /* 문장(chunk) 단위로 자막을 바꿔 준다 — 화상통화 자막이 실제 소리와 같이 흐른다 */
      onChunk: (chunk) => setSpeakLine({ en: String(chunk || ''), ko: '' }),
      onEnd: () => {
        energyRef.current = 0;
        setAiSpeaking(false);
        // 잔향이 사라질 때까지 인식 결과를 버린다 — iOS 는 오디오 세션 전환이 느려 조금 더 길게
        aiSpeechEndAtRef.current = Date.now() + (isIOS() ? 650 : 550);
        echoGuardUntilRef.current = aiSpeechEndAtRef.current + 700;
        setPlayingId(null);
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech, setAiSpeaking]);

  const speakTipKo = useCallback((text, onDone) => {
    if (speechRef.current) speechRef.current.cancel();
    pauseMicForSpeech();
    aiSpeechRef.current = rememberAiSpeech(aiSpeechRef.current, text);
    setAiSpeaking(true);
    speechRef.current = speakKorean({
      text,
      onEnergy: (energy) => { energyRef.current = energy; },
      onEngine: (engine) => setVoiceEngine(engine),
      onChunk: (chunk) => setSpeakLine((prev) => ({ en: prev.en, ko: String(chunk || '') })),
      onEnd: () => {
        energyRef.current = 0;
        setAiSpeaking(false);
        aiSpeechEndAtRef.current = Date.now() + (isIOS() ? 650 : 550); // 잔향이 사라질 때까지 인식 결과를 버린다
        echoGuardUntilRef.current = aiSpeechEndAtRef.current + 700;
        if (onDone) onDone();
      },
    });
  }, [pauseMicForSpeech, setAiSpeaking]);

  /* 🔉 올바른 문장만 읽는다 — 교정 카드 [🔊 다시 듣기] · [🐢 천천히(0.75x)] · 자동 읊기 공용 (영어 = JennyNeural) */
  const speakCorrectSentence = useCallback((sentence, messageId, onDone, opts = {}) => {
    const text = String(sentence || '').trim();
    if (!text) { onDone?.(); return; }
    const slow = !!opts.slow;
    speak(text, messageId || 'correction', onDone, {
      apiRate: slow ? '-25%' : undefined, // 🐢 0.75x
      rate: slow ? 0.78 : 0.94,
    });
  }, [speak]);

  /* 자동 읊기 : "이렇게 말하면 더 자연스러워요."(한국어) → 올바른 문장(영어) → onDone — 겹치지 않게 순차 재생 */
  const autoSpeakCorrection = useCallback((sentence, onDone) => {
    const text = String(sentence || '').trim();
    if (!text) { onDone?.(); return; }
    speakTipKo('이렇게 말하면 더 자연스러워요.', () => {
      speakCorrectSentence(text, 'correction', onDone);
    });
  }, [speakCorrectSentence, speakTipKo]);

  /* 교정 카드의 [🔊 다시 듣기] · [🐢 천천히] — 누른 순간이 사용자 제스처라 자동재생이 막혀도 바로 재생된다 */
  const replayCorrection = useCallback((sentence, slow, messageId) => {
    primeSpeech();
    speakCorrectSentence(sentence, messageId, undefined, { slow });
  }, [speakCorrectSentence]);

  /* 통화 대본 1줄 기록 — 리플레이(다시 보기/듣기)의 원본 */
  const recordTurn = useCallback((entry) => {
    const call = callRef.current;
    if (!call.active) return;
    const at = Math.max(0, Math.round((Date.now() - (call.startedAt || Date.now())) / 1000));
    const list = transcriptRef.current;
    if (list.length >= 140) return;
    list.push({
      at,
      role: entry.role === 'student' ? 'student' : entry.role === 'tip' ? 'tip' : 'tutor',
      en: String(entry.en || entry.text || '').slice(0, 1200),
      ko: String(entry.ko || '').slice(0, 300),
      note: String(entry.note || '').slice(0, 300),
    });
  }, []);

  /* ── 통화 종료 ── */
  const endCall = useCallback(() => {
    const call = callRef.current;
    const wasActive = call.active;
    const wasScheduled = wasActive && call.source === 'scheduled';
    const durationMs = wasActive && call.startedAt ? Date.now() - call.startedAt : 0;
    const callScenario = call.scenario || scenarioRef.current;
    const startedAt = call.startedAt || 0;
    const limitMin = call.limitMin || DEFAULT_CALL_MINUTES;
    const turns = transcriptRef.current.slice();
    const recorder = call.recorder;
    call.active = false;
    call.token += 1;
    call.source = null;
    call.startedAt = 0;
    call.timeUpDone = false;
    call.recorder = null;
    if (call.countdown) { clearInterval(call.countdown); call.countdown = null; }
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.pauseTimer) { clearTimeout(call.pauseTimer); call.pauseTimer = null; }
    if (call.rec) {
      const rec = call.rec;
      call.rec = null;
      try { rec.abort(); } catch (e) { /* noop */ }
    }
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch (e) { /* noop */ }
    }
    stopAllAudio();
    setCallActive(false);
    setCallStageOpen(false);
    setSpeakLine({ en: '', ko: '' });
    callStateRef.current = 'idle';
    setCallState('idle');
    setCallHeard('');
    setRemainingSec(null);
    transcriptRef.current = [];
    aiSpeechRef.current = []; // 다음 통화가 지난 통화의 문장과 비교되지 않게
    if (!wasActive || durationMs < 1500 || turns.length === 0) return;

    /* ① 대화 대본·교정 리포트 → 이 기기(바로 다시 듣기) + 서버(AiCallReplay:{로그ID}) */
    const minutes = Math.max(1, Math.round(durationMs / 60000));
    const studentKey = call.studentKey || myStatKey() || `device:${getDeviceId()}`;
    const localId = `local-${Date.now()}`;
    const replayBase = {
      log_id: localId,
      student_name: identity.name,
      scenario: callScenario,
      started_at: startedAt,
      ended_at: Date.now(),
      minutes,
      turns,
    };
    setLastReplay(replayBase);
    logCallEvent('completed', {
      scenario: callScenario,
      durationMs,
      minutes,
      detail: `${wasScheduled ? 'scheduled' : 'manual'} call · limit ${limitMin}m · ${turns.length} turns`,
    })
      .then((res) => {
        const logId = res?.id || localId;
        saveCallReplay({
          logId,
          deviceId: getDeviceId(),
          studentName: identity.name,
          studentEmail: identity.email,
          studentKey,
          scenario: callScenario,
          startedAt,
          minutes,
        }, turns)
          .then((saved) => {
            if (saved?.ok) setLastReplay((prev) => (prev ? { ...prev, log_id: logId } : prev));
          })
          .catch(() => {});
      })
      .catch(() => {});
    /* ② 사용량·통화 통계 */
    bumpAiUsage({ minutes }).catch(() => {});
    bumpCallStat({ studentKey, studentName: identity.name, calls: 1, minutes }).catch(() => {});
  }, [identity, stopAllAudio]);
  endCallRef.current = endCall;

  /* ── 제한 시간(기본 5분)이 다 되면 Ava가 마무리 인사를 하고 자동 종료 ── */
  const handleTimeUp = useCallback(() => {
    const call = callRef.current;
    if (!call.active || call.timeUpDone) return;
    call.timeUpDone = true;
    if (call.countdown) { clearInterval(call.countdown); call.countdown = null; }
    setRemainingSec(0);
    pauseMicForSpeech();
    setCallPhase('speaking');
    const mins = call.limitMin || DEFAULT_CALL_MINUTES;
    const line = mins === 5
      ? "Time's up for today's 5-minute practice! You did a great job today. Talk to you next time!"
      : `Time's up for today's ${mins}-minute practice! You did a great job today. Talk to you next time!`;
    recordTurn({
      role: 'tutor',
      en: line,
      ko: '오늘 연습 시간이 끝났어요. 오늘도 잘했어요! 다음에 또 이야기해요.',
    });
    setTimeUpNotice(isKo ? `오늘 ${mins}분 통화가 끝나 Ava가 마무리 인사를 했어요.` : `Today's ${mins}-minute call has ended.`);
    speak(line, null, () => { endCallRef.current?.(); });
  }, [isKo, pauseMicForSpeech, recordTurn, setCallPhase, speak]);
  timeUpRef.current = handleTimeUp;

  /* ── 통화 중 마이크 녹음(선택) — 실패하면 조용히 포기하고 통화는 계속 ── */
  const startCallRecording = useCallback(async () => {
    const call = callRef.current;
    if (!call.active || !callRecRef.current) return;
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    if (typeof window.MediaRecorder !== 'function') return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = types.find((tp) => window.MediaRecorder.isTypeSupported?.(tp));
      const recorder = mimeType ? new window.MediaRecorder(stream, { mimeType }) : new window.MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        try { stream.getTracks().forEach((track) => track.stop()); } catch (e) { /* noop */ }
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size > 0) {
            setCallAudioUrl((prev) => {
              if (prev) { try { URL.revokeObjectURL(prev); } catch (e) { /* noop */ } }
              return URL.createObjectURL(blob);
            });
          }
        } catch (e) { /* noop */ }
      };
      call.recorder = recorder;
      recorder.start(1000);
    } catch (e) {
      /* 음성인식과 마이크를 함께 못 쓰는 기기 — 녹음만 포기한다 */
    }
  }, []);

  /* ── 처음부터 (같은 시나리오 다시 시작) ── */
  const resetScenario = useCallback((id) => {
    if (callRef.current.active) endCallRef.current?.();
    stopAllAudio();
    setScenarioId(id);
    scenarioRef.current = id;
    turnRef.current = 0;
    historyRef.current = [];
    setStats({ turns: 0, corrections: 0 });
    setNotice('');
    setEngineNotice('');
    setInput('');
    setCallHeard('');
    const opening = buildOpening(id, memoryRef.current);
    setMessages([
      { id: `t-open-${Date.now()}`, role: 'tutor', english: opening.english, korean: opening.korean, chips: opening.chips },
    ]);
  }, [stopAllAudio]);

  useEffect(() => {
    const opening = buildOpening('intro', memoryRef.current);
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

  /* ── 통화 모드: 꾹 누르고 말하기(Push-to-Talk) ──
   *  2026-12-18 주은 양 피드백 — "안 눌러도 마이크가 스타트 돼 가지고… 누르고 말하고 떼면 보내지고를 명확히"
   *  · 선생님이 말을 마치면 마이크를 **자동으로 켜지 않는다** (주변 소음을 먼저 줍지 않게).
   *  · [🎙️ 꾹 누르고 말하기] 를 누르고 있는 동안만 인식한다 → 손을 떼는 순간 모인 문장을 바로 보낸다.
   *  · 누르고 있는 동안은 인식기가 중간에 onend 로 끊겨도 누적 버퍼를 유지한 채 자동 재시작한다.
   *  · 들린 말이 없으면 전송하지 않고 안내만 띄운다. */
  const beginListening = useCallback((opts = {}) => {
    const call = callRef.current;
    if (!call.active) return;
    const byHold = !!opts?.hold || holdToTalkRef.current;
    if (byHold) holdToTalkRef.current = true;
    // AI 가 아직 말하거나 답을 만드는 중이면(발화 직후 잔향 구간 포함) 마이크를 켜지 않는다 —
    // 자동으로 다시 켜지도 않는다. 버튼을 다시 눌러야 한다.
    if (isAiSpeakingRef.current || busyRef.current || Date.now() < aiSpeechEndAtRef.current) {
      holdToTalkRef.current = false;
      setNotice('선생님이 말을 마친 뒤에 다시 눌러 주세요.');
      return;
    }
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }
    if (!recognitionSupported()) {
      setCallPhase('paused');
      setNotice(t('tutor.call.unsupported'));
      return;
    }
    const token = call.token;
    setNotice('');
    setCallHeard('');
    const listener = createUtteranceCollector({
      settleMs: HEARD_SETTLE_MS,
      lang: recLangRef.current,
      isBlocked: () => isAiSpeakingRef.current || busyRef.current || Date.now() < aiSpeechEndAtRef.current,
      // 스피커로 나간 Ava 목소리가 그대로 돌아온 잔향은 문장에 넣지 않는다.
      // · 발화 종료 직후 짧은 잔향 구간에만,
      // · AI 문장을 거의 통째로(90% 이상) 그대로 되받아친 경우만 에코로 본다.
      //   (학생이 질문 단어를 다시 써서 대답하거나 ‘따라 말하기’를 하는 정상 발화는 버리지 않는다)
      isEcho: (text) => Date.now() < echoGuardUntilRef.current
        && isLikelyEcho(text, aiSpeechRef.current, { minCoverage: 0.9 }),
      onHeard: (text) => {
        const c = callRef.current;
        if (!c.active || c.token !== token) return;
        setCallHeard(text);
      },
      onUtterance: (text) => {
        const c = callRef.current;
        holdToTalkRef.current = false;
        if (!c.active || c.token !== token) return;
        c.rec = null;
        c.silentTurns = 0;
        setCallHeard(text);
        setCallPhase('thinking');
        sendRef.current?.(text, { fromCall: true });
      },
      onError: (message, code) => {
        const c = callRef.current;
        if (!c.active || c.token !== token) return;
        setNotice(message);
        // 마이크 권한이 거부됐거나, 권한 창 반복을 막는 가드가 인식기를 멈춘 경우 → 잠시 멈춤 상태로 둔다
        // (다시 누르면 새로 듣는다. 그 밖의 일시 오류는 수집기가 가드 안에서 처리한다)
        if (code === 'not-allowed' || code === 'service-not-allowed'
          || code === 'mic-inapp-guard' || code === 'mic-permission-prompt' || code === 'silence-limit') {
          if (c.rec && !c.rec.active) c.rec = null;
          holdToTalkRef.current = false;
          setCallPhase('paused');
        }
      },
    });
    call.rec = listener;
    setCallPhase('listening');
    listener.start();
    // 누르고 있기 시작 — 누르고 있는 동안 침묵 타이머가 돌지 않는다(손을 땔 때까지 자동 전송 0)
    if (byHold) listener.holdStart?.();
  }, [setCallPhase, t]);
  beginListeningRef.current = beginListening;

  /** [🎙️ 꾹 누르고 말하기] 시작 — 누르고 있는 동안만 인식한다 */
  const startHoldToTalk = useCallback(() => {
    const call = callRef.current;
    if (!call.active) return;
    if (isAiSpeakingRef.current || busyRef.current || Date.now() < aiSpeechEndAtRef.current) {
      setNotice('선생님이 말을 마치면 다시 눌러 주세요.');
      return;
    }
    holdToTalkRef.current = true;
    if (call.rec && call.rec.active) {
      call.rec.holdStart?.();
      setCallPhase('listening');
      return;
    }
    beginListeningRef.current?.({ hold: true });
  }, [setCallPhase]);
  startHoldToTalkRef.current = startHoldToTalk;

  /** [🎙️ 꾹 누르고 말하기] 손을 뗌 — 즉시 전송. 들린 말이 없으면 안내만 띄우고 전송하지 않는다 */
  const endHoldToTalk = useCallback(() => {
    if (!holdToTalkRef.current) return;
    holdToTalkRef.current = false;
    const c = callRef.current;
    if (!c.active || !c.rec) return;
    const listener = c.rec;
    const sent = listener.holdEnd?.();
    if (!sent) {
      // 아직 아무 말도 인식되지 않았다 — 마이크를 끄고(자동으로 켜져 있지 않게) 안내만 띄운다
      try { listener.stop?.(); } catch (e) { /* noop */ }
      c.rec = null;
      setCallPhase('ready');
      setNotice('아직 들린 말이 없어요. 버튼을 꾹 누른 채로 말해 보세요.');
    }
  }, [setCallPhase]);

  /* 화면의 [말 끝 · 보내기] — 침묵 1.6초를 기다리지 않고 지금까지 들린 문장을 바로 보낸다 */
  const sendHeardNow = useCallback(() => {
    const c = callRef.current;
    if (!c.active) return;
    c.rec?.flush?.();
  }, []);

  /* 화면에서 고쳐 쓴 문장을 바로 보낸다 — 인식이 어긋났을 때 통화 중에 고쳐 보내는 길 */
  const sendHeardText = useCallback((text) => {
    const c = callRef.current;
    if (!c.active) return;
    const value = String(text || '').trim();
    if (!value) return;
    try { c.rec?.stop?.(); } catch (e) { /* noop */ }
    c.rec = null;
    holdToTalkRef.current = false;
    c.silentTurns = 0;
    setCallHeard(value);
    setCallPhase('thinking');
    sendRef.current?.(value, { fromCall: true });
  }, [setCallPhase]);

  /* 음성 인식 언어 전환(영어 ↔ 한국어) — 통화 중이면 듣던 것을 새 언어로 다시 연다 */
  const toggleRecLang = useCallback(() => {
    const next = recLangRef.current === 'ko-KR' ? 'en-US' : 'ko-KR';
    recLangRef.current = next;
    setRecLang(next);
    const c = callRef.current;
    if (!c.active) return;
    if (callStateRef.current === 'listening' || c.rec) {
      try { c.rec?.stop?.(); } catch (e) { /* noop */ }
      c.rec = null;
      beginListeningRef.current?.();
    }
  }, []);

  const startCall = useCallback((opts = {}) => {
    const greeting = typeof opts?.greeting === 'string' ? opts.greeting.trim() : '';
    const source = opts?.source === 'scheduled' ? 'scheduled' : 'manual';
    // 예약 전화, 테스트 통화, 배정된 통화는 5회 텍스트 체험 제한에 막히지 않고 정상 시작된다
    const isCallAllowed = source === 'scheduled' || !!opts?.greeting || assigned || paidAccess;
    if (!isCallAllowed && getTrialUsed() >= GUEST_TRIAL_LIMIT) {
      // 일반 웹 텍스트 무료 체험 소진 — 통화 버튼은 잠그고 유료 전환 안내를 띄운다
      setPaywallOpen(true);
      return false;
    }
    primeSpeech();
    const opening = buildOpening(scenarioRef.current);
    const call = callRef.current;
    const limitOn = source === 'scheduled' || assigned;
    const limitMin = limitOn
      ? (Number(opts?.minutes) || Number(assignmentRef.current?.minutes) || DEFAULT_CALL_MINUTES)
      : 0;
    call.active = true;
    call.token += 1;
    call.silentTurns = 0;
    call.source = source;
    call.startedAt = Date.now();
    call.scenario = scenarioRef.current;
    call.limitMin = limitMin;
    call.timeUpDone = false;
    call.studentKey = myStatKey() || `device:${getDeviceId()}`;
    transcriptRef.current = [];
    setCallLimitMin(limitMin);
    setRemainingSec(limitOn ? limitMin * 60 : null);
    setTimeUpNotice('');
    setCallAudioUrl((prev) => {
      if (prev) { try { URL.revokeObjectURL(prev); } catch (e) { /* noop */ } }
      return '';
    });
    aiSpeechRef.current = [];
    if (call.timer) clearTimeout(call.timer);
    call.timer = null;
    if (call.countdown) clearInterval(call.countdown);
    call.countdown = limitOn ? setInterval(() => {
      const c = callRef.current;
      if (!c.active) return;
      const left = Math.max(0, Math.round((c.limitMin || DEFAULT_CALL_MINUTES) * 60 - (Date.now() - c.startedAt) / 1000));
      setRemainingSec(left);
      if (left <= 0 && !c.timeUpDone) timeUpRef.current?.();
    }, 500) : null;
    if (call.rec) { try { call.rec.abort(); } catch (e) { /* noop */ } call.rec = null; }
    setCallActive(true);
    setCallStageOpen(true);
    setCallElapsed(0);
    setSpeakLine({ en: '', ko: '' });
    setNotice(micSupported ? '' : t('tutor.call.unsupported'));
    setCallHeard('');
    setLastEngine('');
    setCallPhase('speaking');

    const speakOpening = () => {
      if (!callRef.current.active) return;
      recordTurn({ role: 'tutor', en: opening.english, ko: opening.korean });
      speak(opening.english, null, () => {
        if (!callRef.current.active) return;
        if (callTipRef.current && opening.korean) {
          speakTipKo(opening.korean, () => {
            if (!callRef.current.active) return;
            setCallHeard('');
            setCallPhase('ready');
          });
        } else {
          setCallHeard('');
          setCallPhase('ready');
        }
      });
    };

    if (greeting) {
      // 예약 전화 — 인사와 시나리오 첫 문장을 '한 번의 발화'로 읽고,
      // 그 발화가 완전히 끝난 뒤에만 마이크를 켠다(이중 인사·발화 중 마이크 겹침 방지)
      // buildPhoneGreeting 이 이미 인사+첫 문장을 합쳐 주므로, 또 붙이지 않는다.
      const firstLine = (!opening.english || greeting.includes(opening.english))
        ? greeting
        : `${greeting} ${opening.english}`;
      setMessages((prev) => [...prev, {
        id: `t-greet-${Date.now()}`,
        role: 'tutor',
        english: greeting,
        korean: '',
        chips: [],
        phone: true,
      }]);
      recordTurn({ role: 'tutor', en: greeting });
      speak(firstLine, null, () => {
        if (!callRef.current.active) return;
        setCallHeard('');
        setCallPhase('ready');
      });
    } else {
      speakOpening();
    }
    if (callRecRef.current) window.setTimeout(() => { startCallRecording(); }, 900);
    return true;
  }, [assigned, micSupported, paidAccess, recordTurn, speak, speakTipKo, setCallPhase, startCallRecording, t]);
  startCallRef.current = startCall;

  /* ── 예약 전화 받기 → 자동 통화 시작 (#/ai-tutor?autostart_call=1&scenario=…) ── */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('autostart_call') !== '1') return;
    const key = location.search;
    if (autostartRef.current.key === key) return;
    autostartRef.current.key = key;
    const requested = params.get('scenario');
    const id = SCENARIO_IDS.includes(requested) ? requested : 'intro';
    const isTest = params.get('test') === '1';
    resetScenario(id);
    if (autostartRef.current.timer) clearTimeout(autostartRef.current.timer);
    autostartRef.current.timer = setTimeout(() => {
      const started = startCallRef.current?.({
        // 인사 + 그 시나리오의 첫 문장을 합쳐 한 번의 발화로 — 예전의 이중 인사 제거
        greeting: buildPhoneGreeting(getScenario(id).en_title, getScenario(id).opener),
        source: 'scheduled',
      });
      if (started !== false) {
        logCallEvent('answered', { scenario: id, test: isTest, detail: 'scheduled call answered' });
      }
      navigate('/ai-tutor', { replace: true });
    }, 320);
  }, [location.search, navigate, resetScenario]);

  useEffect(() => () => {
    if (autostartRef.current.timer) clearTimeout(autostartRef.current.timer);
  }, []);

  /* ── 한 턴 보내기 (텍스트 · 음성 공용) ── */
  /* Gemini 연결을 한 번 더 확실히 시도한다 — 아직 'loading'이거나 실패로 떨어져 있으면
     빠르게(최대 4초) 다시 읽어 온다. 이게 없으면 Firebase Auth 지연·쿼터 때 조용히 내장 엔진으로 넘어간다. */
  const ensureGeminiEngine = useCallback(async () => {
    const cur = geminiRef.current || {};
    if (cur.connected && cur.api_key) return cur;
    if (cur.source === 'cleared') return cur; // 이 기기에서 사용자가 직접 끈 상태
    const worthRetry = cur.source === 'loading' || cur.source === 'error' || !!cur.remote_error || geminiRetryRef.current < 1;
    if (!worthRetry) return cur;
    geminiRetryRef.current += 1;
    const settings = await Promise.race([
      loadGeminiSettings().catch(() => null),
      new Promise((resolve) => { setTimeout(() => resolve(null), 4000); }),
    ]);
    if (!settings) return geminiRef.current || cur;
    geminiRef.current = settings;
    setGemini(settings);
    if (settings.connected) setEngineNotice('');
    return settings;
  }, []);

  const send = useCallback(async (raw, opts = {}) => {
    const text = String(raw ?? input).trim();
    if (!text || busy) return;
    // 무료 체험을 모두 썼으면 대화하지 않고 유료 이용 안내만 보여 준다 (배정 회원·관리자는 제한 없음)
    if (!paidAccess && getTrialUsed() >= GUEST_TRIAL_LIMIT) {
      setPaywallOpen(true);
      return;
    }
    const fromCall = !!opts.fromCall;
    if (fromCall) setCallPhase('thinking');
    setInput('');
    setNotice('');
    setBusy(true);
    busyRef.current = true; // 답을 만드는 동안에는 마이크를 켜지 않는다(타이머 경합 방지)
    stopAllAudio();
    primeSpeech(); // 사용자 제스처(전송·엔터·말풍선·마이크) 안에서 오디오 잠금 해제

    const correction = correctEnglish(text);
    const studentMsgId = `s-${Date.now()}`;
    setMessages((prev) => [...prev, {
      id: studentMsgId,
      role: 'student',
      text,
      correction: correction.hasIssues ? correction : null,
    }]);
    recordTurn({
      role: 'student',
      en: text,
      note: correction.hasIssues ? `→ ${correction.corrected}` : '',
    });

    // 교정 건수는 '교정 카드가 보이는 순간' 바로 올린다.
    // (예전에는 튜터 답변이 끝난 뒤에만 세어서, 답이 늦거나 실패하면 화면에 교정이 보이는데도 "교정 0건"으로 남았다)
    if (correction.hasIssues) {
      setStats((s) => ({ ...s, corrections: s.corrections + 1 }));
    }

    // 잠깐 생각하는 틈 — 화면이 즉시 튀지 않게 (통화 중에는 이 기다림을 넣지 않는다: 응답이 그만큼 늦어진다)
    if (!fromCall) {
      await new Promise((resolve) => setTimeout(resolve, correction.hasIssues ? 420 : 260));
    }

    const turn = turnRef.current;
    turnRef.current = turn + 1;

    let reply = null;
    let usedEngine = 'local';
    let geminiCorrection = null;
    const trialLeft = paidAccess ? GUEST_TRIAL_LIMIT : GUEST_TRIAL_LIMIT - getTrialUsed();
    // 전화 통화 중(fromCall)이거나 배정/관리자거나 무료체험이 남아있으면 100% 무조건 Gemini 호출!
    const allowGemini = fromCall || paidAccess || trialLeft > 0;

    /* ① 초고속 경로 — younggo-voice-api /api/tutor (Groq, 실측 0.5~0.7초).
       통화에서 '말 끝 → 첫 소리'가 가장 짧은 길이라 이것을 가장 먼저 탄다. */
    if (allowGemini) {
      const fast = await askFastTutor({
        scenarioId: scenarioRef.current,
        scenario: getScenario(scenarioRef.current),
        history: historyRef.current,
        studentText: text,
        name: identity.name,
        memory: memoryRef.current,
      });
      if (fast.ok) {
        bumpAiUsage({ turns: 1 }).catch(() => {});
        bumpCallStat({
          studentKey: callRef.current.studentKey || myStatKey(),
          studentName: identity.name,
          turns: 1,
        }).catch(() => {});
        reply = {
          english: fast.english,
          korean: fast.korean,
          chips: fast.chips,
          praise: fast.praise,
          coachTip: cleanEasyTip(fast.correction?.tips?.[0]),
        };
        if (fast.correction?.hasIssues) geminiCorrection = fast.correction;
        usedEngine = 'gemini';
      }
    }

    /* ② 느리거나 막히면 기존 Gemini 직접 호출 → ③ 내장 엔진 */
    const engine = reply ? null : (allowGemini ? await ensureGeminiEngine() : null);
    if (engine?.connected && engine.api_key) {
      // 오늘 AI 사용량 게이지용 카운터 — 실패해도 대화는 계속된다(await 하지 않는다)
      bumpAiUsage({ turns: 1 }).catch(() => {});
      bumpCallStat({
        studentKey: callRef.current.studentKey || myStatKey(),
        studentName: identity.name,
        turns: 1,
      }).catch(() => {});
      const g = await requestGeminiTutor({
        apiKey: engine.api_key,
        model: engine.model || GEMINI_MODEL,
        history: historyRef.current,
        studentText: text,
        scenarioId: scenarioRef.current,
        scenario: getScenario(scenarioRef.current),
        memory: memoryRef.current,
      });
      if (g.ok) {
        reply = {
          english: g.english,
          korean: g.korean,
          chips: g.chips,
          praise: g.praise,
          coachTip: cleanEasyTip(g.correction?.tips?.[0]),
        };
        // Gemini 가 찾은 교정도 '교정'으로 센다 — 내장 규칙이 놓친 틀린 부분까지 반영.
        if (g.correction?.hasIssues) geminiCorrection = g.correction;
        usedEngine = 'gemini';
      } else {
        setEngineNotice(g.message || t('tutor.gemini.fallback'));
      }
    }
    // 이번 턴에 교정이 있었는가 — 내장 규칙 또는 Gemini 중 하나라도 찾았으면 교정으로 센다.
    const hadCorrection = correction.hasIssues || !!geminiCorrection;
    /* ✨ 교정 카드는 '올바른 문장 1줄'이 주인공 — AI 가 찾은 교정이 있으면 내장 규칙(대문자·마침표 같은 자잘한 것)보다
       AI 교정을 우선해 학생 말풍선에 붙인다. (예: "i eat pan" → "I eat an apple." + 쉬운 이유 1줄) */
    let finalCorrection = null;
    if (geminiCorrection && geminiCorrection.hasIssues) {
      const aiCorrected = String(geminiCorrection.corrected || '').trim();
      finalCorrection = {
        ...geminiCorrection,
        original: text,
        corrected: aiCorrected || (correction.hasIssues ? correction.corrected : text),
        issues: geminiCorrection.issues?.length ? geminiCorrection.issues : (correction.issues || []),
        tips: geminiCorrection.tips || [],
        hasIssues: true,
      };
    } else if (correction.hasIssues && correction.corrected) {
      finalCorrection = { ...correction, original: text };
    }
    setMessages((prev) => prev.map((m) => (m.id === studentMsgId ? { ...m, correction: finalCorrection } : m)));

    if (!reply) {
      reply = buildTutorTurn({
        scenarioId: scenarioRef.current,
        turnIndex: turn,
        studentText: text,
        correction,
      });
    }
    setLastEngine(usedEngine);
    historyRef.current = [...historyRef.current, { role: 'student', text }, { role: 'tutor', text: reply.english }].slice(-12);

    /* 지난 대화 기억 갱신 — 이름·좋아하는 것·계획·자주 틀린 표현을 최근 5줄로 저장(0원 · 이 기기) */
    try {
      const memIssues = geminiCorrection?.issues?.length ? geminiCorrection.issues : (correction?.issues || []);
      const nextMemory = recordTutorTurn(memoryRef.current, {
        studentText: text,
        issues: memIssues,
        scenarioTitle: getScenario(scenarioRef.current)?.en_title || '',
      });
      memoryRef.current = nextMemory;
      saveTutorMemory(nextMemory);
      setMemory(nextMemory);
    } catch (e) { /* 기억 저장에 실패해도 대화는 계속된다 */ }

    // 전화 통화 중(fromCall)에는 5턴 제한으로 통화를 강제 종료하지 않는다!
    // 통화는 오직 5분 타이머(시간 종료)나 수동 대화 종료로만 끝난다.
    if (!fromCall) {
      const usedNow = paidAccess ? trialUsed : addTrialTurn();
      if (!paidAccess) setTrialUsed(usedNow);
      if (!paidAccess && usedNow >= GUEST_TRIAL_LIMIT) {
        // 마지막 무료 턴 — 이 답변까지만 보여 주고 대화를 잠근다
        setEngineNotice('');
        setPaywallOpen(true);
      }
    }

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
    recordTurn({ role: 'tutor', en: reply.english, ko: reply.korean, note: reply.coachTip || '' });
    // 턴 수를 올리고, 내장 규칙이 놓쳤지만 Gemini 가 찾은 교정만 추가로 센다(중복 계산 방지)
    setStats((s) => ({
      turns: s.turns + 1,
      corrections: s.corrections + (!correction.hasIssues && geminiCorrection ? 1 : 0),
    }));
    setBusy(false);
    busyRef.current = false;

    const finishTurn = () => {
      if (fromCall && callRef.current.active) {
        // 말이 끝나면 마이크를 자동으로 켜지 않고 [꾹 누르고 말하기] 를 기다린다
        setCallHeard('');
        setCallPhase('ready');
      }
    };

    /* ✨ 교정 카드가 떴으면 올바른 문장을 먼저 1번 읊어 준다 — "이렇게 말하면 더 자연스러워요." + 올바른 문장 → 본문 답변.
       두 목소리가 겹치지 않게 앞 발화가 끝난 뒤에만 다음 발화를 시작한다(순차 큐). */
    const correctionSentence = finalCorrection?.corrected
      && String(finalCorrection.corrected).trim().toLowerCase() !== text.trim().toLowerCase()
      ? String(finalCorrection.corrected).trim()
      : '';
    const afterReply = () => {
      if (!callRef.current.active) return;
      if (callTipRef.current && hadCorrection) {
        const tip = easyReasonOf(finalCorrection || geminiCorrection || correction, '');
        if (tip) {
          recordTurn({ role: 'tip', en: tip });
          speakTipKo(tip, finishTurn);
          return;
        }
      }
      finishTurn();
    };

    if (fromCall) {
      setCallHeard('');
      setCallPhase('speaking');
      if (correctionSentence) {
        autoSpeakCorrection(correctionSentence, () => {
          if (!callRef.current.active) return;
          speak(reply.english, tutorMsgId, afterReply);
        });
      } else {
        speak(reply.english, tutorMsgId, afterReply);
      }
    } else if (soundRef.current) {
      if (correctionSentence) {
        autoSpeakCorrection(correctionSentence, () => speak(reply.english, tutorMsgId));
      } else {
        speak(reply.english, tutorMsgId);
      }
    }
  }, [autoSpeakCorrection, busy, ensureGeminiEngine, identity.name, input, paidAccess, recordTurn, speak, speakTipKo, stopAllAudio, setCallPhase, t, trialUsed]);
  sendRef.current = send;

  const toggleListening = useCallback(() => {
    if (listening) {
      if (recogRef.current) { try { recogRef.current.abort(); } catch (e) { /* noop */ } recogRef.current = null; }
      setListening(false);
      return;
    }
    stopAllAudio(); // AI 가 말하는 중이면 먼저 멈춘다(마이크가 자기 목소리를 듣지 않게)
    primeSpeech();
    const rec = createRecognizer({
      continuous: false,
      lang: recLangRef.current,
      isBlocked: () => isAiSpeakingRef.current,
      onResult: (text, isFinal) => {
        // AI 가 말하는 중이면 처리하지 않는다(스피커 목소리를 자기 말로 인식 방지)
        if (isAiSpeakingRef.current) return;
        const heard = String(text || '').trim();
        if (!heard) return;
        // 방금 AI 가 한 말이 거의 그대로 돌아온 스피커 잔향만 버린다(따라 말하기는 살린다)
        if (isLikelyEcho(heard, aiSpeechRef.current, { minCoverage: 0.9 })) {
          if (typeof console !== 'undefined') console.info('[tutor][echo] 스피커 잔향 무시(마이크):', heard.slice(0, 60));
          return;
        }
        setInput(heard);
        if (isFinal) {
          if (recogRef.current) { try { recogRef.current.abort(); } catch (e) { /* noop */ } recogRef.current = null; }
          setListening(false);
          sendRef.current?.(heard);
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

  const handleTestKey = useCallback(async () => {
    const key = keyDraft.trim() || gemini.api_key;
    if (!key) { setKeyResult({ ok: false, message: t('tutor.gemini.needKey') }); return; }
    setKeyBusy(true);
    setKeyResult(null);
    const res = await testGeminiKey(key, gemini.model || GEMINI_MODEL);
    setKeyBusy(false);
    setKeyResult(res.ok
      ? { ok: true, message: t('tutor.gemini.testOk', { model: res.model || GEMINI_MODEL, ms: res.latency_ms || 0 }) }
      : { ok: false, message: res.message });
  }, [keyDraft, gemini, t]);

  const handleSaveKey = useCallback(async () => {
    const key = keyDraft.trim();
    if (!key) { setKeyResult({ ok: false, message: t('tutor.gemini.needKey') }); return; }
    setKeyBusy(true);
    setKeyResult(null);
    const saved = await saveGeminiSettings({ api_key: key, model: gemini.model || GEMINI_MODEL });
    const next = {
      api_key: saved.settings.api_key,
      model: saved.settings.model,
      connected: true,
      source: saved.remote_saved ? 'firestore' : 'local',
      remote_error: saved.remote_error,
    };
    setGemini(next);
    setKeyDraft('');
    setEngineNotice('');
    setKeyResult({
      ok: true,
      message: saved.remote_saved ? t('tutor.gemini.savedBoth') : t('tutor.gemini.savedLocal'),
    });
    setKeyBusy(false);
  }, [keyDraft, gemini.model, t]);

  const handleClearKey = useCallback(async () => {
    setKeyBusy(true);
    await clearGeminiSettings();
    setGemini({ connected: false, api_key: '', model: GEMINI_MODEL, source: 'none' });
    setKeyDraft('');
    setKeyResult({ ok: true, message: t('tutor.gemini.cleared') });
    setKeyBusy(false);
  }, [t]);

  const trialRemaining = paidAccess ? GUEST_TRIAL_LIMIT : Math.max(0, GUEST_TRIAL_LIMIT - trialUsed);
  const trialOver = !paidAccess && trialRemaining <= 0;

  /* 라벨 객체는 useMemo 로 고정 — 부모가 다시 그려져도 memo 된 TutorAvatarStage 가 다시 그리지 않게 */
  const avatarLabels = useMemo(() => ({
    speaking: t('tutor.status.speaking'),
    listening: t('tutor.status.listening'),
    thinking: t('tutor.status.thinking'),
    ready: t('tutor.status.ready'),
    nativeBadge: t('tutor.avatar.native'),
  }), [t]);
  const callLabels = useMemo(() => ({
    speaking: t('tutor.call.speaking'),
    listening: t('tutor.call.listening'),
    thinking: t('tutor.call.thinking'),
    heard: t('tutor.call.heard'),
    sendHeard: '말 끝 · 보내기',
    hold: '🎙️ 꾹 누르고 말하기',
    end: t('tutor.call.end'),
    me: t('tutor.call.me'),
    minimize: t('tutor.call.minimize'),
    tikitaka: t('tutor.call.tikitaka'),
    ready: '🎙️ 꾹 누르고 말하기 — 누르고 말한 뒤 손 떼면 보내요',
  }), [t]);

  const avatarListening = listening || (callActive && callState === 'listening');
  /* 💡 힌트 3개 — 지금 AI 질문(마지막 튜터 메시지)의 chips 를 우선 쓰고, 모자라면 질문 핵심어 힌트 은행으로 채운다 */
  const lastTutorMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'tutor') return messages[i];
    }
    return null;
  }, [messages]);
  const hints = useMemo(() => buildHints({
    chips: lastTutorMessage?.chips || [],
    tutorText: lastTutorMessage?.english || '',
    scenarioId,
  }), [lastTutorMessage, scenarioId]);

  const clearMemory = useCallback(() => {
    const blank = clearTutorMemory() || emptyTutorMemory();
    memoryRef.current = blank;
    setMemory(blank);
  }, []);
  /* 화상통화 자막의 한국어 줄 — 지금 읽고 있는 메시지의 번역 */
  const callCaptionKo = (() => {
    if (!playingId) return '';
    const hit = messages.find((m) => m.id === playingId);
    return hit?.korean || '';
  })();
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
          <span
            data-testid="tutor-trial-badge"
            className={cn(
              'rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ring-inset',
              paidAccess
                ? 'bg-secondary/15 text-secondary ring-secondary/30'
                : trialOver
                  ? 'bg-rose-50 text-rose-600 ring-rose-200'
                  : trialRemaining <= 2
                    ? 'bg-amber-50 text-amber-700 ring-amber-200'
                    : 'bg-secondary/10 text-secondary ring-secondary/20'
            )}
          >
            {paidAccess
              ? (adminMode ? '👑 관리자 테스트 모드' : `🎫 관리자 배정 · ${callMinutes}분 통화`)
              : trialOver
                ? t('tutor.paywall.badge')
                : t('tutor.trial.badge', { n: trialRemaining, all: GUEST_TRIAL_LIMIT })}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-primary sm:text-3xl">{t('tutor.title')}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t('tutor.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* 왼쪽: 아바타 · 통화 · 시나리오 */}
        <div className="min-w-0 space-y-3">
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
              trialOver ? (
                <div data-testid="tutor-call-locked">
                  <button
                    type="button"
                    disabled
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-200 px-3 py-3 text-[13px] font-bold text-slate-700"
                    data-testid="tutor-call-start-locked"
                  >
                    <Lock className="h-4 w-4" />
                    {t('tutor.call.start')}
                    <span className="rounded-full bg-slate-700 px-1.5 py-0.5 text-[10px] font-black text-white">잠김</span>
                  </button>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-rose-700">{t('tutor.paywall.callLocked')}</p>
                  <button
                    type="button"
                    onClick={() => setPaywallOpen(true)}
                    className="mt-1.5 w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-bold text-rose-700"
                    data-testid="tutor-paywall-open-call"
                  >
                    {t('tutor.paywall.reopen')}
                  </button>
                </div>
              ) : (
                <>
                <button
                  type="button"
                  onClick={() => startCall()}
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
              )
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-bold text-rose-700"
                      data-testid="tutor-call-state"
                    >
                      <span className={cn('h-2 w-2 shrink-0 rounded-full', callState === 'listening' ? 'animate-pulse bg-rose-500' : 'bg-rose-400')} />
                      <span className="truncate">{callStatusText || t('tutor.call.connecting')}</span>
                    </span>
                    {/* ✨ 어느 엔진이 답하는지 — Gemini 실시간 티키타카인지 내장 엔진인지 바로 보이게 */}
                    <span
                      data-testid="tutor-call-engine"
                      data-engine={lastEngine || (gemini.connected ? 'gemini' : 'local')}
                      title={adminMode
                        ? (gemini.connected
                          ? t('tutor.gemini.connected', { model: gemini.model || GEMINI_MODEL })
                          : t('tutor.engineLocal'))
                        : t('tutor.engineShort')}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-1 text-[10px] font-bold',
                        (lastEngine || (gemini.connected ? 'gemini' : 'local')) === 'gemini'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-white text-slate-500 ring-1 ring-inset ring-slate-200',
                      )}
                    >
                      {(lastEngine || (gemini.connected ? 'gemini' : 'local')) === 'gemini'
                        ? t('tutor.call.engineGemini')
                        : t('tutor.call.engineLocal')}
                    </span>
                  </div>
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

                {/* ⏱ 남은 시간 — 관리자가 정한 제한 시간(기본 5분) */}
                {remainingSec !== null && (
                  <div
                    data-testid="tutor-call-timer"
                    data-remaining={remainingSec}
                    className={cn(
                      'flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[12px] font-black tabular-nums',
                      remainingSec <= 30
                        ? 'animate-pulse bg-rose-600 text-white'
                        : 'bg-white text-rose-700 ring-1 ring-inset ring-rose-200',
                    )}
                  >
                    <Timer className="h-3.5 w-3.5" /> ⏱ 남은 시간 {mmss(remainingSec)}
                    <span className="text-[9.5px] font-bold opacity-70">/ {callLimitMin}분</span>
                  </div>
                )}

                <label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={callTip}
                    onChange={(e) => setCallTip(e.target.checked)}
                    className="h-3 w-3 accent-rose-600"
                    data-testid="tutor-call-tip-toggle"
                  />
                  한국어 교정 설명도 소리로 듣기 (기본: 영어만)
                </label>
                <label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={callRecOn}
                    onChange={(e) => setCallRecOn(e.target.checked)}
                    className="h-3 w-3 accent-rose-600"
                    data-testid="tutor-call-rec-toggle"
                  />
                  🎙 내 목소리 녹음 (이 기기에만 저장)
                </label>
              </div>
            )}
          </div>

          {timeUpNotice && !callActive && (
            <p
              data-testid="tutor-call-timeup"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-rose-700"
            >
              ⏱ {timeUpNotice}
            </p>
          )}

          {!callActive && lastReplay?.turns?.length > 0 && (
            <button
              type="button"
              onClick={() => setReplayOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-white px-3 py-2 text-[11.5px] font-bold text-primary transition hover:border-secondary/50 hover:bg-secondary/5"
              data-testid="tutor-call-replay-open"
            >
              <History className="h-3.5 w-3.5 text-secondary" /> ▶ 다시 보기/듣기 (방금 통화 {lastReplay.turns.length}턴)
            </button>
          )}

          {/* 🧠 지난 대화 기억 — 이 기기에 저장된 최근 5줄(이름·취미·계획·자주 틀린 표현) */}
          {memory.memos?.length > 0 && (
            <div className="rounded-2xl border border-secondary/25 bg-secondary/[0.04] p-3" data-testid="tutor-memory-card">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                  <Brain className="h-3.5 w-3.5 text-secondary" /> {t('tutor.memory.title')}
                </p>
                <button
                  type="button"
                  onClick={clearMemory}
                  data-testid="tutor-memory-clear"
                  className="text-[10px] font-semibold text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-rose-600"
                >
                  {t('tutor.memory.clear')}
                </button>
              </div>
              <ul className="space-y-0.5">
                {memory.memos.map((line) => (
                  <li key={line} className="text-[11px] leading-relaxed text-primary/75" data-testid="tutor-memory-line">
                    · {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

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

          {/* 예약 전화 — 시간을 정하면 Ava 가 먼저 전화한다 (0원 구조) */}
          <ScheduledCallCard
            assignment={assignment}
            adminMode={adminMode}
            assignLoading={assignLoading}
            callMinutes={callMinutes}
          />

          {/* 엔진 상태 — 사실대로 표시 */}
          <div className="rounded-2xl border border-border bg-muted/40 p-3" data-testid="tutor-engine-status">
            <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-primary/80">
              {gemini.connected ? <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" /> : <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />}
              {/* 모델명·API 키 마스킹은 관리자 설정 화면에서만 — 일반 화면에는 노출하지 않는다 */}
              {gemini.connected
                ? (adminMode
                  ? t('tutor.gemini.connected', { model: gemini.model || GEMINI_MODEL })
                  : t('tutor.engineConnected'))
                : t('tutor.engineLocal')}
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              {gemini.connected
                ? (adminMode
                  ? t('tutor.gemini.detailConnected', { key: maskApiKey(gemini.api_key), n: GEMINI_FREE_QUOTA.requests_per_day })
                  : t('tutor.engineDetail'))
                : t('tutor.engineDetail')}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
              {paidAccess
                ? '관리자 배정 회원은 체험 횟수 제한 없이 대화해요.'
                : trialOver
                  ? t('tutor.trial.engineNote')
                  : t('tutor.trial.engineNoteLeft', { n: trialRemaining })}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {/* Gemini 키 설정은 관리자만 — 일반 사용자 화면에는 키·모델명을 보여 주지 않는다 */}
              {adminMode ? (
                <button
                  type="button"
                  onClick={() => { setKeyOpen(true); setKeyResult(null); }}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-secondary underline decoration-secondary/30 underline-offset-2"
                  data-testid="tutor-open-key"
                >
                  <KeyRound className="h-3 w-3" /> {t('tutor.gemini.keyBtn')}
                </button>
              ) : null}
              {lastEngine === 'gemini' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-secondary">
                  <PlugZap className="h-3 w-3" /> {t('tutor.gemini.lastGemini')}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
              <span
                data-testid="tutor-voice-engine"
                data-engine={voiceEngine}
                className="rounded-full bg-white px-2 py-0.5 text-primary/70"
                title={voiceSupported ? '' : t('tutor.ttsUnsupported')}
              >
                {voiceEngine === 'browser' ? t('tutor.voiceBrowser') : t('tutor.voiceStudio')}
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
        <div className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-border bg-white shadow-sm">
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
                onReplayCorrection={replayCorrection}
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
            {engineNotice && (
              <p className="mb-2 flex items-start gap-1 rounded-lg bg-primary/5 px-2.5 py-1.5 text-[11px] text-primary/80" data-testid="tutor-engine-notice">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-secondary" /> {engineNotice}
              </p>
            )}
            {trialOver && (
              <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5" data-testid="tutor-paywall-card">
                <p className="flex items-start gap-1.5 text-[12px] font-bold leading-snug text-rose-700">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t('tutor.paywall.title')}
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-rose-700/90">{t('tutor.paywall.body')}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-rose-700/70">{t('tutor.paywall.note')}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('tutor.paywall.mailSubject'))}&body=${encodeURIComponent(t('tutor.paywall.mailBody'))}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-700"
                    data-testid="tutor-paywall-mail"
                  >
                    <Mail className="h-3.5 w-3.5" /> {t('tutor.paywall.cta')}
                  </a>
                  <button
                    type="button"
                    onClick={() => setPaywallOpen(true)}
                    className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700"
                    data-testid="tutor-paywall-reopen"
                  >
                    {t('tutor.paywall.reopen')}
                  </button>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                disabled={callActive || trialOver}
                title={trialOver ? t('tutor.paywall.badge') : callActive ? t('tutor.call.inCall') : micSupported ? t('tutor.speak') : t('tutor.micUnsupported')}
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition',
                  listening ? 'border-rose-300 bg-rose-600 text-white' : 'border-border bg-white text-primary hover:border-secondary/50',
                  (callActive || trialOver) && 'cursor-not-allowed opacity-40'
                )}
                aria-label={t('tutor.speak')}
                data-testid="tutor-mic"
              >
                {trialOver ? <Lock className="h-4 w-4" /> : listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={trialOver}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={trialOver ? t('tutor.paywall.inputLocked') : listening ? t('tutor.input.listeningPh') : t('tutor.input.ph')}
                className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-white px-3 text-sm text-primary outline-none transition focus:border-secondary/60 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                data-testid="tutor-input"
                aria-label={t('tutor.input.ph')}
              />
              <button
                type="button"
                onClick={() => send()}
                disabled={!input.trim() || busy || trialOver}
                className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-primary px-3 text-[12px] font-bold text-white transition hover:bg-primary/90 disabled:opacity-40"
                data-testid="tutor-send"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{t('tutor.send')}</span>
              </button>
            </div>
            {/* 💡 말하기 추천 힌트 3개 — 초보자가 말문이 막혀도 바로 따라 읽거나 눌러 보낼 수 있다 */}
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setHintOpen((v) => !v)}
                disabled={trialOver}
                aria-expanded={hintOpen}
                data-testid="tutor-hint-toggle"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40',
                  hintOpen
                    ? 'border-amber-400 bg-amber-100 text-amber-900'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                )}
              >
                <Lightbulb className="h-3.5 w-3.5" /> {t('tutor.hintToggle')}
                <ChevronRight className={cn('h-3 w-3 transition-transform', hintOpen && 'rotate-90')} />
              </button>
              {hintOpen && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2" data-testid="tutor-hint-panel" ref={hintPanelRef}>
                  <p className="mb-1.5 text-[10px] font-bold text-amber-800/80">
                    {t('tutor.hintTitle')} · {t('tutor.hintTap')}
                  </p>
                  <ul className="space-y-1.5">
                    {hints.map((hint, i) => (
                      <li key={hint.en} className="flex items-stretch gap-1.5" data-testid="tutor-hint-item">
                        <button
                          type="button"
                          onClick={() => speak(hint.en, `hint-${i}`)}
                          aria-label={t('tutor.hintRead')}
                          title={t('tutor.hintRead')}
                          data-testid="tutor-hint-speak"
                          className={cn(
                            'flex w-8 shrink-0 items-center justify-center rounded-lg border transition',
                            playingId === `hint-${i}`
                              ? 'border-amber-400 bg-amber-100 text-amber-900'
                              : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-100'
                          )}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => send(hint.en)}
                          disabled={busy}
                          data-testid="tutor-hint-item-send"
                          className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-left transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                        >
                          <span className="block text-[12px] font-semibold leading-snug text-primary">{hint.en}</span>
                          {isKo && hint.ko && (
                            <span className="mt-0.5 block text-[10px] leading-snug text-muted-foreground">{hint.ko}</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
              <Wand2 className="h-3 w-3" /> {t('tutor.hint')}
              {listening && <span className="ml-1 font-semibold text-rose-500">● REC</span>}
            </p>
          </div>
        </div>
      </div>

      {/* 🎥 화상통화 스테이지 — 통화 중에는 선생님 아바타가 화면 가득, 입 모양은 실제 음성으로 움직인다 */}
      <VideoCallStage
        open={callActive && callStageOpen}
        onEnd={endCall}
        onMinimize={() => setCallStageOpen(false)}
        avatar={(
          <TutorAvatarStage
            speaking={speaking}
            listening={avatarListening}
            thinking={busy || callState === 'thinking'}
            energyRef={energyRef}
            primaryColor="#00c78a"
            name="Ava"
            labels={avatarLabels}
            minimal
            className="h-full w-full rounded-3xl"
          />
        )}
        name="Ava"
        subtitle={t('tutor.avatar.sub')}
        energyRef={energyRef}
        speaking={speaking}
        listening={avatarListening}
        thinking={busy || callState === 'thinking'}
        seconds={callElapsed}
        limitSeconds={remainingSec !== null ? callLimitMin * 60 : 0}
        engine={(lastEngine || (gemini.connected ? 'gemini' : 'local')) === 'gemini' ? 'gemini' : 'local'}
        engineLabel={t('tutor.call.engineGemini')}
        localEngineLabel={t('tutor.call.engineLocal')}
        caption={speakLine.en}
        captionKo={speakLine.ko || callCaptionKo}
        heard={callHeard}
        micOn={micSupported}
        micLabel={micSupported ? t('tutor.micOn') : t('tutor.call.unsupported')}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((v) => !v)}
        onSendHeard={sendHeardNow}
        onSendHeardText={sendHeardText}
        onHoldStart={startHoldToTalk}
        onHoldEnd={endHoldToTalk}
        holdLabel="🎙️ 꾹 누르고 말하기"
        holdDisabled={speaking || busy || callState === 'speaking' || callState === 'thinking'}
        recLang={recLang}
        onToggleRecLang={toggleRecLang}
        turns={stats.turns}
        labels={callLabels}
      />

      {/* 통화 대본 다시 보기/듣기 — 방금 통화(이 기기) */}
      <CallReplayModal
        open={replayOpen}
        onOpenChange={setReplayOpen}
        replay={lastReplay}
        title="▶ 다시 보기/듣기 — 방금 통화"
        audioUrl={callAudioUrl}
      />

      {/* Gemini 키 설정 */}
      <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-secondary" /> {t('tutor.gemini.dialogTitle')}
            </DialogTitle>
            <DialogDescription className="text-[12px] leading-relaxed">
              {t('tutor.gemini.dialogDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm text-slate-600">
            <p
              className={cn(
                'rounded-lg px-3 py-2 text-[12px] font-medium',
                gemini.connected ? 'bg-secondary/10 text-primary' : 'bg-muted text-muted-foreground'
              )}
              data-testid="tutor-key-state"
            >
              {gemini.connected
                ? t('tutor.gemini.connectedState', { model: gemini.model || GEMINI_MODEL, key: maskApiKey(gemini.api_key), src: gemini.source === 'firestore' ? t('tutor.gemini.srcRemote') : t('tutor.gemini.srcLocal') })
                : t('tutor.gemini.noKey')}
            </p>

            <div>
              <label className="text-[11px] font-semibold text-primary" htmlFor="gemini-key-input">
                {t('tutor.gemini.keyLabel')}
              </label>
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  id="gemini-key-input"
                  type={keyReveal ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={(e) => { setKeyDraft(e.target.value); setKeyResult(null); }}
                  placeholder={gemini.connected ? t('tutor.gemini.keyPhReplace') : t('tutor.gemini.keyPh')}
                  autoComplete="off"
                  spellCheck={false}
                  data-testid="tutor-key-input"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-white px-2.5 font-mono text-[12px] text-primary outline-none focus:border-secondary/60"
                />
                <button
                  type="button"
                  onClick={() => setKeyReveal((v) => !v)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-primary/60"
                  aria-label={keyReveal ? t('tutor.gemini.hide') : t('tutor.gemini.show')}
                >
                  {keyReveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                {t('tutor.gemini.getKey')}
                <a href={GEMINI_STUDIO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-secondary underline underline-offset-2">
                  aistudio.google.com/apikey <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTestKey}
                disabled={keyBusy}
                data-testid="tutor-key-test"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-primary hover:border-secondary/50 disabled:opacity-40"
              >
                {keyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />} {t('tutor.gemini.test')}
              </button>
              <button
                type="button"
                onClick={handleSaveKey}
                disabled={keyBusy || !keyDraft.trim()}
                data-testid="tutor-key-save"
                className="rounded-lg bg-secondary px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-40"
              >
                {t('tutor.gemini.save')}
              </button>
              {gemini.connected && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  disabled={keyBusy}
                  data-testid="tutor-key-clear"
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11.5px] font-bold text-rose-600 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {t('tutor.gemini.clear')}
                </button>
              )}
            </div>

            {keyResult && (
              <p
                className={cn('rounded-lg px-3 py-2 text-[11px] leading-relaxed', keyResult.ok ? 'bg-secondary/10 text-primary' : 'bg-rose-50 text-rose-700')}
                data-testid="tutor-key-result"
              >
                {keyResult.message}
              </p>
            )}

            <ul className="space-y-1 rounded-lg bg-muted px-3 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
              <li>· {t('tutor.gemini.noteBundle')}</li>
              <li>· {t('tutor.gemini.noteQuota', { n: GEMINI_FREE_QUOTA.requests_per_day })}</li>
              <li>· {t('tutor.gemini.noteExposure')}</li>
              <li>· {t('tutor.gemini.noteTrial', { n: GUEST_TRIAL_LIMIT })}</li>
            </ul>
          </div>
        </DialogContent>
      </Dialog>

      {/* 무료 체험 소진 → 유료 이용권 안내 */}
      <Dialog open={paywallOpen} onOpenChange={setPaywallOpen}>
        <DialogContent className="sm:max-w-md" data-testid="tutor-paywall-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-rose-700">
              <Lock className="h-4 w-4" /> {t('tutor.paywall.title')}
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-relaxed text-slate-600">
              {t('tutor.paywall.body')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-lg bg-muted px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground">
              {t('tutor.paywall.note')}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('tutor.paywall.mailSubject'))}&body=${encodeURIComponent(t('tutor.paywall.mailBody'))}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-[12px] font-bold text-white transition hover:bg-rose-700"
                data-testid="tutor-paywall-dialog-mail"
              >
                <Mail className="h-3.5 w-3.5" /> {t('tutor.paywall.cta')}
              </a>
              <button
                type="button"
                onClick={() => setPaywallOpen(false)}
                className="rounded-lg border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary"
                data-testid="tutor-paywall-close"
              >
                {t('tutor.paywall.close')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─────────────────────────── 메시지 / 교정 카드 ─────────────────────────── */

function ChatMessage({ message, playing, onSpeak, onChip, onReplayCorrection, isKo, t }) {
  if (message.role === 'student') {
    return (
      <div className="flex justify-end" data-testid="tutor-msg-student">
        <div className="w-full max-w-[94%] space-y-1.5">
          <div className="ml-auto w-fit max-w-full rounded-2xl rounded-tr-md bg-primary px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
            {message.text}
          </div>
          {message.correction && (
            <CorrectionCard
              correction={message.correction}
              original={message.text}
              playing={playing}
              t={t}
              onReplay={(sentence, slow) => onReplayCorrection?.(sentence, slow, message.id)}
            />
          )}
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

function CorrectionCard({ correction, original, playing, t, onReplay }) {
  const corrected = String(correction?.corrected || '').trim();
  if (!corrected) return null;
  const said = String(original || correction?.original || '').trim();
  /* 💡 쉬운 이유 — 어려운 문법 용어(동사원형·과거분사·조동사…)는 건너뛰고 아주 쉬운 한 줄만 보여 준다 */
  const reason = easyReasonOf(correction, t('tutor.correction.fallback'));
  return (
    <div className="rounded-2xl border-2 border-secondary bg-white px-3 py-2.5 text-left shadow-sm" data-testid="tutor-correction">
      {said && (
        <p className="text-[11.5px] font-semibold text-rose-500" data-testid="tutor-correction-wrong">
          ❌ {t('tutor.correction.wrong')}: <span className="line-through decoration-rose-400">{said}</span>
        </p>
      )}
      <p className="mt-1 text-[11px] font-extrabold text-secondary" data-testid="tutor-correction-label">
        ✅ {t('tutor.correction.correct')}:
      </p>
      <p className="break-keep text-[18px] font-extrabold leading-snug text-primary" data-testid="tutor-correction-sentence" lang="en">
        {corrected}
      </p>
      {reason && (
        <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[12px] font-semibold leading-snug text-amber-800" data-testid="tutor-correction-reason">
          💡 {t('tutor.correction.reason')}: {reason}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onReplay?.(corrected, false)}
          data-testid="tutor-correction-replay"
          className={cn(
            'inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[12px] font-extrabold transition',
            playing ? 'bg-secondary text-white' : 'bg-secondary/10 text-secondary hover:bg-secondary/20'
          )}
        >
          <Volume2 className="h-3.5 w-3.5" /> {t('tutor.correction.replay')}
        </button>
        <button
          type="button"
          onClick={() => onReplay?.(corrected, true)}
          data-testid="tutor-correction-slow"
          className="inline-flex items-center gap-1 rounded-xl border border-secondary/40 bg-white px-2.5 py-1.5 text-[12px] font-extrabold text-secondary transition hover:bg-secondary/10"
        >
          🐢 {t('tutor.correction.slow')}
        </button>
      </div>
    </div>
  );
}
