import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Check, Copy, DoorOpen, KeyRound, Loader2,
  Lock, LogOut, Play, Radio, RotateCcw, Timer, Trophy, Users, User, Wifi, Crown,
  AlertCircle, Compass, MessageCircle, BookOpen, ChevronRight, Sparkles,
} from 'lucide-react';
import {
  ESCAPE_COURSES, buildEscapeLevel, canWalk, stepOf, doorAt, dirFromKey,
  formatEscapeClock, formatEscapeKorean, nextStepToward, shortestPath,
} from '@/lib/escapeMaze';
import { buildEscapeDeck, deckSizeFor, drawEscapeReplacement, deckQuestionIds } from '@/lib/escapeQuiz';
import { ESCAPE_QUESTION_BANK } from '@/lib/escapeQuestionBank';
import { ESCAPE_MISSION_TOTAL } from '@/lib/escapeMissionBank';
import {
  MISSION_BOSS, MISSION_CHOICE, MISSION_ORDER, MISSION_TYPING,
  bossProgress, isMissionCorrect, missionSeconds,
} from '@/lib/escapeMissions';
import {
  ESCAPE_MAX_PLAYERS, createEscapeRoom, finishEscapePlayer, getEscapePid,
  getEscapeRoom, joinEscapeRoom, leaveEscapeRoom, sortEscapePlayers, startEscapeRoom,
  updateEscapeProgress, isRealtimeAvailable, normalizeEscapeCode,
  saveEscapeProgress, loadEscapeProgress, clearEscapeProgress,
  saveSoloEscape, loadSoloEscape, clearSoloEscape,
} from '@/lib/escapeRooms';
import EscapeMazeCanvas from '@/components/escape/EscapeMazeCanvas';
import UsageGuideButton from '@/components/help/UsageGuide';
import { recordEscapeClear } from '@/lib/escapeRanking';
import { recordWrongAnswers } from '@/lib/wrongAnswerNotebook';
import { fireEscapeConfetti } from '@/lib/confetti';
import { useI18n } from '@/lib/i18n';
import { useTypingFocusGate } from '@/lib/typingFocus';
import { useEscapeFocusMode } from '@/lib/escapeFocus';
import { cn } from '@/lib/utils';
import { trackLiveActivity } from '@/lib/liveActivityTracker';

const SCORE_CORRECT = 100;
const SCORE_WRONG = -25;
const WRONG_LOCK_MS = 1500; // 오답 시 문 잠금 1.5초 — 오답 피드백 창이 닫히는 시간과 같게 맞춰 바로 다시 도전할 수 있다
/* 친구들과의 팀 대결(2:2 · 3:3)·방 만들기·중계는 배틀링고 방탈출 대회에서 한다.
   영고 안에서는 혼자 테스트(솔로 연습)만 기본 흐름으로 두고, 대결은 이 링크로 넘긴다. */
const BATTLELINGO_ESCAPE_URL = 'https://henry88587113-tech.github.io/battlelingo-app/escape';
const BEST_KEY = 'younggo_escape_best_v1';
const NAME_KEY = 'younggo_escape_name_v1';

/** 내 닉네임 — 대기실을 새로고침해도 '학생'으로 바뀌지 않도록 브라우저에 남긴다. */
function loadEscapeName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
}
function saveEscapeName(name) {
  try {
    const v = String(name || '').trim().slice(0, 16);
    if (v) localStorage.setItem(NAME_KEY, v);
  } catch (e) { /* 저장소를 못 써도 게임은 된다 */ }
}

function loadBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function saveBest(level, ms) {
  try {
    const best = loadBest();
    if (!best[level] || ms < best[level]) {
      best[level] = ms;
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
      return true;
    }
  } catch (e) { /* noop */ }
  return false;
}
function buzz() {
  try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) { /* noop */ }
}
function isAuthError(e) {
  const text = `${e?.code || ''} ${e?.message || ''}`;
  return /auth_required|permission|insufficient|unauthenticated/i.test(text);
}

function levelKey(id) {
  return { 초등: 'elementary', 중등: 'middle', 고등: 'high', 수능: 'suneung' }[id] || 'middle';
}

