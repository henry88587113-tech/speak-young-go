import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, RotateCcw, ArrowLeft, BookOpen, Play } from 'lucide-react';
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner, GameStageButton, OPTION_LETTERS } from '@/components/games/GameStageShell';
import WrongAnswerNotebook from '@/components/games/WrongAnswerNotebook';
import UsageGuideButton from '@/components/help/UsageGuide';
import {
  loadWrongNotebook, removeWrongAnswer, clearWrongNotebook, gameTypeLabel,
  buildNotebookStats,
} from '@/lib/wrongAnswerNotebook';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';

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

export default function WrongNotebookPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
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

  // ?game=... 로 들어오면 바로 복습 시작
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (searchParams.get('start') !== '1' || items.length === 0) return;
    autoStartedRef.current = true;
    startQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const gameTypes = useMemo(() => Array.from(new Set(items.map((it) => it.gameType).filter(Boolean))), [items]);
  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((it) => it.gameType === filter)),
    [items, filter],
  );

  const current = queue[qi] || null;
  const currentOptions = useMemo(
    () => (current ? optionsFor(current) : []),
    [current],
  );
  const isMcq = currentOptions.length >= 2;

  function startQuiz(resumeItems) {
    const source = Array.isArray(resumeItems) ? resumeItems : filtered;
    if (source.length === 0) return;
    setQueue(shuffle(source));
    setQi(0);
    setSelected(null);
    setAnswered(null);
    setRevealed(false);
    selectedRef.current = null;
    setSessionStats({ correct: 0, wrong: 0, total: 0, wrongItems: [] });
    setMode('quiz');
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
      selectedRef.current = null;
      setSessionStats(stats);
    }
  }

  function chooseOption(opt) {
    if (answered || !current) return;
    selectedRef.current = opt;
    setSelected(opt);
    const ok = opt === current.correct;
    setAnswered(ok ? 'correct' : 'wrong');
    const nextStats = ok
      ? { ...sessionStats, correct: sessionStats.correct + 1, total: sessionStats.total + 1,
          wrongItems: sessionStats.wrongItems.map((w) => (w.key === current.key ? { ...w, fixed: true } : w)) }
      : { ...sessionStats, wrong: sessionStats.wrong + 1, total: sessionStats.total + 1,
          wrongItems: [...sessionStats.wrongItems, current] };
    setSessionStats(nextStats);
    if (ok) {
      // 맞힌 문항은 누적 오답노트에서 졸업시킨다.
      removeWrongAnswer(current.key);
    }
  }

  function gradeFlashcard(ok) {
    if (!current) return;
    const nextStats = ok
      ? { ...sessionStats, correct: sessionStats.correct + 1, total: sessionStats.total + 1 }
      : { ...sessionStats, wrong: sessionStats.wrong + 1, total: sessionStats.total + 1,
          wrongItems: [...sessionStats.wrongItems, current] };
    setSessionStats(nextStats);
    if (ok) removeWrongAnswer(current.key);
    advance(nextStats);
  }

  function handleClear() {
    if (!window.confirm('누적 오답노트를 모두 비울까요? (되돌릴 수 없어요)')) return;
    clearWrongNotebook();
    setItems([]);
    setFilter('all');
    setMode('list');
  }

  // ── 목록 화면 ──────────────────────────────────────────────────────────
  if (mode === 'list') {
    return (
      <GameStageShell
        title="오답노트"
        emoji="📝"
        subtitle={`누적 오답 ${items.length}개 · 틀린 문제만 모아 다시 풀어요`}
        backTo="/games"
        backLabel="게임 목록"
        current={Math.max(1, items.length)}
        total={Math.max(1, items.length)}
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
            <div className="t">아직 기록된 오답이 없어요</div>
            <div className="s">게임에서 틀리면 이곳에 자동으로 모여요.</div>
            <div style={{ marginTop: 18 }}>
              <Link to="/games" className="gbtn is-primary" style={{ textDecoration: 'none' }}>게임 하러 가기</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="gcomp-tiles" style={{ marginTop: 0, marginBottom: 14 }} data-testid="wrong-notebook-stats">
              <div className="gcomp-tile">
                <div className="v" data-testid="wrong-stats-attempted">{notebookStats.attempted}</div>
                <div className="k">전체 푼 문제</div>
              </div>
              <div className="gcomp-tile">
                <div className="v bad" data-testid="wrong-stats-wrong">{notebookStats.wrong}</div>
                <div className="k">오답</div>
              </div>
              <div className="gcomp-tile">
                <div className="v acc" data-testid="wrong-stats-accuracy">{notebookStats.accuracy}%</div>
                <div className="k">정답률</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
              <button
                type="button"
                className={`gq-chip ${filter === 'all' ? '' : 'is-plain'}`}
                style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                onClick={() => setFilter('all')}
              >
                전체 {items.length}
              </button>
              {gameTypes.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`gq-chip ${filter === g ? '' : 'is-plain'}`}
                  style={{ border: 'none', cursor: 'pointer', fontSize: 13 }}
                  onClick={() => setFilter(g)}
                >
                  {gameTypeLabel(g)} {items.filter((it) => it.gameType === g).length}
                </button>
              ))}
            </div>

            <div className="gcomp-tools" style={{ marginTop: 0, marginBottom: 16 }}>
              <GameStageButton variant="primary" size="lg" onClick={() => startQuiz()} disabled={filtered.length === 0} data-testid="start-wrong-review">
                <Play size={18} /> 틀린 문제만 다시 풀기 ({filtered.length})
              </GameStageButton>
              <GameStageButton variant="danger" onClick={handleClear}>
                <Trash2 size={16} /> 오답노트 비우기
              </GameStageButton>
            </div>

            <WrongAnswerNotebook items={filtered} showGameType />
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
        title={`오답 복습 · ${gameTypeLabel(current.gameType)}`}
        emoji="📝"
        subtitle="틀린 문제만 다시 풀기"
        backTo="/wrong-notebook"
        backLabel="오답노트"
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
              chip={`Q${qi + 1} · ${gameTypeLabel(current.gameType)}`}
              chips={[{ label: isMcq ? '알맞은 답을 고르세요' : '떠올린 뒤 정답을 확인하세요', plain: true }]}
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
                    showTag={answered && opt === current.correct ? '정답' : answered && opt === selected ? '내가 고른 답' : undefined}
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
                    정답 보기
                  </GameStageButton>
                ) : (
                  <>
                    <GameFeedbackBanner
                      type="info"
                      title={`정답: ${current.correct}`}
                      desc={current.explanation || undefined}
                    />
                    <div className="gopt-grid" style={{ marginTop: 12 }}>
                      <GameStageButton variant="success" size="lg" onClick={() => gradeFlashcard(true)} data-testid="wrong-review-got-it">
                        맞혔어요
                      </GameStageButton>
                      <GameStageButton variant="danger" size="lg" onClick={() => gradeFlashcard(false)}>
                        다시 외울게요
                      </GameStageButton>
                    </div>
                  </>
                )}
              </div>
            )}

            {answered && (
              <div style={{ marginTop: 16 }}>
                <GameFeedbackBanner
                  type={answered === 'correct' ? 'success' : 'danger'}
                  title={answered === 'correct' ? '정답이에요! 오답노트에서 졸업했어요.' : `아쉬워요! 정답은 "${current.correct}"`}
                  desc={current.explanation || undefined}
                />
                <GameStageButton variant="primary" size="lg" block onClick={() => advance()} data-testid="wrong-review-next">
                  {qi + 1 >= queue.length ? '결과 보기' : '다음 문제'}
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
      title="오답 복습 완료"
      emoji="🏆"
      subtitle="틀린 문제만 다시 풀기 결과"
      backTo="/wrong-notebook"
      backLabel="오답노트"
      current={1}
      total={1}
      testId="wrong-review-done"
    >
      <div className="gcomp-tiles" style={{ marginTop: 0 }}>
        <div className="gcomp-tile"><div className="v ok">{sessionStats.correct}</div><div className="k">맞힌 문제</div></div>
        <div className="gcomp-tile"><div className="v bad">{sessionStats.wrong}</div><div className="k">다시 외울 문제</div></div>
        <div className="gcomp-tile"><div className="v acc">{accuracy}%</div><div className="k">정답률</div></div>
        <div className="gcomp-tile"><div className="v">{total}</div><div className="k">푼 문제</div></div>
      </div>

      {again.length > 0 && (
        <div className="gcomp-card">
          <h3>📝 아직 남은 오답</h3>
          <p className="hint">틀린 문제만 다시 풀어 볼 수 있어요.</p>
          <WrongAnswerNotebook items={again} showGameType />
        </div>
      )}

      <div className="gcomp-tools">
        {again.length > 0 && (
          <GameStageButton variant="primary" size="lg" onClick={() => startQuiz(again)} data-testid="wrong-review-retry">
            <RotateCcw size={18} /> 틀린 문제만 다시 풀기 ({again.length})
          </GameStageButton>
        )}
        <GameStageButton size="lg" onClick={() => { setItems(loadWrongNotebook()); setMode('list'); }}>
          <BookOpen size={18} /> 오답노트로 돌아가기
        </GameStageButton>
        <GameStageButton size="lg" onClick={() => navigate('/games')}>
          <ArrowLeft size={18} /> 게임 목록
        </GameStageButton>
      </div>
    </GameStageShell>
  );
}
