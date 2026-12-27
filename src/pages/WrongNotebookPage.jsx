import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, RotateCcw, ArrowLeft, BookOpen, Play, CalendarClock } from 'lucide-react';
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner, GameStageButton, OPTION_LETTERS } from '@/components/games/GameStageShell';
import WrongAnswerNotebook from '@/components/games/WrongAnswerNotebook';
import UsageGuideButton from '@/components/help/UsageGuide';
import {
  loadWrongNotebook, removeWrongAnswer, clearWrongNotebook, gameTypeLabel,
  buildNotebookStats,
} from '@/lib/wrongAnswerNotebook';
import {
  ensureCards, dueItems, dueLabel, dueLabelMs, gradeCard, previewRatings,
  scheduleSummary, store as fsrsStore,
} from '@/lib/fsrsReview';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useI18n } from '@/lib/i18n';
import { recordReviewComplete } from '@/lib/rewards';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function optionsFor(item) {
  const correct = item.correct;
  const pool = (item.choices || []).filter((c) => c && c !== correct);
  const myWrong = item.userAnswer && item.userAnswer !== correct && !/무응답|시간|timeout/i.test(item.userAnswer)
    ? item.userAnswer : '';
  const uniq = Array.from(new Set([...pool, myWrong].filter(Boolean))).slice(0, 3);
  if (uniq.length === 0) return [];
  return shuffle([correct, ...uniq]);
}

/* 네 평가 버튼의 색 — 다시(빨강) · 어려움(기본) · 좋음(초록) · 쉬움(파랑) */
const RATING_BUTTONS = [
  { rating: 'again', variant: 'danger' },
  { rating: 'hard', variant: 'default' },
  { rating: 'good', variant: 'success' },
  { rating: 'easy', variant: 'primary' },
];