export default function EscapePage() {
  const { t } = useI18n();
  const myPid = useMemo(() => getEscapePid(), []);

  const initialCode = useMemo(() => {
    const raw = String(window.location.hash || '');
    const m = raw.match(/[?&]room=([A-Za-z0-9]{4,8})/);
    return m ? normalizeEscapeCode(m[1]) : '';
  }, []);

  const [screen, setScreen] = useState('setup');
  // 게임 집중 모드(2026-12-28) — 플레이 중에는 사이트 헤더·플로팅 버튼을 덮고 화면을 딱 고정한다.
  // 나가기·결과 화면으로 가면 html.esc-focus 가 풀리며 원래 스크롤까지 복구된다.
  useEscapeFocusMode(screen === 'play');
  const screenRef = useRef('setup');
  const [mode, setMode] = useState(initialCode ? 'duel' : 'solo');
  const [level, setLevel] = useState('중등');
  const [nickname, setNickname] = useState(() => loadEscapeName());
  const [capacity, setCapacity] = useState(30);
  const [joinCode, setJoinCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState('');
  const [best, setBest] = useState(() => loadBest());
  const [realtime, setRealtime] = useState(null);

  const [room, setRoom] = useState(null);
  const roomRef = useRef(null);
  const roomLevelRef = useRef(null);
  const [roomLevel, setRoomLevel] = useState(null);
  const [deck, setDeck] = useState([]);
  const deckRef = useRef([]);

  const [pos, setPos] = useState({ x: 0, y: 0 });
  const posRef = useRef({ x: 0, y: 0 });
  const [openIds, setOpenIds] = useState([]);
  const openRef = useRef(new Set());
  const [doorsDone, setDoorsDone] = useState(0);
  const doorsRef = useRef(0);
  const [correct, setCorrect] = useState(0);
  const correctRef = useRef(0);
  const [wrong, setWrong] = useState(0);
  const wrongRef = useRef(0);
  const [quiz, setQuiz] = useState(null);
  const quizRef = useRef(null);
  const [cooldowns, setCooldowns] = useState({});
  const cooldownRef = useRef({});
  const [wrongFlash, setWrongFlash] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [startAt, setStartAt] = useState(0);
  const startRef = useRef(0);
  const [finished, setFinished] = useState(null);
  const finishedRef = useRef(null);
  const [rankSaved, setRankSaved] = useState(false); // 로그인 사용자의 완주가 🔑 방탈랭킹에 저장됨
  const [showRank, setShowRank] = useState(false);
  // 이번 판에서 푼 문제 기록 — 결과 화면 '오답지'(틀린 문제·맞힌 문제)에 그대로 쓴다.
  const [answerLog, setAnswerLog] = useState([]);
  const answerLogRef = useRef([]);
  const [reviewTab, setReviewTab] = useState('wrong');
  // 대결방(실시간 방)에서 한 번 나온 문제 id — 재도전 때 같은 문제가 다시 나오지 않게 한다.
  const usedIdsRef = useRef(new Set());
  const [canvasSize, setCanvasSize] = useState(320);
  const canvasWrapRef = useRef(null);
  const lastStepRef = useRef(0);
  const lastSyncRef = useRef(0);
  const lastSigRef = useRef('');

  const deckLevel = roomLevel || level;
  const totalDoors = roomLevel?.doorTotal ?? 0;
  // 미로 미리보기 — 예전에는 화면을 그릴 때마다 buildEscapeLevel() 로 새 미로 객체를 만들어
  // 타이머(150ms)가 화면을 다시 그릴 때마다 캔버스가 새 미로로 판단하고 width 를 다시 잡았다(깜박임 원인).
  // 같은 레벨이면 같은 객체를 계속 쓰도록 메모한다.
  const previewLevel = useMemo(() => buildEscapeLevel(level, 1), [level]);

  useEffect(() => { screenRef.current = screen; }, [screen]);
  // 키보드 핸들러가 최신 화면 상태를 동기적으로 읽는 ref (effect 재등록 전 공백 제거)
  const liveStateRef = useRef({ screen, quiz });
  liveStateRef.current = { screen, quiz };
  useEffect(() => { saveEscapeName(nickname); }, [nickname]);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { deckRef.current = deck; }, [deck]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  useEffect(() => {
    let alive = true;
    const check = () => isRealtimeAvailable().then((ok) => { if (alive) setRealtime(ok); });
    check();
    // 5분에 한 번만 확인하면, 앱을 켜자마자 초대 링크로 들어온 학생이 '서버 연결 중' 상태로
    // 최대 5분을 기다리게 된다 — 15초마다 다시 확인하고, 시작을 누를 때도 한 번 더 확인한다.
    const tm = setInterval(check, 15000);
    return () => { alive = false; clearInterval(tm); };
  }, []);

  /** 서버 연결이 아직 확정되지 않았으면 지금 다시 확인한다 (방 만들기·입장 버튼에서) */
  const ensureRealtime = useCallback(async () => {
    if (realtime === true) return true;
    const ok = await isRealtimeAvailable();
    setRealtime(ok);
    return ok;
  }, [realtime]);

  useEffect(() => {
    if (screen !== 'play') return undefined;
    const tm = setInterval(() => setNow(Date.now()), 150);
    return () => clearInterval(tm);
  }, [screen]);

  /* 다른 참가자의 실시간 위치 — 미로 위에 다른 색 마커 + 닉네임으로 그린다 (내 진행도·위치와 섞이지 않는다) */
  const [peers, setPeers] = useState([]);
  const peersListRef = useRef([]);
  useEffect(() => {
    const list = (room?.players || [])
      .filter((p) => !p.left && p.pid !== myPid)
      .map((p) => ({
        pid: p.pid,
        name: p.name,
        px: Number(p.px) || 0,
        py: Number(p.py) || 0,
        escaped: Number(p.escaped_ms) > 0,
      }));
    peersListRef.current = list;
    setPeers(list);
  }, [room, myPid]);

  useEffect(() => {
    if (screen !== 'play') return undefined;
    // 풀스크린 무대(esc-stage) 안에서 미로가 차지할 수 있는 실제 높이를 잰다 —
    // 가상 키보드가 올라오면 visualViewport 가 줄고 무대도 함께 줄어 다시 잰다.
    const measure = () => {
      const el = canvasWrapRef.current;
      const w = el?.clientWidth || 320;
      const h = el?.clientHeight || Math.max(240, (window.visualViewport?.height || window.innerHeight || 800) - 260);
      setCanvasSize(Math.floor(Math.max(168, Math.min(460, Math.min(w - 4, h - 4)))));
    };
    measure();
    const tm = setTimeout(measure, 250);
    window.addEventListener('resize', measure);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && canvasWrapRef.current) {
      ro = new ResizeObserver(measure);
      ro.observe(canvasWrapRef.current);
    }
    return () => {
      window.removeEventListener('resize', measure);
      clearTimeout(tm);
      if (ro) ro.disconnect();
    };
  }, [screen]);

  /* 시간이 지나면 사라져야 하는 안내(문 잠금) — 같은 문구일 때만 스스로 지운다. */
  const noticeTimerRef = useRef(0);
  const flashNotice = useCallback((text, ms = 0) => {
    setNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = 0;
    if (ms > 0) {
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice((cur) => (cur === text ? '' : cur));
        noticeTimerRef.current = 0;
      }, ms);
    }
  }, []);
  useEffect(() => () => { if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current); }, []);

  const score = Math.max(0, correct * SCORE_CORRECT + wrong * SCORE_WRONG);
  const countdownLeft = startAt ? startAt - now : 0;
  const frozen = screen === 'play' && countdownLeft > 0;
  const elapsedMs = startAt ? Math.max(0, (finished ? startAt + finished.ms : now) - startAt) : 0;

  /* ───────────── 판 준비 ───────────── */

  const beginPlay = useCallback((levelObj, deckQuestions, startLocal) => {
    setRoomLevel(levelObj);
    deckRef.current = deckQuestions;
    setDeck(deckQuestions);
    posRef.current = levelObj.start;
    setPos(levelObj.start);
    openRef.current = new Set();
    setOpenIds([]);
    doorsRef.current = 0;
    setDoorsDone(0);
    correctRef.current = 0;
    setCorrect(0);
    wrongRef.current = 0;
    setWrong(0);
    cooldownRef.current = {};
    setCooldowns({});
    finishedRef.current = null;
    setFinished(null);
    setRankSaved(false);
    quizRef.current = null;
    setQuiz(null);
    answerLogRef.current = [];
    setAnswerLog([]);
    setReviewTab('wrong');
    usedIdsRef.current = new Set(deckQuestionIds(deckQuestions || []));
    lastSyncRef.current = 0;
    lastSigRef.current = '';
    startRef.current = startLocal;
    setStartAt(startLocal);
    setNow(Date.now());
    setNotice('');
    setShowRank(false);
    setScreen('play');
  }, []);

  /* 게임 중 새로고침 — 방에 저장된 내 진행도(없으면 기기에 남긴 백업)로 그 자리에서 이어 간다. */
  const resumePlay = useCallback((levelObj, deckQuestions, startLocal, saved) => {
    setRoomLevel(levelObj);
    deckRef.current = deckQuestions;
    setDeck(deckQuestions);
    const open = Array.isArray(saved?.open)
      ? saved.open.filter((id) => (levelObj.doors || []).some((d) => d.id === id))
      : [];
    openRef.current = new Set(open);
    setOpenIds([...openRef.current]);
    doorsRef.current = open.length;
    setDoorsDone(open.length);
    correctRef.current = Number(saved?.correct) || 0;
    setCorrect(correctRef.current);
    wrongRef.current = Number(saved?.wrong) || 0;
    setWrong(wrongRef.current);
    cooldownRef.current = {};
    setCooldowns({});
    const inside = (x, y) => Number.isFinite(x) && Number.isFinite(y)
      && x >= 0 && y >= 0 && x < levelObj.cols && y < levelObj.rows;
    const at = inside(Number(saved?.px), Number(saved?.py))
      ? { x: Number(saved.px), y: Number(saved.py) }
      : { ...levelObj.start };
    posRef.current = at;
    setPos(at);
    const ms = Number(saved?.escaped_ms) > 0 ? Number(saved.escaped_ms) : 0;
    finishedRef.current = ms ? { ms } : null;
    setFinished(finishedRef.current);
    quizRef.current = null;
    setQuiz(null);
    const savedLog = Array.isArray(saved?.log) ? saved.log : [];
    answerLogRef.current = savedLog;
    setAnswerLog(savedLog);
    setReviewTab('wrong');
    usedIdsRef.current = new Set(deckQuestionIds(deckQuestions || []));
    lastSyncRef.current = 0;
    lastSigRef.current = '';
    startRef.current = startLocal;
    setStartAt(startLocal);
    setNow(Date.now());
    setNotice('');
    setShowRank(false);
    setScreen(ms ? 'result' : 'play');
  }, []);

  const startSolo = () => {
    const seed = Math.floor(Math.random() * 1e9);
    const levelObj = buildEscapeLevel(level, seed);
    const questions = buildEscapeDeck(level, levelObj.doorTotal, seed);
    clearSoloEscape(); // 새 판을 시작하면 이전에 이어하던 혼자 판은 버린다
    setRoom(null);
    roomRef.current = null;
    setRoomLevel(null);
    beginPlay(levelObj, questions, Date.now());
  };

  /* 혼자 판 새로고침 복원 — 방 코드가 없어도 같은 시드로 미로를 다시 만들어 자리·열린 문·점수·코스를 살린다.
     (뮤즈 재검수 2회차 FAIL: 솔로 1/3·75점 진행 중 F5 하면 설정 화면으로 돌아가 초등→중등으로 초기화) */
  const soloResumeTriedRef = useRef(false);
  useEffect(() => {
    if (soloResumeTriedRef.current) return;
    soloResumeTriedRef.current = true;
    if (initialCode) return; // 방 코드로 들어온 사람은 방 기록으로 복원한다
    const saved = loadSoloEscape();
    if (!saved) return;
    if (!ESCAPE_COURSES.some((course) => course.id === saved.course)) return;
    try {
      const levelObj = buildEscapeLevel(saved.course, Number(saved.seed));
      const deckQuestions = Array.isArray(saved.deck) && saved.deck.length
        ? saved.deck
        : buildEscapeDeck(saved.course, levelObj.doorTotal, Number(saved.seed), { avoidHistory: false });
      setLevel(saved.course);
      resumePlay(levelObj, deckQuestions, Number(saved.start_ms) || Date.now(), saved);
      flashNotice(t('esc.resume.solo'), 6000);
    } catch (e) { /* 복원이 실패하면 평소처럼 설정 화면에서 시작한다 */ }
  }, [initialCode, resumePlay, t, flashNotice]);

  /* 혼자 판 진행 저장 — 새로고침 직전 상태까지 남긴다(방 모드는 방 문서·진행도 백업을 따로 쓴다).
     칸을 옮길 때마다 저장하면 낭비라 0.35초에 한 번만 쓰고, 탭을 닫거나 새로고침할 때(pagehide)는 바로 쓴다. */
  const soloPayloadRef = useRef(null);
  const soloSaveAtRef = useRef(0);
  const soloSaveTimerRef = useRef(0);
  useEffect(() => {
    if (screen !== 'play' && screen !== 'result') return;
    if (roomRef.current?.code) return;
    // 같은 렌더에서 ref 갱신 효과보다 먼저 돌기 때문에 ref 만 보면 첫 저장을 놓친다 → 상태값을 먼저 본다.
    const lvl = roomLevel || roomLevelRef.current;
    if (!lvl?.seed) return;
    const payload = {
      course: lvl.course,
      seed: lvl.seed,
      start_ms: startRef.current,
      px: pos.x,
      py: pos.y,
      open: openIds,
      doors: doorsDone,
      correct,
      wrong,
      escaped_ms: finished?.ms || null,
      deck: deckRef.current,
      // 이번 판 오답지 — 새로고침해도 결과 화면에서 다시 볼 수 있게 함께 남긴다.
      log: answerLogRef.current,
    };
    soloPayloadRef.current = payload;
    const now = Date.now();
    const wait = 350 - (now - soloSaveAtRef.current);
    if (wait <= 0) {
      saveSoloEscape(payload);
      soloSaveAtRef.current = now;
      return;
    }
    if (soloSaveTimerRef.current) return;
    soloSaveTimerRef.current = window.setTimeout(() => {
      soloSaveTimerRef.current = 0;
      if (!soloPayloadRef.current) return;
      saveSoloEscape(soloPayloadRef.current);
      soloSaveAtRef.current = Date.now();
    }, wait);
  }, [screen, roomLevel, pos, openIds, doorsDone, correct, wrong, finished, answerLog]);

  // 탭을 닫거나 새로고침할 때는 미뤄 둔 저장을 바로 내보낸다(마지막 칸까지 남긴다).
  useEffect(() => {
    const flush = () => {
      if (soloSaveTimerRef.current) {
        window.clearTimeout(soloSaveTimerRef.current);
        soloSaveTimerRef.current = 0;
      }
      if (soloPayloadRef.current) saveSoloEscape(soloPayloadRef.current);
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      if (soloSaveTimerRef.current) window.clearTimeout(soloSaveTimerRef.current);
    };
  }, []);

  /* 방 코드를 주소에 남긴다 — 새로고침해도 같은 방으로 다시 들어와 방장 자리·참가자 신원을 잃지 않는다. */
  const syncRoomUrl = useCallback((code) => {
    try {
      // 이 탭이 '두 번째 참가자'(&newPlayer=1)로 열렸다면 그 표시를 주소에서 지우지 않는다 —
      // 지우면 새로고침 뒤 기기 참가자 id 로 바뀌어 방의 내 칸을 못 찾는다.
      const tabPlayer = /[?&]newPlayer=1(&|$)/.test(window.location.hash || '');
      const next = code
        ? `#/escape?room=${normalizeEscapeCode(code)}${tabPlayer ? '&newPlayer=1' : ''}`
        : '#/escape';
      if (window.location.hash !== next) window.history.replaceState(null, '', next);
    } catch (e) { /* 주소를 못 바꿔도 게임은 그대로 된다 */ }
  }, []);

  const createRoom = async (roomMode = mode) => {
    if (!(await ensureRealtime())) {
      setNotice(t('esc.err.realtime'));
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const seed = Math.floor(Math.random() * 1e9);
      const levelObj = buildEscapeLevel(level, seed);
      const cap = roomMode === 'duel' ? 2 : Math.max(2, Math.min(ESCAPE_MAX_PLAYERS, capacity));
      const created = await createEscapeRoom({
        level, capacity: cap, mode: roomMode, name: nickname.trim() || t('esc.defaultName'),
        seed, doorTotal: levelObj.doorTotal, hostPlays: true,
      });
      const questions = buildEscapeDeck(level, levelObj.doorTotal, seed, { avoidHistory: false });
      setRoomLevel(levelObj);
      deckRef.current = questions;
      setDeck(questions);
      setRoom(created);
      roomRef.current = created;
      setScreen('lobby');
      syncRoomUrl(created.code);
    } catch (e) {
      setNotice(isAuthError(e) ? t('esc.err.auth') : (e?.message || t('esc.err.create')));
    }
    setBusy(false);
  };

  const joinRoom = async () => {
    if (!(await ensureRealtime())) {
      setNotice(t('esc.err.realtime'));
      return;
    }
    const code = normalizeEscapeCode(joinCode);
    if (code.length !== 6) {
      setNotice(t('esc.err.code'));
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const res = await joinEscapeRoom(code, nickname.trim() || t('esc.defaultName'));
      if (res?.error === 'not_found') { setNotice(t('esc.err.notFound')); setBusy(false); return; }
      if (res?.error === 'already_started') { setNotice(t('esc.err.started')); setBusy(false); return; }
      if (res?.error === 'full') { setNotice(t('esc.err.full')); setBusy(false); return; }
      const fresh = res.room;
      const levelObj = buildEscapeLevel(fresh.level, fresh.seed);
      const questions = buildEscapeDeck(fresh.level, levelObj.doorTotal, fresh.seed, { avoidHistory: false });
      if (res.rejoined) {
        // 게임 중 새로고침/재입장 — 문·위치·점수를 되살려 그 자리에서 계속한다.
        // ⏱ 출발 시각은 방에 적힌 start_ms + 3초. 단, 새로고침한 화면에서는 카운트다운을 다시 돌리지 않는다.
        //    (예전에는 created_ms 를 '서버-내 시계 차이'로 착각해 빼는 바람에, 방을 만든 지 55초 지난 방을
        //     새로고침하면 55초 카운트다운이 다시 시작되고 경과 시간이 0으로 돌아갔다 — 뮤즈 검수 FAIL)
        const mine = (fresh.players || []).find((p) => p.pid === myPid);
        const backup = loadEscapeProgress(fresh.code, myPid);
        const serverHas = !!mine && ((Number(mine.doors) || 0) > 0 || (mine.open || []).length > 0);
        const saved = serverHas ? mine : (backup || mine || {});
        const startLocal = Math.min(
          (fresh.start_ms || Date.now()) + (fresh.start_delay_ms || 3000),
          Date.now(),
        );
        setLevel(fresh.level);
        setRoom(fresh);
        roomRef.current = fresh;
        syncRoomUrl(fresh.code);
        resumePlay(levelObj, questions, startLocal, saved);
        setBusy(false);
        return;
      }
      setLevel(fresh.level);
      setRoomLevel(levelObj);
      deckRef.current = questions;
      setDeck(questions);
      setRoom(fresh);
      roomRef.current = fresh;
      setScreen('lobby');
      syncRoomUrl(fresh.code);
    } catch (e) {
      setNotice(isAuthError(e) ? t('esc.err.auth') : t('esc.err.join'));
    }
    setBusy(false);
  };

  /* 초대 링크(#/escape?room=CODE)나 새로고침으로 들어오면 방 코드를 다시 누르지 않아도 바로 입장한다. */
  const autoJoinRef = useRef(false);
  useEffect(() => {
    if (!initialCode || initialCode.length !== 6 || realtime !== true || autoJoinRef.current) return;
    autoJoinRef.current = true;
    joinRoom();
  }, [initialCode, realtime]);

  /* 진행도 로컬 백업 — 서버 쓰기가 늦거나 실패해도 새로고침 뒤 내 자리로 돌아오게 한다. */
  useEffect(() => {
    const code = roomRef.current?.code;
    if (!code || screen !== 'play') return;
    saveEscapeProgress(code, myPid, {
      name: nickname,
      px: pos.x, py: pos.y, open: openIds, doors: doorsDone, correct, wrong,
      escaped_ms: finished?.ms || null,
      log: answerLogRef.current,
    });
  }, [screen, pos, openIds, doorsDone, correct, wrong, finished, myPid, nickname]);

  const startRoom = async () => {
    if (!room?.code) return;
    setBusy(true);
    try {
      const res = await startEscapeRoom(room.code);
      if (res?.room) { setRoom(res.room); roomRef.current = res.room; }
      if (res?.error === 'not_enough') setNotice(t('esc.err.minPlayers'));
      else if (res?.error) setNotice(t('esc.err.start'));
    } catch (e) {
      setNotice(isAuthError(e) ? t('esc.err.auth') : t('esc.err.start'));
    }
    setBusy(false);
  };

  const exitToSetup = async () => {
    if (room?.code) {
      // 방장이 나가도 남은 참가자가 있으면 방은 유지하고 방장만 넘긴다(leaveEscapeRoom 이 판단).
      await leaveEscapeRoom(room.code, myPid);
    }
    if (room?.code) clearEscapeProgress(room.code, myPid);
    else clearSoloEscape(); // 혼자 판을 그만두면 이어하기도 지운다
    setRoom(null);
    roomRef.current = null;
    setRoomLevel(null);
    setScreen('setup');
    setNotice('');
    setShowRank(false);
    setJoinCode(''); // 이전에 쓰던 방 코드가 다음 화면에 남지 않게 비운다
    syncRoomUrl('');
  };

  /* ───────────── 방 상태 폴링 ───────────── */

  useEffect(() => {
    const code = room?.code;
    if (!code) return undefined;
    if (!['lobby', 'play', 'result'].includes(screen)) return undefined;
    let stop = false;
    const gap = screen === 'lobby' ? 900 : 2600; // 읽기 요금을 아끼려 대기실은 0.9초
    const tick = async () => {
      try {
        const fresh = await getEscapeRoom(code);
        if (stop) return;
        if (!fresh) {
          setNotice(t('esc.err.roomClosed'));
          setRoom(null);
          roomRef.current = null;
          setJoinCode('');
          setScreen('setup');
          return;
        }
        setRoom(fresh);
        roomRef.current = fresh;
        if (fresh.status === 'playing' && screenRef.current === 'lobby') {
          const levelObj = roomLevelRef.current || buildEscapeLevel(fresh.level, fresh.seed);
          const startBase = fresh.start_ms || Date.now();
          // 3·2·1 은 '내 화면'이 시작을 확인한 순간부터 최대 3초 — 시계 오차로 더 오래 막히지 않게 한다.
          const startLocal = Math.min(
            startBase + (fresh.start_delay_ms || 3000),
            Date.now() + (fresh.start_delay_ms || 3000),
          );
          beginPlay(levelObj, deckRef.current, startLocal);
        }
      } catch (e) { /* 다음 주기에 재시도 */ }
    };
    tick();
    const tm = setInterval(tick, gap);
    return () => { stop = true; clearInterval(tm); };
  }, [room?.code, screen]);

  useEffect(() => { roomLevelRef.current = roomLevel; }, [roomLevel]);

  /* ───────────── 진행도 동기화 ───────────── */

  const pushSnapshot = useCallback((force = false) => {
    const code = roomRef.current?.code;
    if (!code || finishedRef.current) return;
    const sig = `${posRef.current.x},${posRef.current.y},${doorsRef.current},${openRef.current.size},${correctRef.current},${wrongRef.current}`;
    const nowMs = Date.now();
    if (!force && sig === lastSigRef.current && nowMs - lastSyncRef.current < 12000) return;
    if (!force && nowMs - lastSyncRef.current < 2200) return;
    lastSigRef.current = sig;
    lastSyncRef.current = nowMs;
    updateEscapeProgress(code, myPid, {
      doors: doorsRef.current,
      correct: correctRef.current,
      wrong: wrongRef.current,
      score: Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG),
      px: posRef.current.x,
      py: posRef.current.y,
      open: [...openRef.current],
    }).catch(() => {});
  }, [myPid]);

  useEffect(() => {
    if (screen !== 'play' || !roomRef.current?.code) return undefined;
    const tm = setInterval(() => pushSnapshot(false), 900);
    return () => clearInterval(tm);
  }, [screen, pushSnapshot]);

  /* ───────────── 탈출 ───────────── */

  const endRun = useCallback(() => {
    if (finishedRef.current) return;
    const ms = Math.max(0, Date.now() - startRef.current);
    finishedRef.current = { ms };
    setFinished({ ms });
    quizRef.current = null;
    setQuiz(null);
    setScreen('result');
    // 👥 관제탑 「실제 사람 실시간 활동」 — 방탈출 탈출 성공 = 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
    try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ }
    // 탈출 성공 — 문을 열고 빠져나온 순간의 팡파레 (동작 줄이기 사용자는 자동으로 건너뜀)
    fireEscapeConfetti();
    const code = roomRef.current?.code;
    if (code) {
      finishEscapePlayer(code, myPid, {
        doors: doorsRef.current,
        correct: correctRef.current,
        wrong: wrongRef.current,
        score: Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG),
        escaped_ms: Math.round(ms),
        px: posRef.current.x,
        py: posRef.current.y,
        open: [...openRef.current],
      }).catch(() => {});
    } else if (saveBest(roomLevelRef.current?.course || level, ms)) {
      setBest(loadBest());
    }
    // 🔑 방탈랭킹 — 로그인 사용자의 완주만 별도 기록(EscapeRecord)으로 남긴다.
    //    일반 학습 점수(UserProfile.total_score · LearningResult)에는 넣지 않는다.
    const runCourse = roomLevelRef.current?.course || level;
    const runScore = Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG);
    recordEscapeClear({ course: runCourse, ms: Math.round(ms), score: runScore })
      .then((rec) => { if (rec) setRankSaved(true); })
      .catch(() => {});
  }, [level, myPid]);

  /* 탈출구 도달 안전장치 — 어떤 경로로든 내 칸이 출구 칸과 같아지면 반드시 성공 화면으로 넘어간다.
     (마지막 문을 열고 출구 칸으로 들어섰는데 화면이 그대로인 경우를 막는다) */
  useEffect(() => {
    if (screen !== 'play' || quiz) return;
    if (finishedRef.current) return;
    const lvl = roomLevelRef.current;
    if (!lvl) return;
    if (pos.x === lvl.exit.x && pos.y === lvl.exit.y) endRun();
  }, [pos, screen, quiz, endRun]);

  /* ───────────── 문제(잠긴 문) ───────────── */

  const openQuiz = useCallback((door) => {
    // 문 번호(d1·d2…)에 맞는 미션 슬롯을 쓴다 — 앞 문을 건너뛰고 뒤 문에 닿아도 순서가 어긋나지 않는다.
    const doorNo = Number(String(door.id || '').replace(/\D/g, '')) || 1;
    let slotIndex = doorNo - 1;
    if (!deckRef.current[slotIndex]) slotIndex = doorsRef.current;
    if (!deckRef.current[slotIndex]) slotIndex = deckRef.current.length - 1;
    let slot = slotIndex >= 0 ? deckRef.current[slotIndex] : null;
    if (!slot) {
      // 문제 묶음이 비어 있어도 문이 '그냥 안 열리는' 일은 없게 문제은행에서 하나 뽑는다.
      // (정원보다 적게 조기 시작했을 때 문이 안 열린다는 검수 지적의 안전장치)
      const courseId = roomLevelRef.current?.course || '중등';
      const pool = ESCAPE_QUESTION_BANK.filter((q) => q.level === courseId);
      const bank = pool.length ? pool : ESCAPE_QUESTION_BANK;
      const picked = bank[Math.floor(Math.random() * bank.length)];
      slot = picked ? { ...picked, type: MISSION_CHOICE } : null;
      slotIndex = -1;
    }
    if (!slot) return;
    const base = roomLevelRef.current?.meta?.quizSeconds || 60;
    if (slot.type === MISSION_BOSS && Array.isArray(slot.items) && slot.items.length) {
      const first = slot.items[0];
      const seconds = missionSeconds(first.type, base);
      const st = {
        doorId: door.id, boss: true, need: slot.missionSize || slot.items.length,
        streak: 0, step: 0, mission: slot.items, q: first, slotIndex,
        result: '', choice: '', seconds, deadline: Date.now() + seconds * 1000,
      };
      quizRef.current = st;
      setQuiz(st);
      return;
    }
    const seconds = missionSeconds(slot.type, base);
    const st = {
      doorId: door.id, boss: false, need: 1, streak: 0, step: 0, mission: [slot], q: slot, slotIndex,
      result: '', choice: '', seconds, deadline: Date.now() + seconds * 1000,
    };
    quizRef.current = st;
    setQuiz(st);
  }, []);

  const timeoutQuiz = useCallback(() => {
    const st = quizRef.current;
    if (!st || st.result) return;
    quizRef.current = null;
    setQuiz(null);
    cooldownRef.current[st.doorId] = 0;
    setNotice(t('esc.timeout'));
  }, [t]);

  /* 혼자 공부(솔로 연습)에서 오답 창의 [확인]을 눌렀을 때 — 창을 닫고 문 잠금을 바로 풀어 다시 도전하게 한다.
     (대결방은 1.5초 뒤 자동으로 닫히므로 이 경로를 타지 않는다) */
  const confirmStudyWrong = useCallback(() => {
    const st = quizRef.current;
    if (!st || st.result !== 'wrong') return;
    if (cooldownRef.current[st.doorId]) {
      cooldownRef.current[st.doorId] = 0;
      setCooldowns({ ...cooldownRef.current });
    }
    quizRef.current = null;
    setQuiz(null);
  }, []);

  const answerQuiz = useCallback((choice) => {
    const st = quizRef.current;
    if (!st || st.result) return;
    const ok = isMissionCorrect(st.q, choice);
    const streak = ok ? (st.streak || 0) + 1 : 0;
    const inRoom = !!roomRef.current?.code; // 대결방(실시간 방·팀전) = 대회용 · 방 없음 = 혼자 공부
    const q = st.q;
    const myAnswer = Array.isArray(choice) ? choice.join(' ') : String(choice ?? '');

    // 이번 판 오답지 기록 (맞힌 문제·틀린 문제 모두 — 내 답·정답·해설)
    const entry = {
      id: q.id,
      type: q.type || MISSION_CHOICE,
      prompt: q.prompt || '',
      passage: q.passage || '',
      myAnswer,
      answer: q.answer || '',
      why: q.why || '',
      choices: Array.isArray(q.options) ? q.options : [],
      ok,
      at: Date.now(),
    };
    const nextLog = [...answerLogRef.current, entry];
    answerLogRef.current = nextLog;
    setAnswerLog(nextLog);
    // 방탈출에서 틀린 모든 문제는 오답노트(+망각곡선 FSRS)에 바로 저장 — 마이페이지에서 다시 공부
    if (!ok) {
      try {
        recordWrongAnswers('escape', [{
          prompt: entry.prompt,
          userAnswer: myAnswer,
          correct: entry.answer,
          explanation: entry.why,
          choices: entry.choices,
          emoji: '🔑',
        }]);
      } catch (e) { /* 오답노트 저장 실패해도 게임은 계속 */ }
    }

    const nextState = { ...st, result: ok ? 'correct' : 'wrong', choice, streak };
    quizRef.current = nextState;
    setQuiz(nextState);
    if (ok) {
      correctRef.current += 1;
      setCorrect(correctRef.current);
      // 보스 미션 — 아직 남았으면 정답 피드백을 잠깐 보여 준 뒤 다음 미션 문제로 넘어간다(문은 그대로 잠김)
      if (st.boss && streak < st.need) {
        const curStep = st.step || 0;
        const nextStep = curStep + 1;
        const nextQ = st.mission[nextStep];
        if (nextQ) {
          const base = roomLevelRef.current?.meta?.quizSeconds || 60;
          const seconds = missionSeconds(nextQ.type, base);
          // 정답 순간에 다음 문제를 바로 끼워 넣으면 이전 문제의 '정답 표시·해설'(result/choice)이
          // 다음 문제 위에 그대로 겹쳐 답을 미리 알 수 있다(뮤즈 검수) →
          // 피드백 1.1초 동안은 지금 문제를 그대로 두고, 다음 문제로 넘어갈 때
          // 문제·단계·채점 상태·입력값을 한 번에 초기화하고 제한시간을 새로 시작한다.
          setTimeout(() => {
            const cur = quizRef.current;
            if (!cur || cur.doorId !== st.doorId || (cur.step || 0) !== curStep || cur.result !== 'correct') return;
            const next = {
              ...cur, step: nextStep, q: nextQ, seconds,
              result: '', choice: '', deadline: Date.now() + seconds * 1000,
            };
            quizRef.current = next;
            setQuiz(next);
          }, 1100);
          return;
        }
      }
      setTimeout(() => {
        const lvl = roomLevelRef.current;
        openRef.current.add(st.doorId);
        setOpenIds([...openRef.current]);
        doorsRef.current = openRef.current.size;
        setDoorsDone(doorsRef.current);
        quizRef.current = null;
        setQuiz(null);
        const door = lvl?.doors.find((d) => d.id === st.doorId);
        if (door) {
          lastStepRef.current = Date.now();
          posRef.current = { x: door.x, y: door.y };
          setPos({ x: door.x, y: door.y });
          pushSnapshot(true);
          if (door.x === lvl.exit.x && door.y === lvl.exit.y) endRun();
        }
      }, 850);
    } else {
      wrongRef.current += 1;
      setWrong(wrongRef.current);
      setWrongFlash(Date.now());
      buzz();
      pushSnapshot(true);
      if (inRoom) {
        // 대회(실시간 대결방·팀전): 정답 비공개 + 1.5초 뒤 잠금 해제 + 같은 문에 '다른 새 문제'를 준비한다.
        // (정답을 외워 같은 문제를 다시 찍는 것을 막는다)
        const lockUntil = Date.now() + WRONG_LOCK_MS;
        cooldownRef.current[st.doorId] = lockUntil;
        setCooldowns({ ...cooldownRef.current });
        const levelId = roomLevelRef.current?.course || '중등';
        const oldSlot = st.slotIndex >= 0 ? deckRef.current[st.slotIndex] : null;
        if (oldSlot) {
          const nextSlot = drawEscapeReplacement(levelId, oldSlot, usedIdsRef.current);
          if (nextSlot) {
            const nextDeck = [...deckRef.current];
            nextDeck[st.slotIndex] = nextSlot;
            deckRef.current = nextDeck;
            deckQuestionIds([nextSlot]).forEach((id) => usedIdsRef.current.add(id));
            setDeck(nextDeck);
          }
        }
        setTimeout(() => {
          // 오답 피드백 창이 닫히는 순간 문 잠금도 같이 풀린다 — 창이 닫히자마자 바로 다시 도전할 수 있다.
          if (cooldownRef.current[st.doorId] === lockUntil) {
            cooldownRef.current[st.doorId] = 0;
            setCooldowns({ ...cooldownRef.current });
          }
          quizRef.current = null;
          setQuiz(null);
        }, WRONG_LOCK_MS);
      }
      // 혼자 공부(솔로 연습)는 자동으로 닫지 않는다 — 정답·해설을 다 읽고 [확인]을 누를 때까지 유지.
      // [확인]을 누르면 confirmStudyWrong 이 창을 닫고 문 잠금을 즉시 푼다.
    }
  }, [endRun, pushSnapshot]);

  /* 미로·문이 비어 있으면 방에 적힌 (코스, 시드)로 다시 만든다 — 문이 하나도 안 보이는 판 방지 */
  const healLevel = useCallback(() => {
    const cur = roomLevelRef.current;
    if (cur && Array.isArray(cur.doors) && cur.doors.length) return cur;
    const roomNow = roomRef.current;
    if (!roomNow?.code) return cur;
    const rebuilt = buildEscapeLevel(roomNow.level, roomNow.seed);
    roomLevelRef.current = rebuilt;
    setRoomLevel(rebuilt);
    if (!deckRef.current?.length) {
      const freshDeck = buildEscapeDeck(roomNow.level, rebuilt.doorTotal, roomNow.seed, { avoidHistory: false });
      deckRef.current = freshDeck;
      setDeck(freshDeck);
    }
    return rebuilt;
  }, []);

  /* ───────────── 이동 ───────────── */

  const move = useCallback((dir) => {
    if (screenRef.current !== 'play') return;
    if (finishedRef.current || quizRef.current) return;
    if (Date.now() < startRef.current) return;
    if (Date.now() - lastStepRef.current < 85) return;
    const lvl = healLevel();
    if (!lvl) return;
    const cur = posRef.current;
    if (!canWalk(lvl, cur.x, cur.y, dir)) return;
    const nxt = stepOf(cur.x, cur.y, dir);
    const door = doorAt(lvl, nxt.x, nxt.y);
    if (door && !openRef.current.has(door.id)) {
      const until = cooldownRef.current[door.id] || 0;
      if (until > Date.now()) {
        const left = until - Date.now();
        flashNotice(t('esc.lockHint', { s: Math.max(1, Math.ceil(left / 1000)) }), left + 400);
        return;
      }
      lastStepRef.current = Date.now();
      openQuiz(door);
      return;
    }
    lastStepRef.current = Date.now();
    posRef.current = nxt;
    setPos(nxt);
    if (nxt.x === lvl.exit.x && nxt.y === lvl.exit.y) endRun();
  }, [endRun, openQuiz, t, flashNotice, healLevel]);

  /* 입력을 잃지 않는 이동 — 두 번 연속 눌렀을 때 두 번째가 버려지지 않도록 마지막 입력을 잡아 둔다 */
  const pendingDirRef = useRef('');
  const pendingTimerRef = useRef(0);
  const queueMove = useCallback((dir) => {
    const gap = 85;
    const since = Date.now() - lastStepRef.current;
    if (since >= gap) { move(dir); return; }
    pendingDirRef.current = dir;
    if (pendingTimerRef.current) return;
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = 0;
      const dir2 = pendingDirRef.current;
      pendingDirRef.current = '';
      if (dir2) move(dir2);
    }, Math.max(10, gap - since + 4));
  }, [move]);
  useEffect(() => () => { if (pendingTimerRef.current) window.clearTimeout(pendingTimerRef.current); }, []);

  useEffect(() => {
    const onKey = (e) => {
      // ⌨️ 한글 조합 중·입력창에서 글자를 칠 때는 이동 키를 절대 가로채지 않는다
      //    (방탈출 타이핑 문제에서 'at'→'t', 'so'→'o' 처럼 글자가 잘리던 치명 버그)
      if (e.isComposing || e.keyCode === 229) return;
      if (e.defaultPrevented) return;
      const target = e.target;
      const tag = String(target?.tagName || '').toUpperCase();
      const el = typeof document !== 'undefined' ? document.activeElement : null;
      const activeTag = String(el?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || el?.isContentEditable) return;
      const dir = dirFromKey(e.key);
      if (!dir) return;
      // 화면 상태는 ref 로 읽는다 — screen 이 play 로 바뀐 직후 effect 가 다시 붙기 전에
      // 키를 눌러도(시작하자마자 ArrowRight/WASD) 바로 반응해야 하기 때문이다.
      const cur = liveStateRef.current;
      if (cur.screen !== 'play') return;
      if (cur.quiz) return;
      e.preventDefault();// 화살표·스페이스로 화면이 스크롤되지 않게
      queueMove(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queueMove]);

  /* 미로에 포커스를 둔다 — 시작 직후·퀴즈를 닫은 뒤 키보드가 어디에 있든 바로 이동할 수 있게.
     (닉네임 입력창 등에 포커스가 남은 채 시작하면 키 입력이 입력창으로 가로채진다) */
  useEffect(() => {
    if (screen !== 'play' || quiz) return;
    const el = canvasWrapRef.current;
    if (!el) return;
    try {
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      if (active && active !== document.body && active !== el && typeof active.blur === 'function') active.blur();
      el.focus({ preventScroll: true });
    } catch (e) { /* 포커스가 안 돼도 window keydown 이 받는다 */ }
  }, [screen, quiz]);

  /* 조이스틱 */
  const joyRef = useRef({ active: false, timer: null, dir: null });
  const knobRef = useRef(null);
  const padRef = useRef(null);

  const stopJoystick = useCallback(() => {
    joyRef.current.active = false;
    joyRef.current.dir = null;
    if (joyRef.current.timer) clearInterval(joyRef.current.timer);
    joyRef.current.timer = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)';
  }, []);

  const joystickAt = useCallback((clientX, clientY) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = rect.width / 2 - 10;
    const dist = Math.hypot(dx, dy);
    if (dist > max) { dx = (dx / dist) * max; dy = (dy / dist) * max; }
    if (knobRef.current) knobRef.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    if (dist < 12) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
    if (joyRef.current.dir !== dir) {
      joyRef.current.dir = dir;
      queueMove(dir);
      if (joyRef.current.timer) clearInterval(joyRef.current.timer);
      joyRef.current.timer = setInterval(() => queueMove(dir), 150);
    }
  }, [queueMove]);

  const onJoyStart = (e) => {
    e.preventDefault();
    joyRef.current.active = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    joystickAt(e.clientX, e.clientY);
  };
  const onJoyMove = (e) => {
    if (!joyRef.current.active) return;
    e.preventDefault();
    joystickAt(e.clientX, e.clientY);
  };
  const onJoyEnd = (e) => {
    if (e) e.preventDefault();
    stopJoystick();
  };
  useEffect(() => () => stopJoystick(), [stopJoystick]);

  /* 검수용 최소 API */
  useEffect(() => {
    window.younggoEscape = {
      state: () => ({
        screen: screenRef.current,
        pos: { ...posRef.current },
        doors: doorsRef.current,
        total: roomLevelRef.current?.doorTotal ?? 0,
        opened: [...openRef.current],
        correct: correctRef.current,
        wrong: wrongRef.current,
        score: Math.max(0, correctRef.current * SCORE_CORRECT + wrongRef.current * SCORE_WRONG),
        escapedMs: finishedRef.current?.ms ?? null,
        roomCode: roomRef.current?.code || '',
        study: !roomRef.current?.code,
        log: answerLogRef.current.map((it) => ({ id: it.id, type: it.type, prompt: it.prompt, myAnswer: it.myAnswer, answer: it.answer, ok: it.ok })),
        countdownLeft: Math.max(0, startRef.current - Date.now()),
        startAt: startRef.current,
        elapsedMs: startRef.current
          ? Math.max(0, (finishedRef.current ? startRef.current + finishedRef.current.ms : Date.now()) - startRef.current)
          : 0,
        peers: peersListRef.current.map((p) => ({ pid: p.pid, name: p.name, px: p.px, py: p.py })),
        quiz: quizRef.current ? {
          id: quizRef.current.q.id,
          type: quizRef.current.q.type || 'choice',
          level: quizRef.current.q.level,
          prompt: quizRef.current.q.prompt,
          options: quizRef.current.q.options,
          tokens: quizRef.current.q.tokens,
          answer: quizRef.current.q.answer,
          result: quizRef.current.result,
          boss: !!quizRef.current.boss,
          need: quizRef.current.need,
          streak: quizRef.current.streak,
          step: quizRef.current.step,
        } : null,
      }),
      level: () => roomLevelRef.current,
      peers: () => peersListRef.current,
      deck: () => deckRef.current.map((q) => q.id),
      deckTypes: () => deckRef.current.map((q) => (q.type === MISSION_BOSS
        ? { type: MISSION_BOSS, size: q.missionSize, items: q.items.map((it) => it.type) }
        : q.type)),
      move,
      nextStep: (target) => nextStepToward(
        roomLevelRef.current,
        posRef.current,
        target,
        (x, y) => {
          const d = doorAt(roomLevelRef.current, x, y);
          return !!(d && !openRef.current.has(d.id));
        },
      ),
    };
  }, [move]);
  // 검수 API 는 화면이 살아 있는 동안 항상 있어야 한다 — 콜백이 바뀔 때 잠깐 사라지면 검사가 흔들린다.
  useEffect(() => () => { delete window.younggoEscape; }, []);

  /* ───────────── 화면: 대기실 ───────────── */

  if (screen === 'lobby') {
    const players = (room?.players || []).filter((p) => !p.left);
    const cap = room?.capacity || 2;
    const isHost = room?.host_pid === myPid;
    // 2인 방(1:1)이든 여러 명 방이든, 혼자서는 시작하지 않는다 — 최소 2명이 모여야 한다.
    // (혼자 연습은 방을 만들지 않는 "혼자 미로"로 하고, 친구 대결은 코드를 주고받아 2명부터 시작)
    const minPlayers = 2;
    const canStart = players.length >= minPlayers;
    const startHint = !canStart ? (room?.mode === 'duel' ? t('esc.waitForFriend') : t('esc.waitForPlayers')) : '';
    const shareLink = room?.code ? `${window.location.origin}${window.location.pathname}#/escape?room=${room.code}` : '';
    return (
      <Shell>
        <div data-testid="escape-lobby" className="rounded-2xl border border-border bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[13px] font-bold text-primary">
              <Radio className="h-4 w-4 text-secondary" /> {t('esc.lobby')} · {t(`esc.level.${levelKey(room?.level)}`)} · {room?.mode === 'duel' ? t('esc.mode.duel') : t('esc.mode.group')}
            </p>
            <button type="button" onClick={exitToSetup} className="text-[11.5px] font-semibold text-muted-foreground hover:text-primary">
              {t('esc.leave')}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">{t('esc.roomCode')}</p>
              <div className="flex items-center gap-2">
                <p data-testid="escape-room-code" className="font-mono text-[34px] font-black leading-none tracking-[0.12em] text-accent">
                  {room?.code}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(room?.code || ''); setCopied('code'); setTimeout(() => setCopied(''), 1500); } catch (e) { /* noop */ }
                  }}
                  className="rounded-lg bg-muted p-2 text-primary/70 hover:bg-muted/70"
                  aria-label={t('esc.copyCode')}
                >
                  {copied === 'code' ? <Check className="h-4 w-4 text-secondary" /> : <Copy className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  data-testid="escape-copy-link"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(shareLink); setCopied('link'); setTimeout(() => setCopied(''), 1500); } catch (e) { /* noop */ }
                  }}
                  className="rounded-lg bg-muted px-2.5 py-2 text-[11px] font-bold text-primary/70 hover:bg-muted/70"
                >
                  {copied === 'link' ? t('esc.copied') : t('esc.copyLink')}
                </button>
              </div>
            </div>
            <p data-testid="escape-lobby-count" className="rounded-xl bg-muted px-3 py-2 text-[15px] font-black text-primary">
              {t('esc.playersIn', { n: players.length, cap })}
            </p>
          </div>

          <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{t('esc.lobbyHint')}</p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {players.length === 0 ? (
              <span className="rounded-lg bg-muted px-2.5 py-1.5 text-[11.5px] text-muted-foreground">{t('esc.none')}</span>
            ) : players.map((p) => (
              <span key={p.pid} className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1.5 text-[11.5px] font-semibold text-primary">
                {p.pid === room?.host_pid ? <Crown className="h-3 w-3 text-accent" /> : null}
                {p.name}
                {p.pid === myPid ? <span className="text-[10px] font-bold text-secondary">{t('esc.me')}</span> : null}
              </span>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              data-testid="escape-lobby-start"
              disabled={busy || !canStart}
              onClick={startRoom}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-[#163356] px-4 py-3 text-[14px] font-black text-white shadow-lg transition disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> {canStart ? `${t('esc.startNow')} (${players.length})` : startHint || `${t('esc.startNow')} (${players.length})`}
            </button>
          ) : (
            <p className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-muted px-4 py-3 text-[12.5px] font-bold text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {t('esc.waitHost')}
            </p>
          )}
          {notice ? <p className="mt-2 text-center text-[11.5px] font-semibold text-rose-500">{notice}</p> : null}
        </div>
      </Shell>
    );
  }

  /* ───────────── 화면: 플레이 ───────────── */

  if (screen === 'play') {
    const players = sortEscapePlayers((room?.players || []).filter((p) => !p.left).map((p) => (
      p.pid === myPid
        ? {
            ...p,
            doors: Math.max(p.doors || 0, doorsDone),
            score: Math.max(p.score || 0, score),
            escaped_ms: Number.isFinite(p.escaped_ms) && p.escaped_ms > 0 ? p.escaped_ms : (finished?.ms || null),
          }
        : p
    )));
    const myRank = players.findIndex((p) => p.pid === myPid) + 1;
    const cd = Math.max(0, Math.ceil(countdownLeft / 1000));
    // 탈출구 안내 — 남은 칸수와 방향 화살표. 문을 다 열면 더 뚜렷하게 보여 준다.
    const guideLevel = roomLevel || previewLevel;
    const exitPath = shortestPath(guideLevel.cells, guideLevel.cols, guideLevel.rows, pos, guideLevel.exit) || [];
    const exitDist = Math.max(0, exitPath.length - 1);
    const exitDeg = Math.atan2(guideLevel.exit.y - pos.y, guideLevel.exit.x - pos.x) * (180 / Math.PI);
    const allDoorsOpen = totalDoors > 0 && doorsDone >= totalDoors;
    return (
      <div className="esc-stage bg-[#071021]" data-testid="escape-stage">
        <div data-testid="escape-play" className="flex h-full min-h-0 w-full flex-col gap-0 lg:flex-row lg:gap-4 lg:p-4">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 pb-2 pt-[max(8px,env(safe-area-inset-top))] text-white sm:px-4 lg:px-3">
            {/* HUD — 캔버스 밖 */}
            <div data-testid="escape-hud" className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex flex-wrap items-center gap-1">
                <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold">{t(`esc.level.${levelKey(deckLevel?.course)}`)}</span>
                <span data-testid="escape-hud-doors" className="flex items-center gap-1 rounded-lg bg-amber-400/15 px-2 py-1 text-[11.5px] font-black text-amber-200">
                  <KeyRound className="h-3.5 w-3.5" /> {doorsDone}/{totalDoors}
                </span>
                <span data-testid="escape-hud-time" className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 font-mono text-[11.5px] font-black tabular-nums">
                  <Timer className="h-3.5 w-3.5" /> {formatEscapeClock(elapsedMs)}
                </span>
                <span data-testid="escape-hud-score" className="rounded-lg bg-emerald-400/15 px-2 py-1 text-[11.5px] font-black text-emerald-200">
                  {t('esc.points', { s: score })}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {room?.code ? (
                  <span className="font-mono text-[11px] font-bold tracking-widest text-amber-300/80">{room.code}</span>
                ) : (
                  <span className="hidden text-[10.5px] font-semibold text-white/35 min-[380px]:inline">{t('esc.soloNote')}</span>
                )}
                <button
                  type="button"
                  onClick={() => setShowRank((v) => !v)}
                  data-testid="escape-rank-toggle"
                  className="rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white/70 lg:hidden"
                >
                  <Trophy className="mr-0.5 inline h-3 w-3" />{t('esc.rank.title')}
                </button>
                {/* 나가기 — 풀스크린 집중 모드에서도 항상 보이는 자리 */}
                <button
                  type="button"
                  onClick={exitToSetup}
                  data-testid="escape-exit"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white/70 hover:bg-rose-500/30 hover:text-white"
                >
                  <LogOut className="h-3 w-3" /> {t('esc.leave')}
                </button>
              </div>
            </div>

            <div
              data-testid="escape-exit-guide"
              className={cn(
                'mt-1.5 flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-[11.5px] font-bold',
                allDoorsOpen
                  ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-inset ring-emerald-300/50'
                  : 'bg-white/[0.06] text-white/60',
              )}
            >
              <span className={cn('flex h-6 w-6 items-center justify-center rounded-full', allDoorsOpen ? 'bg-emerald-400/30' : 'bg-white/10')}>
                <ArrowUp
                  className={cn('h-4 w-4', allDoorsOpen ? 'text-emerald-200' : 'text-emerald-300/70')}
                  style={{ transform: `rotate(${exitDeg + 90}deg)` }}
                />
              </span>
              <span>{allDoorsOpen ? t('esc.exitGuideOpen', { n: exitDist }) : t('esc.exitGuide', { n: exitDist })}</span>
            </div>

            <div ref={canvasWrapRef} data-testid="escape-canvas-wrap" tabIndex={-1} className="relative flex min-h-0 flex-1 touch-none select-none items-center justify-center py-1.5 outline-none">
              <EscapeMazeCanvas
                level={roomLevel || previewLevel}
                pos={pos}
                openedDoors={openIds}
                cooldownUntil={cooldowns}
                frozen={frozen}
                wrongFlash={wrongFlash}
                allDoorsOpen={allDoorsOpen}
                peers={peers}
                bossDoorId={roomLevel?.doors?.length ? roomLevel.doors[roomLevel.doors.length - 1].id : ''}
                size={canvasSize}
              />
              {cd > 0 ? (
                <div data-testid="escape-countdown" className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/55 backdrop-blur-[1px]">
                  <p className="text-[72px] font-black leading-none text-white drop-shadow-[0_6px_24px_rgba(0,199,138,0.8)]">{cd}</p>
                  <p className="mt-2 text-[12.5px] font-bold text-white/70">{t('esc.countdown')}</p>
                </div>
              ) : null}
            </div>

            {/* 조이스틱 + 방향 버튼 */}
            <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-start sm:gap-6">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div
                ref={padRef}
                data-testid="escape-joystick"
                onPointerDown={onJoyStart}
                onPointerMove={onJoyMove}
                onPointerUp={onJoyEnd}
                onPointerCancel={onJoyEnd}
                onPointerLeave={(e) => { if (joyRef.current.active) onJoyEnd(e); }}
                className="relative h-24 w-24 shrink-0 touch-none select-none rounded-full border border-white/15 bg-white/[0.06] sm:h-28 sm:w-28"
                aria-label={t('esc.joystick')}
              >
                <span className="absolute left-1/2 top-2 -translate-x-1/2 text-[10px] text-white/30">▲</span>
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-white/30">▼</span>
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-white/30">◀</span>
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-white/30">▶</span>
                <span
                  ref={knobRef}
                  className="pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-emerald-300/50 bg-emerald-400/30 shadow-[0_0_18px_rgba(0,199,138,0.45)]"
                  style={{ transform: 'translate(-50%, -50%)' }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5" data-testid="escape-dpad">
                <span />
                <DpadButton dir="n" onMove={queueMove} label={t('esc.up')}><ArrowUp className="h-5 w-5" /></DpadButton>
                <span />
                <DpadButton dir="w" onMove={queueMove} label={t('esc.left')}><ArrowLeft className="h-5 w-5" /></DpadButton>
                <DpadButton dir="s" onMove={queueMove} label={t('esc.down')}><ArrowDown className="h-5 w-5" /></DpadButton>
                <DpadButton dir="e" onMove={queueMove} label={t('esc.right')}><ArrowRight className="h-5 w-5" /></DpadButton>
              </div>
              </div>
              <div className="hidden min-w-0 flex-1 text-center sm:block sm:text-right">
                <p className="text-[11px] leading-relaxed text-white/45">{t('esc.moveHint')}</p>
              </div>
            </div>
            {notice ? (
              <p data-testid="escape-notice" className="mt-1.5 flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[11.5px] font-bold text-amber-200">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {notice}
              </p>
            ) : null}
          </div>

          {/* 실시간 순위 — 데스크톱은 오른쪽 기둥, 폰은 「순위」 버튼으로 무대 위에 펼친다 */}
          <div data-testid="escape-rank-panel" className={cn('esc-stage-scroll absolute inset-x-2 bottom-2 top-14 z-30 rounded-2xl border border-white/10 bg-[#0b1a30]/95 p-3 text-white shadow-2xl lg:static lg:inset-auto lg:z-auto lg:w-[290px] lg:shrink-0 lg:rounded-2xl lg:bg-[#0b1a30] lg:shadow-none', showRank ? 'block' : 'hidden', 'lg:block')}>
            <p className="flex items-center justify-between text-[12px] font-bold text-indigo-200">
              <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5" /> {t('esc.rank.title')}</span>
              {room?.code ? <span className="text-[10.5px] font-semibold text-white/40">{players.length}</span> : null}
            </p>
            {room?.code ? (
              <ul data-testid="escape-live-rank" className="mt-2 max-h-[300px] space-y-1 overflow-y-auto">
                {players.map((p, i) => {
                  const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0;
                  return (
                    <li key={p.pid} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px]', p.pid === myPid ? 'bg-emerald-500/20 ring-1 ring-inset ring-emerald-400/40' : 'bg-white/[0.03]')}>
                      <span className={cn('flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black', i === 0 ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/60')}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                      <span className={cn('shrink-0 font-mono text-[10.5px] font-bold', done ? 'text-emerald-300' : 'text-white/45')}>
                        {done ? formatEscapeKorean(p.escaped_ms) : `${p.doors || 0}/${totalDoors}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-2 space-y-2 rounded-xl bg-white/[0.03] p-2.5 text-[11px] text-white/50">
                <p>{t('esc.best.title')}</p>
                {ESCAPE_COURSES.map((c) => (
                  <p key={c.id} className="flex justify-between">
                    <span>{t(`esc.level.${levelKey(c.id)}`)}</span>
                    <span className="font-mono font-bold text-white/70">{best[c.id] ? formatEscapeKorean(best[c.id]) : '—'}</span>
                  </p>
                ))}
                <p className="text-[10px] text-white/35">{t('esc.best.device')}</p>
              </div>
            )}
            <div className="mt-2 rounded-xl bg-white/[0.03] p-2.5 text-[10.5px] leading-relaxed text-white/45">
              {t('esc.hud.detail', { c: correct, w: wrong, s: score })}
              {myRank ? <><br />{t('esc.myRank', { n: myRank })}</> : null}
            </div>
          </div>
        </div>

        {quiz ? (
          <QuizModal
            quiz={quiz}
            level={deckLevel?.course}
            onAnswer={answerQuiz}
            onTimeout={timeoutQuiz}
            onConfirmWrong={confirmStudyWrong}
            study={!room?.code}
            t={t}
          />
        ) : null}
      </div>
    );
  }

  /* ───────────── 화면: 결과 ───────────── */

  if (screen === 'result') {
    const players = sortEscapePlayers((room?.players || []).filter((p) => !p.left));
    const escaped = players.filter((p) => Number.isFinite(p.escaped_ms) && p.escaped_ms > 0);
    const ms = finished?.ms || 0;
    const faster = escaped.filter((p) => p.pid !== myPid && p.escaped_ms < ms).length;
    const rank = faster + 1;
    // 결과 화면 '오답지' — 이번 판에서 맞힌 문제·틀린 문제를 내 답·정답·해설과 함께 바로 펴 본다.
    const log = answerLog || [];
    const correctLog = log.filter((it) => it.ok);
    const wrongLog = log.filter((it) => !it.ok);
    const effectiveTab = reviewTab === 'wrong' && wrongLog.length === 0 && correctLog.length > 0 ? 'correct' : reviewTab;
    const shownLog = effectiveTab === 'wrong' ? wrongLog : correctLog;
    const typeText = (type) => (type === MISSION_TYPING ? t('esc.quiz.typing')
      : type === MISSION_ORDER ? t('esc.quiz.order') : t('esc.review.typeChoice'));
    return (
      <Shell>
        <div className="space-y-3">
          <div data-testid="escape-result" className="overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-white to-secondary/[0.08] p-5">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold tracking-wider text-secondary">
              <DoorOpen className="h-4 w-4" /> {t('esc.result.title')}
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p className="text-[38px] font-black leading-none tracking-tight text-primary">{formatEscapeKorean(ms)}</p>
              {room?.code && rank > 0 ? (
                <p data-testid="escape-result-rank" className="rounded-full bg-accent px-3 py-1 text-[13px] font-black text-white">
                  {t('esc.result.rank', { n: rank, all: players.length })}
                </p>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: t('esc.result.time'), value: formatEscapeClock(ms), id: 'escape-result-time' },
                { label: t('esc.result.doors'), value: `${doorsDone}/${totalDoors}`, id: 'escape-result-doors' },
                { label: t('esc.result.score'), value: t('esc.points', { s: score }), id: 'escape-result-score' },
              ].map((card) => (
                <div key={card.label} className="rounded-xl bg-white px-3 py-2 shadow-sm">
                  <p className="text-[10px] font-bold text-muted-foreground">{card.label}</p>
                  <p data-testid={card.id} className="mt-0.5 text-[15px] font-black tabular-nums text-primary">{card.value}</p>
                </div>
              ))}
            </div>
            <p data-testid="escape-result-detail" className="mt-2 rounded-xl bg-white px-3 py-2 text-[11.5px] font-semibold text-primary/70 shadow-sm">
              {t('esc.result.detail', { c: correct, w: wrong })}
            </p>
            {rankSaved ? (
              <p data-testid="escape-rank-saved" className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] font-bold text-amber-800">
                {t('esc.rankSaved')}
                <Link
                  to={`/ranking?tab=escape&course=${encodeURIComponent(roomLevel?.course || level)}`}
                  className="font-black text-primary underline"
                >
                  {t('esc.rankSavedLink')} →
                </Link>
              </p>
            ) : null}
            {!room?.code ? (
              <p className="mt-2 text-[11.5px] text-muted-foreground">
                {t('esc.best.line', { v: formatEscapeKorean(best[roomLevel?.course || level] || ms) })}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="escape-result-retry"
                onClick={() => (room?.code ? exitToSetup() : startSolo())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[12px] font-bold text-white hover:bg-primary/90"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {room?.code ? t('esc.result.leaveRoom') : t('esc.result.retry')}
              </button>
              <button
                type="button"
                onClick={exitToSetup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary hover:border-secondary/50"
              >
                {t('esc.result.toSetup')}
              </button>
              <Link
                to="/ai-tutor"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary hover:border-secondary/50"
              >
                <MessageCircle className="h-3.5 w-3.5" /> {t('esc.result.tutor')}
              </Link>
            </div>
          </div>

          {!room?.code ? (
            <div data-testid="escape-review-sheet" className="rounded-2xl border border-border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-black text-primary">
                  <BookOpen className="h-4 w-4 text-secondary" /> {t('esc.review.title')}
                </p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    data-testid="escape-review-tab-wrong"
                    aria-pressed={effectiveTab === 'wrong'}
                    onClick={() => setReviewTab('wrong')}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-black transition',
                      effectiveTab === 'wrong' ? 'bg-rose-500 text-white' : 'bg-muted text-primary/60 hover:bg-muted/70',
                    )}
                  >
                    {t('esc.review.wrongTab', { n: wrongLog.length })}
                  </button>
                  <button
                    type="button"
                    data-testid="escape-review-tab-correct"
                    aria-pressed={effectiveTab === 'correct'}
                    onClick={() => setReviewTab('correct')}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-black transition',
                      effectiveTab === 'correct' ? 'bg-secondary text-white' : 'bg-muted text-primary/60 hover:bg-muted/70',
                    )}
                  >
                    {t('esc.review.correctTab', { n: correctLog.length })}
                  </button>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{t('esc.review.saved')}</p>
              {shownLog.length === 0 ? (
                <p className="mt-3 rounded-xl bg-muted/40 px-3 py-4 text-center text-[11.5px] font-semibold text-muted-foreground">
                  {t('esc.review.empty')}
                </p>
              ) : (
                <ul className="mt-2 space-y-2" data-testid="escape-review-list">
                  {shownLog.map((it, i) => (
                    <li
                      key={`${it.id}-${i}-${it.at}`}
                      data-testid="escape-review-item"
                      data-correct={it.ok ? 'true' : 'false'}
                      className="rounded-xl border border-border px-3 py-2"
                    >
                      <p className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-muted-foreground">
                        <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-black text-white', it.ok ? 'bg-secondary' : 'bg-rose-500')}>
                          {it.ok ? '✓' : '✗'}
                        </span>
                        <span>{typeText(it.type)}</span>
                      </p>
                      <p className="mt-1 text-[12.5px] font-bold leading-relaxed text-primary">{it.prompt}</p>
                      {it.passage ? <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{it.passage}</p> : null}
                      <div className="mt-1.5 grid gap-1 sm:grid-cols-2">
                        <p className="rounded-lg bg-rose-50 px-2 py-1 text-[11.5px] font-semibold text-rose-700">
                          <span className="font-black">{t('esc.review.myAnswer')}</span> {it.myAnswer || '—'}
                        </p>
                        <p className="rounded-lg bg-secondary/10 px-2 py-1 text-[11.5px] font-semibold text-primary">
                          <span className="font-black">{t('esc.review.answer')}</span> {it.answer}
                        </p>
                      </div>
                      {it.why ? (
                        <p className="mt-1 text-[11.5px] leading-relaxed text-primary/75">
                          <span className="font-black">{t('esc.review.why')}</span> {it.why}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to="/wrong-notebook?game=escape"
                  data-testid="escape-review-to-notebook"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[12px] font-bold text-white hover:bg-primary/90"
                >
                  <BookOpen className="h-3.5 w-3.5" /> {t('esc.review.toNotebook')} →
                </Link>
                <Link
                  to="/my-report"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary hover:border-secondary/50"
                >
                  {t('esc.review.toMyPage')}
                </Link>
              </div>
            </div>
          ) : null}

          {room?.code ? (
            <ul className="space-y-1 rounded-2xl border border-border bg-white p-3">
              {players.map((p, i) => {
                const done = Number.isFinite(p.escaped_ms) && p.escaped_ms > 0;
                return (
                  <li key={p.pid} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px]', p.pid === myPid && 'bg-secondary/10')}>
                    <span className={cn('flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black', i === 0 ? 'bg-amber-400 text-slate-900' : 'bg-muted text-primary/60')}>{i + 1}</span>
                    <span className="flex-1 truncate font-bold text-primary">{p.name}{p.pid === myPid ? t('esc.meSuffix') : ''}</span>
                    <span className="font-mono text-[11px] font-bold text-muted-foreground">{p.doors || 0}/{totalDoors}</span>
                    <span className={cn('w-[74px] text-right font-mono text-[11px] font-bold', done ? 'text-secondary' : 'text-muted-foreground')}>
                      {done ? formatEscapeKorean(p.escaped_ms) : t('esc.rank.playing')}
                    </span>
                    <span className="w-[46px] text-right text-[10.5px] font-bold text-muted-foreground">{p.score || 0}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </Shell>
    );
  }

  /* ───────────── 화면: 설정(입구) ───────────── */

  return (
    <Shell>
      <div data-testid="escape-page" className="overflow-hidden rounded-2xl border border-border bg-white">
        <div className="border-b border-border/60 bg-gradient-to-br from-primary to-[#12395a] px-4 py-5 text-white sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-secondary">
              <Compass className="h-3.5 w-3.5" /> {t('esc.tag')}
            </p>
            {/* ❓ 사용법 — 혼자/친구와 함께/코드 입장 순서 + 친구에게 보낼 카톡 문구 */}
            <UsageGuideButton guideId="escape" theme="dark" testId="escape-usage-guide" />
          </div>
          <h1 className="mt-1 text-[21px] font-black tracking-tight sm:text-[26px]">{t('esc.headline')}</h1>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-white/70">{t('esc.desc')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px] font-semibold text-white/70">
            <span className="rounded-full bg-white/10 px-2 py-0.5">{t('esc.bankInfo', { n: ESCAPE_QUESTION_BANK.length })}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5">{t('esc.randomInfo')}</span>
            <span data-testid="escape-mission-info" className="rounded-full bg-amber-300/20 px-2 py-0.5 text-amber-100">{t('esc.missionInfo', { n: ESCAPE_MISSION_TOTAL })}</span>
          </div>
        </div>

        <div className="space-y-4 px-4 py-4 sm:px-6">
          {/* 어떻게 할까요 — ① 영고 안에서 혼자 테스트(기본) ② 친구들과 팀 대결은 배틀링고로 */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t('esc.playHow')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="escape-mode-solo"
                onClick={() => { setMode('solo'); setNotice(''); }}
                aria-pressed={mode === 'solo'}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left transition',
                  mode === 'solo' ? 'border-secondary bg-secondary/10' : 'border-border bg-white hover:border-secondary/40'
                )}
              >
                <p className="flex items-center gap-1.5 text-[12.5px] font-black text-primary">
                  <User className="h-3.5 w-3.5 text-secondary" /> {t('esc.mode.solo')}
                  <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-white">{t('esc.mode.soloBadge')}</span>
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">{t('esc.mode.soloDesc')}</p>
              </button>

              <a
                data-testid="escape-battlelingo"
                href={BATTLELINGO_ESCAPE_URL}
                target="_blank"
                rel="noreferrer"
                className="group rounded-xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 via-white to-amber-50 px-3 py-2.5 text-left shadow-sm transition hover:border-amber-500 hover:shadow-md"
              >
                <p className="flex items-center gap-1.5 text-[12.5px] font-black text-primary">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" /> {t('esc.battle.title')}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">{t('esc.battle.desc')}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-black text-amber-700 group-hover:underline">
                  <Users className="h-3 w-3" /> {t('esc.battle.cta')} <ChevronRight className="h-3 w-3" />
                </p>
              </a>
            </div>
          </div>

          {/* 난이도 */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t('esc.level')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ESCAPE_COURSES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`escape-course-${c.id}`}
                  onClick={() => setLevel(c.id)}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-left transition',
                    level === c.id ? 'border-accent bg-accent/10' : 'border-border bg-white hover:border-accent/40'
                  )}
                >
                  <p className="text-[12.5px] font-black text-primary">{t(`esc.level.${levelKey(c.id)}`)}</p>
                  <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{t(`esc.levelDesc.${levelKey(c.id)}`)}</p>
                  <p className="mt-1 text-[9.5px] font-semibold text-secondary">{t('esc.bankCount', { n: deckSizeFor(c.id), doors: c.doors })}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 이름 */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t('esc.name')}</span>
              <input
                data-testid="escape-name"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 12))}
                placeholder={t('esc.namePh')}
                className="w-full rounded-xl border border-border bg-white px-3 py-2.5 text-[13px] font-semibold text-primary outline-none focus:border-secondary/60"
              />
            </label>
            <div className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {mode === 'duel' || initialCode ? t('esc.mode.duelHint') : t('esc.mode.soloHint')}
            </div>
          </div>

          <button
            type="button"
            data-testid="escape-start"
            disabled={busy}
            onClick={() => startSolo()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-secondary to-emerald-500 px-4 py-3 text-[14px] font-black text-white shadow-sm transition hover:brightness-105 disabled:opacity-40"
          >
            <Play className="h-4 w-4" /> {t('esc.startSolo')}
          </button>

          {/* 예전 초대 링크·방 코드 — 기존 1:1·단체 방을 계속 쓸 수 있게 작게 접어 둔다.
              초대 링크(#/escape?room=CODE)로 들어오면 위 흐름과 상관없이 자동 입장한다. */}
          <details className="group rounded-xl border border-border bg-muted/30 p-3">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11.5px] font-bold text-primary">
              <Wifi className="h-3.5 w-3.5 text-secondary" /> {t('esc.legacy.title')}
              <ChevronRight className="ml-auto h-3.5 w-3.5 text-muted-foreground transition group-open:rotate-90" />
            </summary>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted-foreground">{t('esc.legacy.desc')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                data-testid="escape-join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeEscapeCode(e.target.value))}
                placeholder={t('esc.codePh')}
                maxLength={6}
                className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 font-mono text-[15px] font-black tracking-[0.2em] text-primary uppercase outline-none focus:border-secondary/60"
              />
              <button
                type="button"
                data-testid="escape-join"
                disabled={busy}
                onClick={joinRoom}
                className="rounded-xl bg-primary px-4 py-2 text-[12.5px] font-bold text-white hover:bg-primary/90 disabled:opacity-40"
              >
                {t('esc.join')}
              </button>
            </div>
            <p className="mt-1 text-[10.5px] text-muted-foreground">{t('esc.joinHint')}</p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">{t('esc.capacity')}</span>
                <select
                  data-testid="escape-capacity"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="rounded-xl border border-border bg-white px-3 py-2 text-[12.5px] font-semibold text-primary outline-none focus:border-secondary/60"
                >
                  {[2, 4, 6, 10, 15, 20, 30].map((n) => (<option key={n} value={n}>{t('esc.people', { n })}</option>))}
                </select>
              </label>
              <button
                type="button"
                data-testid="escape-create-room"
                disabled={busy}
                onClick={() => { setMode('group'); createRoom('group'); }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary hover:border-secondary/50 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5 text-secondary" />} {t('esc.startRoom')}
              </button>
            </div>
            {realtime === false ? (
              <p className="mt-1 text-[10.5px] font-semibold text-amber-700">{t('esc.err.realtime')}</p>
            ) : null}
          </details>

          {notice ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] font-semibold text-rose-600">{notice}</p> : null}

          <div className="flex flex-wrap gap-2 text-[11px]">
            <Link to="/ai-tutor" className="inline-flex items-center gap-1 font-bold text-secondary hover:underline">
              <MessageCircle className="h-3.5 w-3.5" /> {t('esc.tutorLink')} <ChevronRight className="h-3 w-3" />
            </Link>
            <Link to="/games" className="inline-flex items-center gap-1 font-bold text-muted-foreground hover:text-primary">
              <BookOpen className="h-3.5 w-3.5" /> {t('esc.gamesLink')}
            </Link>
          </div>
        </div>
      </div>
    </Shell>
  );
}

/* ─────────────────────────── 작은 부품 ─────────────────────────── */

function Shell({ children }) {
  return <div className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-6 sm:py-10" style={{ wordBreak: 'keep-all' }}>{children}</div>;
}

function DpadButton({ dir, onMove, label, children }) {
  const holdRef = useRef(null);
  const start = (e) => {
    e.preventDefault();
    onMove(dir);
    if (holdRef.current) clearInterval(holdRef.current);
    holdRef.current = setInterval(() => onMove(dir), 150);
  };
  const stop = () => {
    if (holdRef.current) clearInterval(holdRef.current);
    holdRef.current = null;
  };
  useEffect(() => () => stop(), []);
  return (
    <button
      type="button"
      data-testid={`escape-dpad-${dir}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      className="flex h-11 w-11 touch-none items-center justify-center rounded-xl bg-white/10 text-white active:bg-emerald-500/60"
      aria-label={label}
    >
      {children}
    </button>
  );
}

function QuizModal({ quiz, level, onAnswer, onTimeout, onConfirmWrong, study = true, t }) {
  const [left, setLeft] = useState(Math.max(0, Math.ceil((quiz.deadline - Date.now()) / 1000)));
  // 새 문제(보스 다음 문제 포함)는 가득 찬 시간에서 다시 센다 — 정답 순간에 시간이 늘어나 보이지 않게
  useEffect(() => {
    setLeft(Math.max(0, Math.ceil((quiz.deadline - Date.now()) / 1000)));
  }, [quiz.deadline]);
  useEffect(() => {
    if (quiz.result) return undefined;
    const tm = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((quiz.deadline - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds <= 0) {
        clearInterval(tm);
        onTimeout();
      }
    }, 200);
    return () => clearInterval(tm);
  }, [quiz.deadline, quiz.result, onTimeout]);

  const q = quiz.q;
  const type = q.type || 'choice';
  // 대결방(대회)에서 오답이면 정답·해설을 보여 주지 않는다 — "틀렸어요!"만 안내하고 새 문제로 바꾼다.
  const hideAnswer = !study && quiz.result === 'wrong';
  const isBoss = !!quiz.boss;
  const need = quiz.need || 1;
  const streak = quiz.streak || 0;
  // 진행 라벨은 '지금 몇 번째 문제인지'(step+1)를 보여 준다 — 완료 개수(streak)를 쓰면 1 작게 보인다.
  const progressLabel = bossProgress(Math.max(1, Math.min(need, (quiz.step || 0) + 1)), need);

  /* 보기 순서가 셔플된 뒤의 배열에서 정답 위치를 다시 찾는다 — 원본 인덱스와 섞이지 않게
     셔플된 보기 목록과 정확히 같은 배열 기준으로 비교한다. */
  const optionList = Array.isArray(q.options) ? q.options : [];
  const answerIndex = optionList.findIndex((opt) => String(opt).trim() === String(q.answer).trim());

  /* 타이핑 입력값 · 나열 칩 상태 — 문제가 바뀌면(=보스 다음 문제) 비운다 */
  const [typed, setTyped] = useState('');
  // 이동키를 누른 채 문이 열리면 남은 키('dd')가 입력창에 먼저 들어간다 → 키가 조용해진 뒤에 포커스한다.
  const typingInputRef = useTypingFocusGate(type === MISSION_TYPING && !quiz.result, `${quiz.doorId}:${quiz.step || 0}`, () => setTyped(''));
  const [placed, setPlaced] = useState([]);
  useEffect(() => {
    setTyped('');
    setPlaced([]);
  }, [q.id, quiz.step]);

  const chips = (q.tokens || []).map((word, i) => ({ id: i, word }));
  const placedWords = placed.map((id) => chips[id]?.word).filter((w) => w !== undefined);
  const remaining = chips.filter((c) => !placed.includes(c.id));
  const canSubmitTyping = !quiz.result && typed.trim().length > 0;
  const canSubmitOrder = !quiz.result && placed.length === chips.length && chips.length > 0;

  const categoryLabel = {
    word: t('esc.cat.word'), phrase: t('esc.cat.phrase'), conversation: t('esc.cat.conversation'),
    grammar: t('esc.cat.grammar'), reading: t('esc.cat.reading'),
    typing: t('esc.cat.typing'), order: t('esc.cat.order'),
  }[q.cat] || '';

  const typeBadge = type === MISSION_TYPING
    ? { icon: '⌨️', label: t('esc.quiz.typing') }
    : type === MISSION_ORDER
      ? { icon: '🧩', label: t('esc.quiz.order') }
      : null;

  return (
    <div className="esc-quiz-wrap" role="dialog" aria-modal="true" data-testid="escape-quiz">
      <div className="esc-quiz-card rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-border bg-muted/40 px-4 py-2.5">
          <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-black text-primary">
            <Lock className="h-3.5 w-3.5 shrink-0 text-accent" /> <span className="truncate">{t('esc.quiz.lockedDoor')}</span>
          </p>
          <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {isBoss ? (
              <span data-testid="escape-quiz-boss-badge" className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-700">
                👑 {t('esc.quiz.boss')} {progressLabel}
              </span>
            ) : null}
            {level ? <span className="rounded-full bg-primary/5 px-2 py-0.5 text-[10px] font-bold text-primary/70">{t(`esc.level.${levelKey(level)}`)}</span> : null}
            {typeBadge ? (
              <span data-testid="escape-quiz-type" data-type={type} className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                {typeBadge.icon} {typeBadge.label}
              </span>
            ) : (
              <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-bold text-secondary">{categoryLabel}</span>
            )}
          </div>
        </div>

        {/* 모바일에서는 [확인] 버튼 아래에 우하단 버튼 자리를 비워 둔다 — 버튼이 겹치지 않게 */}
        <div className={cn('esc-quiz-body px-4 py-3', quiz.result === 'wrong' && study && 'pb-16 sm:pb-3')}>
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full transition-[width] duration-200', left <= 5 ? 'bg-rose-500' : 'bg-secondary')}
              style={{ width: `${Math.max(0, Math.min(100, (left / quiz.seconds) * 100))}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            {isBoss ? (
              <span data-testid="escape-quiz-boss-progress" data-streak={streak} data-need={need} className="flex items-center gap-1">
                {Array.from({ length: need }).map((_, i) => (
                  <span
                    key={i}
                    className={cn('h-2 w-2 rounded-full', i < streak ? 'bg-amber-500' : 'bg-muted-foreground/25')}
                  />
                ))}
                <span className="ml-1 text-[10.5px] font-black text-amber-700">{progressLabel}</span>
              </span>
            ) : <span />}
            <p data-testid="escape-quiz-time" data-left={left} data-total={quiz.seconds} className="text-right text-[10px] font-bold text-muted-foreground">{t('esc.quiz.secondsLeft', { s: left })}</p>
          </div>

          {isBoss && !quiz.result ? (
            <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[10.5px] font-bold text-amber-800" data-testid="escape-quiz-boss-intro">
              {t('esc.quiz.bossIntro', { n: need })}
            </p>
          ) : null}

          {q.passage && (
            <p className="mt-1 rounded-xl bg-muted/60 px-3 py-2 text-[12px] leading-relaxed text-primary/80" data-testid="escape-quiz-passage">
              {q.passage}
            </p>
          )}
          <p className="mt-2 text-[14.5px] font-bold leading-relaxed text-primary" data-testid="escape-quiz-prompt">
            {q.prompt}
          </p>
          {q.hint ? (
            <p className="mt-1 text-[11px] font-semibold text-muted-foreground" data-testid="escape-quiz-hint">힌트 · {q.hint}</p>
          ) : null}

          {/* ⌨️ 타이핑 */}
          {type === MISSION_TYPING ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSubmitTyping) onAnswer(typed);
              }}
            >
              <input
                ref={typingInputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!!quiz.result}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                aria-label={t('esc.quiz.typing')}
                data-testid="escape-quiz-typing-input"
                placeholder={t('esc.quiz.typingPlaceholder')}
                className={cn(
                  'esc-quiz-input min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-[16px] font-semibold outline-none transition',
                  quiz.result
                    ? (quiz.result === 'correct' ? 'border-secondary bg-secondary/10 text-primary' : 'border-rose-300 bg-rose-50 text-rose-700')
                    : 'border-border bg-white text-primary focus:border-secondary',
                )}
              />
              <button
                type="submit"
                disabled={!canSubmitTyping}
                data-testid="escape-quiz-submit"
                className="shrink-0 rounded-xl bg-primary px-3.5 py-2.5 text-[12.5px] font-black text-white transition disabled:opacity-40"
              >
                {t('esc.quiz.submit')}
              </button>
            </form>
          ) : null}

          {/* 🧩 문장 순서 나열 */}
          {type === MISSION_ORDER ? (
            <div className="mt-3">
              <div
                data-testid="escape-quiz-order-answer"
                className={cn(
                  'flex min-h-[52px] flex-wrap items-center gap-1.5 rounded-xl border-2 border-dashed px-2 py-2',
                  quiz.result
                    ? (quiz.result === 'correct' ? 'border-secondary bg-secondary/5' : 'border-rose-300 bg-rose-50/60')
                    : 'border-border bg-muted/30',
                )}
              >
                {placedWords.length === 0 ? (
                  <span className="px-1 text-[11.5px] text-muted-foreground">{t('esc.quiz.orderHint')}</span>
                ) : placedWords.map((word, i) => (
                  <button
                    key={`placed-${placed[i]}`}
                    type="button"
                    disabled={!!quiz.result}
                    onClick={() => setPlaced((cur) => cur.filter((id) => id !== placed[i]))}
                    data-testid="escape-quiz-order-placed"
                    className="rounded-lg bg-primary px-2 py-1 text-[12.5px] font-bold text-white"
                  >
                    {word}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" data-testid="escape-quiz-order-pool">
                {remaining.map((chip) => (
                  <button
                    key={`chip-${chip.id}`}
                    type="button"
                    disabled={!!quiz.result}
                    onClick={() => setPlaced((cur) => [...cur, chip.id])}
                    data-testid="escape-quiz-order-chip"
                    className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-[12.5px] font-bold text-primary transition hover:border-secondary/60 hover:bg-secondary/5"
                  >
                    {chip.word}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!canSubmitOrder}
                onClick={() => onAnswer(placedWords)}
                data-testid="escape-quiz-submit"
                className="mt-2 w-full rounded-xl bg-primary px-3 py-2.5 text-[12.5px] font-black text-white transition disabled:opacity-40"
              >
                {t('esc.quiz.submit')}
              </button>
            </div>
          ) : null}

          {/* 4지선다 */}
          {type !== MISSION_TYPING && type !== MISSION_ORDER ? (
            <div className="mt-3 grid gap-2" data-answer-index={answerIndex}>
              {optionList.map((opt, optIdx) => {
                const chosen = quiz.choice === opt;
                const isAnswer = optIdx === answerIndex;
                const show = !!quiz.result && !hideAnswer; // 대결방 오답은 정답 위치를 표시하지 않는다
                const pickedWrong = hideAnswer && chosen;
                return (
                  <button
                    key={`${optIdx}-${opt}`}
                    type="button"
                    disabled={!!quiz.result}
                    onClick={() => onAnswer(opt)}
                    data-testid="escape-quiz-option"
                    data-option-index={optIdx}
                    data-is-answer={show && isAnswer ? 'true' : 'false'}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-left text-[13px] font-semibold transition',
                      !quiz.result && 'border-border bg-white text-primary hover:border-secondary/60 hover:bg-secondary/5',
                      hideAnswer && !chosen && 'border-border bg-white text-muted-foreground opacity-60',
                      pickedWrong && 'border-rose-300 bg-rose-50 text-rose-700',
                      show && isAnswer && 'border-secondary bg-secondary/15 text-primary',
                      show && chosen && !isAnswer && 'border-rose-300 bg-rose-50 text-rose-700',
                      show && !isAnswer && !chosen && 'border-border bg-white text-muted-foreground opacity-60'
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : null}

          {quiz.result && (
            <div className={cn('mt-3 rounded-xl px-3 py-2', quiz.result === 'correct' ? 'bg-secondary/10' : 'bg-rose-50')} data-testid="escape-quiz-result">
              {hideAnswer ? (
                <p className="text-[12.5px] font-black text-rose-600" data-testid="escape-quiz-duel-wrong">
                  {t('esc.quiz.duelWrong')}
                </p>
              ) : (
                <>
                  <p className={cn('text-[12.5px] font-black', quiz.result === 'correct' ? 'text-secondary' : 'text-rose-600')}>
                    {quiz.result === 'correct'
                      ? (isBoss
                        ? (streak >= need ? t('esc.quiz.bossClear') : t('esc.quiz.bossNext', { s: Math.max(1, Math.min(need, (quiz.step || 0) + 1)), n: need }))
                        : t('esc.quiz.correct'))
                      : (isBoss ? t('esc.quiz.bossFail') : t('esc.quiz.wrong'))}
                  </p>
                  {quiz.result === 'wrong' ? (
                    <p className="mt-0.5 text-[11.5px] font-bold leading-relaxed text-primary" data-testid="escape-quiz-answer">
                      {t('esc.quiz.answerIs', { a: q.answer })}
                    </p>
                  ) : null}
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-primary/75">{q.why}</p>
                </>
              )}
              {quiz.result === 'wrong' && study ? (
                <button
                  type="button"
                  data-testid="escape-quiz-confirm"
                  onClick={() => { if (onConfirmWrong) onConfirmWrong(); }}
                  className="mt-2 w-full rounded-xl bg-primary px-3 py-2 text-[12.5px] font-black text-white transition hover:bg-primary/90"
                >
                  {t('esc.quiz.confirmContinue')}
                </button>
              ) : null}
            </div>
          )}
          {!quiz.result && type !== MISSION_TYPING && type !== MISSION_ORDER && (
            <p className="mt-2 flex items-center gap-1 text-[10.5px] text-muted-foreground">
              <Sparkles className="h-3 w-3" /> {t('esc.quiz.hint')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