export default function WrongNotebookPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState(() => loadWrongNotebook());
  const [serverTotals, setServerTotals] = useState(null);
  const [filter, setFilter] = useState(searchParams.get('game') || 'all');
  const [mode, setMode] = useState('list'); // list | quiz | done
  const [queue, setQueue] = useState([]);
  const [qi, setQi] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(null); // 'correct' | 'wrong'
  const [revealed, setRevealed] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, wrong: 0, total: 0, wrongItems: [] });
  const [quizScope, setQuizScope] = useState('all'); // all | due
  // 망각곡선(FSRS) 카드 — 문제 key → { due, stability, difficulty, reps, lapses, state … }
  const [cards, setCards] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const [lastGrade, setLastGrade] = useState(null); // 방금 채점 결과(예정일 안내)
  const selectedRef = useRef(null);

  useEffect(() => {
    const reload = () => setItems(loadWrongNotebook());
    window.addEventListener('yg-wrong-notebook-changed', reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener('yg-wrong-notebook-changed', reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  // 오답노트가 바뀔 때마다 복습 카드를 맞춘다 — 새 오답은 '지금 복습', 지운 오답의 카드는 정리.
  useEffect(() => {
    try {
      const { cards: next } = ensureCards(items);
      setCards(next);
    } catch (e) {
      setCards({});
    }
    setNow(Date.now());
  }, [items]);

  // 화면을 다시 열었을 때 '오늘 복습할 문제'가 실제 시각 기준으로 맞도록 1분마다 시각만 갱신한다.
  useEffect(() => {
    const tm = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(tm);
  }, []);

  // 로그인 사용자는 서버 학습이력도 함께 본다 — 다른 기기에서 푼 문제까지 통계에 들어간다.
  useEffect(() => {
    let alive = true;
    const userId = user?.id;
    if (!userId) {
      setServerTotals(null);
      return undefined;
    }
    (async () => {
      try {
        const rows = await base44.entities.LearningResult.filter({ user_id: userId }, '-played_at', 200);
        const total = (rows || []).reduce((sum, r) => sum + Number(r.total_count ?? r.questions_total ?? 0), 0);
        const correct = (rows || []).reduce((sum, r) => sum + Number(r.correct_count ?? r.questions_correct ?? 0), 0);
        if (alive) setServerTotals({ total, correct });
      } catch (e) {
        if (alive) setServerTotals(null);
      }
    })();
    return () => { alive = false; };
  }, [user?.id]);

  // 상단 통계 — 오답노트 목록과 항상 맞아떨어지게 [누적 기록 + 서버 이력 + 오답노트]로 계산한다.
  const notebookStats = useMemo(
    () => buildNotebookStats(items, serverTotals),
    [items, serverTotals],
  );

  // ── 망각곡선 복습 일정 ────────────────────────────────────────────
  const dueList = useMemo(() => dueItems(items, cards, now), [items, cards, now]);
  const dueTotal = dueList.length;
  const schedule = useMemo(() => scheduleSummary(items, cards, now), [items, cards, now]);

  // ?game=... 로 들어오면 바로 복습 시작
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (searchParams.get('start') !== '1' || items.length === 0) return;
    autoStartedRef.current = true;
    startQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // 게임 이름도 화면 언어로 — 'gt.fill_blank' 같은 번역 키가 있으면 그것을 쓴다.
  const gameLabel = (type) => {
    const key = `gt.${String(type || '').replace(/-/g, '_')}`;
    const text = t(key);
    return text && text !== key ? text : gameTypeLabel(type);
  };

  const gameTypes = useMemo(() => Array.from(new Set(items.map((it) => it.gameType).filter(Boolean))), [items]);
  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((it) => it.gameType === filter)),
    [items, filter],
  );

  // 목록에 '다음 복습: 3일 뒤' 를 붙여 보여 준다(오답노트 항목 그대로 + 라벨 하나).
  const filteredWithDue = useMemo(
    () => filtered.map((it) => ({ ...it, dueLabel: dueLabel(cards[it.key], now, t) })),
    [filtered, cards, now, t],
  );

  const current = queue[qi] || null;
  const currentOptions = useMemo(
    () => (current ? optionsFor(current) : []),
    [current],
  );
  const isMcq = currentOptions.length >= 2;
  // 네 버튼을 누르면 각각 언제 다시 볼지(버튼 옆에 같이 보여 준다)
  const ratingPreview = useMemo(
    () => (current ? previewRatings(cards[current.key], now) : null),
    [current, cards, now],
  );

  function startQuiz(resumeItems, scope = 'all') {
    const source = Array.isArray(resumeItems) ? resumeItems : filtered;
    if (source.length === 0) return;
    setQuizScope(scope);
    setQueue(shuffle(source));
    setQi(0);
    setSelected(null);
    setAnswered(null);
    setRevealed(false);
    setLastGrade(null);
    selectedRef.current = null;
    setSessionStats({ correct: 0, wrong: 0, total: 0, wrongItems: [] });
    setMode('quiz');
  }

  /** 오늘 복습할 때가 된 문제만 복습 시작 */
  function startDueQuiz() {
    if (dueTotal === 0) return;
    startQuiz(dueList, 'due');
  }

  function advance(nextStats) {
    const stats = nextStats || sessionStats;
    if (qi + 1 >= queue.length) {
      setSessionStats(stats);
      setMode('done');
    } else {
      setQi((n) => n + 1);
      setSelected(null);
      setAnswered(null);
      setRevealed(false);
      setLastGrade(null);
      selectedRef.current = null;
      setSessionStats(stats);
    }
  }

  /**
   * 복습 평가 반영 — FSRS 로 다음 복습일을 계산해 저장한다.
   *  · 간격이 21일 이상 벌어지면 '외운 문제'로 보고 오답노트에서 졸업시킨다.
   *  · 그 전까지는 오답노트에 남아 '다음 복습: 3일 뒤' 처럼 예정일을 달고 기다린다.
   */
  function gradeCurrent(rating) {
    if (!current) return null;
    const key = current.key;
    const at = Date.now();
    const result = gradeCard(cards[key], rating, at);
    let nextCards;
    if (result.graduated) {
      nextCards = fsrsStore.removeCard(key);
    } else {
      nextCards = fsrsStore.saveCard(key, result.card);
    }
    setCards({ ...nextCards });
    setNow(at);
    const info = {
      key,
      rating: result.rating,
      graduated: Boolean(result.graduated),
      label: dueLabel(result.card, at, t),
    };
    setLastGrade(info);
    if (result.graduated) removeWrongAnswer(key); // 졸업 — 목록에서도 사라진다
    // 🏆 학습 보상 — 오답노트 복습 1문항 완료(+8 XP · +2★ · 하루 상한 있음 · 실패해도 복습을 막지 않는다)
    try { recordReviewComplete(at); } catch (e) { /* noop */ }
    return info;
  }

  function chooseOption(opt) {
    if (answered || !current) return;
    selectedRef.current = opt;
    setSelected(opt);
    const ok = opt === current.correct;
    setAnswered(ok ? 'correct' : 'wrong');
    gradeCurrent(ok ? 'good' : 'again'); // 정답·오답 자동 평가
    const nextStats = ok
      ? { ...sessionStats, correct: sessionStats.correct + 1, total: sessionStats.total + 1,
          wrongItems: sessionStats.wrongItems.map((w) => (w.key === current.key ? { ...w, fixed: true } : w)) }
      : { ...sessionStats, wrong: sessionStats.wrong + 1, total: sessionStats.total + 1,
          wrongItems: [...sessionStats.wrongItems, current] };
    setSessionStats(nextStats);
  }

  /** 카드형(보기 없는) 문제 — 네 버튼(다시/어려움/좋음/쉬움)으로 직접 평가 */
  function rateFlashcard(rating) {
    if (!current) return;
    const info = gradeCurrent(rating);
    const ok = info ? info.rating !== 'again' : rating !== 'again';
    const nextStats = ok
      ? { ...sessionStats, correct: sessionStats.correct + 1, total: sessionStats.total + 1 }
      : { ...sessionStats, wrong: sessionStats.wrong + 1, total: sessionStats.total + 1,
          wrongItems: [...sessionStats.wrongItems, current] };
    setSessionStats(nextStats);
    advance(nextStats);
  }

  function handleClear() {
    if (!window.confirm(t('wn.clearConfirm'))) return;
    clearWrongNotebook();
    setItems([]);
    setCards({});
    setFilter('all');
    setMode('list');
  }

  // ── 목록 화면 ──────────────────────────────────────────────────────────
  if (mode === 'list') {
    return (
      <GameStageShell
        title={t('wn.title')}
        emoji="📝"
        subtitle={t('wn.subtitle', { n: items.length })}
        backTo="/games"
        backLabel={t('wn.backGames')}
        current={items.length > 0 ? Math.max(1, items.length) : 0}
        total={items.length}
        score={undefined}
        correctCount={notebookStats.correct}
        incorrectCount={notebookStats.wrong}
        accuracy={notebookStats.accuracy}
        bodyClassName=""
        headerExtra={<UsageGuideButton guideId="wrong-notebook" testId="wrong-usage-guide" />}
        testId="wrong-notebook-page"
      >
        {items.length === 0 ? (
          <div className="gcomp-perfect">
            <div className="big">🌟</div>
            <div className="t">{t('wn.empty')}</div>
            <div className="s">{t('wn.emptyHint')}</div>
            {!user && (
              <p className="mt-2 text-[12px] font-semibold text-muted-foreground" data-testid="wrong-empty-guest-notice" style={{ wordBreak: 'keep-all' }}>
                {t('wn.guestNotice')}
              </p>
            )}
            <div style={{ marginTop: 18 }}>
              <Link to="/games" className="gbtn is-primary" style={{ textDecoration: 'none' }}>{t('wn.goGames')}</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="gcomp-tiles" style={{ marginTop: 0, marginBottom: 14 }} data-testid="wrong-notebook-stats">
              <div className="gcomp-tile">
                <div className="v" data-testid="wrong-stats-attempted">{notebookStats.attempted}</div>
                <div className="k">{t('wn.attempted')}</div>
              </div>
              <div className="gcomp-tile">
                <div className="v bad" data-testid="wrong-stats-wrong">{notebookStats.wrong}</div>
                <div className="k">{t('wn.wrong')}</div>
              </div>
              <div className="gcomp-tile">
                <div className="v acc" data-testid="wrong-stats-accuracy">{notebookStats.accuracy}%</div>
                <div className="k">{t('wn.accuracy')}</div>
              </div>
            </div>

            {/* 📅 오늘 복습할 문제 — 망각곡선(FSRS)이 '잊을 때가 된' 문제만 골라 준다 */}
            <div className="gcomp-card" data-testid="fsrs-due-panel" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }} data-testid="fsrs-due-count">
                  {dueTotal > 0 ? t('fsrs.title', { n: dueTotal }) : t('fsrs.titleDone')}
                </h3>
                <GameStageButton
                  variant="primary"
                  size="lg"
                  onClick={startDueQuiz}
                  disabled={dueTotal === 0}
                  data-testid="fsrs-start-review"
                >
                  <Play size={18} /> {dueTotal > 0 ? t('fsrs.startN', { n: dueTotal }) : t('fsrs.start')}
                </GameStageButton>
              </div>
              <p className="hint" style={{ marginTop: 8 }} data-testid="fsrs-plan">
                {dueTotal > 0 ? t('fsrs.quizSub') : t('fsrs.totalCards', { total: items.length, later: schedule.today + schedule.soon + schedule.later })}
                {' · '}
                {t('fsrs.plan', { today: schedule.dueNow + schedule.today, soon: schedule.soon, later: schedule.later })}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
              <button
                type="button"
                className={`gq-chip ${filter === 'all' ? '' : 'is-plain'}`}
                style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                onClick={() => setFilter('all')}
              >
                {t('wn.all', { n: items.length })}
              </button>
              {gameTypes.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`gq-chip ${filter === g ? '' : 'is-plain'}`}
                  style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                  onClick={() => setFilter(g)}
                >
                  {gameLabel(g)} {items.filter((it) => it.gameType === g).length}
                </button>
              ))}
            </div>

            <div className="gcomp-tools" style={{ marginTop: 0, marginBottom: 16 }}>
              <GameStageButton variant="primary" size="lg" onClick={() => startQuiz()} disabled={filtered.length === 0} data-testid="start-wrong-review">
                <Play size={18} /> {t('wn.startAll', { n: filtered.length })}
              </GameStageButton>
              <GameStageButton variant="danger" onClick={handleClear}>
                <Trash2 size={16} /> {t('wn.clear')}
              </GameStageButton>
            </div>

            <WrongAnswerNotebook items={filteredWithDue} showGameType />
          </>
        )}
      </GameStageShell>
    );
  }

  // ── 복습 퀴즈 화면 ─────────────────────────────────────────────────────
  if (mode === 'quiz' && current) {
    const myState = (label) => {
      if (!answered) return 'idle';
      if (label === current.correct) return 'correct';
      if (label === selected) return 'wrong';
      return 'dim';
    };
    const totalQ = queue.length;
    return (
      <GameStageShell
        title={`${t('fsrs.quizTitle')} · ${gameLabel(current.gameType)}`}
        emoji="📝"
        subtitle={quizScope === 'due' ? t('fsrs.quizSub') : t('wn.startAll', { n: queue.length })}
        backTo="/wrong-notebook"
        backLabel={t('wn.title')}
        current={qi + 1}
        total={totalQ}
        score={sessionStats.correct * 100}
        correctCount={sessionStats.correct}
        incorrectCount={sessionStats.wrong}
        testId="wrong-review-quiz"
      >
        <AnimatePresence mode="wait">
          <motion.div key={current.key} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}>
            <GameQuestionCard
              chip={`Q${qi + 1} · ${gameLabel(current.gameType)}`}
              chips={[{ label: isMcq ? t('wn.pickAnswer') : t('fsrs.rating.hint'), plain: true }]}
            >
              <p className="gq-prompt" data-testid="wrong-review-prompt">{current.prompt}</p>
            </GameQuestionCard>

            {isMcq ? (
              <div className="gopt-grid">
                {currentOptions.map((opt, i) => (
                  <GameOptionButton
                    key={opt + i}
                    label={opt}
                    index={i}
                    state={myState(opt)}
                    showTag={answered && opt === current.correct ? t('wn.tagCorrect') : answered && opt === selected ? t('wn.tagMine') : undefined}
                    onClick={() => chooseOption(opt)}
                    disabled={!!answered}
                    testId={`wrong-review-option-${i}`}
                  />
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center' }}>
                {!revealed ? (
                  <GameStageButton variant="primary" size="lg" onClick={() => setRevealed(true)} data-testid="wrong-review-reveal">
                    {t('wn.reveal')}
                  </GameStageButton>
                ) : (
                  <>
                    <GameFeedbackBanner
                      type="info"
                      title={`${t('wn.tagCorrect')}: ${current.correct}`}
                      desc={current.explanation || undefined}
                    />
                    <p className="hint" style={{ margin: '10px 0 6px' }}>{t('fsrs.rating.hint')}</p>
                    <div className="gopt-grid" style={{ marginTop: 4 }}>
                      {RATING_BUTTONS.map(({ rating, variant }) => (
                        <GameStageButton
                          key={rating}
                          variant={variant}
                          size="lg"
                          onClick={() => rateFlashcard(rating)}
                          data-testid={`fsrs-rate-${rating}`}
                        >
                          <span>{t(`fsrs.rating.${rating}`)}</span>
                          <span style={{ fontSize: 11, opacity: 0.8, marginLeft: 6 }}>
                            {ratingPreview?.[rating] ? dueLabelMs(ratingPreview[rating].due, now, t) : ''}
                          </span>
                        </GameStageButton>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {answered && (
              <div style={{ marginTop: 16 }}>
                <GameFeedbackBanner
                  type={answered === 'correct' ? 'success' : 'danger'}
                  title={answered === 'correct'
                    ? (lastGrade?.graduated ? t('fsrs.graduated') : `✅ ${t('fsrs.next', { when: lastGrade?.label || '' })}`)
                    : t('wn.wrongAnswer', { a: current.correct })}
                  desc={current.explanation || undefined}
                />
                {lastGrade && !lastGrade.graduated ? (
                  <p className="hint" data-testid="fsrs-next-due" style={{ marginTop: 6 }}>
                    📅 {t('fsrs.next', { when: lastGrade.label })}
                  </p>
                ) : null}
                <GameStageButton variant="primary" size="lg" block onClick={() => advance()} data-testid="wrong-review-next">
                  {qi + 1 >= queue.length ? t('wn.seeResult') : t('wn.next')}
                </GameStageButton>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </GameStageShell>
    );
  }

  // ── 복습 결과 화면 ─────────────────────────────────────────────────────
  const again = sessionStats.wrongItems || [];
  const total = sessionStats.total || 1;
  const accuracy = Math.round((sessionStats.correct / total) * 100);
  return (
    <GameStageShell
      title={t('wn.done')}
      emoji="🏆"
      subtitle={t('wn.doneSub')}
      backTo="/wrong-notebook"
      backLabel={t('wn.title')}
      current={1}
      total={1}
      testId="wrong-review-done"
    >
      <div className="gcomp-tiles" style={{ marginTop: 0 }}>
        <div className="gcomp-tile"><div className="v ok">{sessionStats.correct}</div><div className="k">{t('wn.correctCount')}</div></div>
        <div className="gcomp-tile"><div className="v bad">{sessionStats.wrong}</div><div className="k">{t('wn.againCount')}</div></div>
        <div className="gcomp-tile"><div className="v acc">{accuracy}%</div><div className="k">{t('wn.accuracy')}</div></div>
        <div className="gcomp-tile"><div className="v">{total}</div><div className="k">{t('wn.solved')}</div></div>
      </div>

      {/* 망각곡선이 정한 다음 복습 일정 */}
      <div className="gcomp-card" data-testid="fsrs-done-plan">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CalendarClock size={18} aria-hidden="true" /> {t('fsrs.doneTitle')}
        </h3>
        <p className="hint">
          {t('fsrs.doneReview', { n: sessionStats.total })}
          {' · '}
          {t('fsrs.plan', { today: schedule.today, soon: schedule.soon, later: schedule.later })}
        </p>
      </div>

      {again.length > 0 && (
        <div className="gcomp-card">
          <h3>📝 {t('wn.leftWrong')}</h3>
          <p className="hint">{t('wn.leftWrongHint')}</p>
          <WrongAnswerNotebook items={again} showGameType />
        </div>
      )}

      <div className="gcomp-tools">
        {again.length > 0 && (
          <GameStageButton variant="primary" size="lg" onClick={() => startQuiz(again)} data-testid="wrong-review-retry">
            <RotateCcw size={18} /> {t('wn.startAll', { n: again.length })}
          </GameStageButton>
        )}
        <GameStageButton size="lg" onClick={() => { setItems(loadWrongNotebook()); setMode('list'); }}>
          <BookOpen size={18} /> {t('wn.backNotebook')}
        </GameStageButton>
        <GameStageButton size="lg" onClick={() => navigate('/games')}>
          <ArrowLeft size={18} /> {t('wn.backGames')}
        </GameStageButton>
      </div>
    </GameStageShell>
  );
}
