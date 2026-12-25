/**
 * GameStageShell.jsx — 영고 모든 학습게임 공통 고퀄리티·고가독성 게임창.
 *
 *  · html[data-game-theme="A|B|C"] 로 토큰이 바뀌고, 이 컴포넌트는 그 토큰을 쓴다.
 *  · 상단 바(뒤로가기 · 아이콘 · 제목 · 점수/콤보/타이머 배지 · 진행률 바)
 *    + 본문(문항 카드/보기 2×2/피드백 배너) + 하단 바.
 *  · 함께 내보내는 조각:
 *      GameOptionButton  — 보기 카드(번호 배지 · 정답/오답/선택 상태 · 태그)
 *      GameQuestionCard  — 문항 카드(유형 칩 + 큰 문제)
 *      GameFeedbackBanner — 정답/오답 피드백 배너
 *      GameStageButton   — 테마 버튼
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Swords, Trophy, Clock } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useGameUiTheme } from '@/lib/gameUiTheme';
import { fireComboConfetti } from '@/lib/confetti';
import QuestionQuickReport from '@/components/games/QuestionQuickReport';
import GameTutorialOverlay from '@/components/tutorial/GameTutorialOverlay';
import { TutorialContext } from '@/components/tutorial/TutorialContext';
import ScorePop from '@/components/games/ScorePop';
import { createScorePopState, stepScorePop } from '@/lib/scorePop';

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/* ✓ · ✕ 같은 글자는 글꼴에 없으면 ☒·네모로 깨진다 — 상태 표시는 SVG로 그린다 */
function StateIcon({ kind, size = 16 }) {
  return kind === 'check' ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function GameStageButton({ children, variant = 'default', size, block, className = '', ...rest }) {
  const cls = [
    'gbtn',
    variant === 'primary' ? 'is-primary' : '',
    variant === 'danger' ? 'is-danger' : '',
    variant === 'success' ? 'is-success' : '',
    size === 'lg' ? 'is-lg' : '',
    block ? 'is-block' : '',
    className,
  ].filter(Boolean).join(' ');
  return <button type="button" className={cls} {...rest}>{children}</button>;
}

export function GameQuestionCard({ chip, chips, children, className = '', style }) {
  return (
    <div className={`gq-card ${className}`} style={style}>
      {(chip || (chips && chips.length > 0)) && (
        <div className="gq-chip-row">
          {chip ? <span className="gq-chip">{chip}</span> : null}
          {(chips || []).map((c, i) => (
            <span key={i} className={`gq-chip ${c.plain ? 'is-plain' : ''}`}>{c.label ?? c}</span>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

export function GameFeedbackBanner({ type = 'info', title, desc, icon, children, testId }) {
  const tone = type === 'success' ? 'is-success' : type === 'danger' ? 'is-danger' : 'is-info';
  return (
    <div className={`gfb ${tone}`} role="status" aria-live="polite" data-testid={testId || 'game-feedback'}>
      <span className="gfb-icon" aria-hidden="true">
        {icon || (type === 'success' ? <StateIcon kind="check" size={18} /> : type === 'danger' ? <StateIcon kind="cross" size={18} /> : 'i')}
      </span>
      <div style={{ minWidth: 0 }}>
        {title && <p className="gfb-title">{title}</p>}
        {desc && <p className="gfb-desc">{desc}</p>}
        {children}
      </div>
    </div>
  );
}

/**
 * 보기 카드 (2×2 큰 버튼).
 * @param {object} props
 *   label    — 보기 글자 (예: 'was doing')
 *   index    — 0-based 순서 (A/B/C/D 배지, 시안 B 컬러 번호 1~4)
 *   state    — 'idle' | 'selected' | 'correct' | 'wrong' | 'dim'
 *   showTag  — '정답' | '내가 고른 답' | undefined
 */
export function GameOptionButton({ label, index = 0, state = 'idle', showTag, onClick, disabled, testId, style }) {
  const cls = ['gopt'];
  if (state === 'selected') cls.push('is-selected');
  if (state === 'correct') cls.push('is-correct');
  if (state === 'wrong') cls.push('is-wrong');
  if (state === 'dim') cls.push('is-dim');
  // 시안 A·C 는 알파벳(A·B·C·D), 시안 B 는 1~4 번호
  const theme = useGameUiTheme();
  const badge = theme === 'B' ? String(index + 1) : OPTION_LETTERS[index % OPTION_LETTERS.length];
  /* 띄어쓰기가 없는 한 단어 보기는 좁은 폰 화면에서도 한 줄로 보여 준다 */
  const singleWord = typeof label === 'string' && !/\s/.test(label.trim());
  return (
    <button
      type="button"
      className={cls.join(' ')}
      data-idx={index}
      data-state={state}
      data-single-word={singleWord ? 'true' : 'false'}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      style={style}
    >
      {showTag && <span className="gopt-tag">{showTag}</span>}
      <span className="gopt-badge" aria-hidden="true">{badge}</span>
      <span className="gopt-text">{label}</span>
      {state === 'correct' && <span className="gopt-state" aria-hidden="true"><StateIcon kind="check" size={15} /></span>}
      {state === 'wrong' && <span className="gopt-state" aria-hidden="true"><StateIcon kind="cross" size={15} /></span>}
    </button>
  );
}

export default function GameStageShell({
  title,
  emoji = '🎮',
  subtitle,
  score,
  combo,
  current = 1,
  total = 1,
  correctCount = 0,
  incorrectCount = 0,
  accuracy,
  timer,
  timerText,
  timerDangerAt,
  isExamMode,
  hideStats = false,
  teamMode,
  backTo = '/games',
  backLabel,
  onBack,
  feedback,
  children,
  footer,
  narrow,
  showHeader = true,
  bodyClassName = '',
  headerExtra,
  gameType = '',
  testId = 'game-stage',
  // 🎮 인터랙티브 튜토리얼 — useGameTutorial(gameKey) 반환값을 그대로 넘긴다.
  //    넘기면 상단 배지 줄에 [?] 다시보기 버튼과 단계별 오버레이가 붙는다.
  tutorial = null,
}) {
  const { t, tk } = useI18n();
  const theme = useGameUiTheme();
  const acc = accuracy !== undefined
    ? accuracy
    : (correctCount + incorrectCount) > 0
      ? Math.max(0, Math.min(100, Math.round((correctCount / (correctCount + incorrectCount)) * 100)))
      : 0;
  const safeTotal = Math.max(1, total || 1);
  const hasTotal = Number(total) > 0;
  const progress = hasTotal ? Math.max(0, Math.min(100, (Math.min(current, safeTotal) / safeTotal) * 100)) : 0;
  const isUrgent = isExamMode && timer !== undefined && timer <= (timerDangerAt ?? 5);
  const displayTitle = title ? (typeof title === 'string' ? tk(title) : title) : '';

  // ── 문항 전환 시 이전 보기의 초록색 테두리(호버/포커스)가 남지 않게 한다 ──────────
  //  마우스가 같은 자리에 있으면 다음 문항의 보기가 곧바로 :hover 테두리를 그려서
  //  "이전 선택지가 아직 선택된 것처럼" 보였다(2026-12-17 수정).
  //  문항이 바뀌면 ① 포커스를 풀고 ② 잠깐 동안(data-pointer="idle") hover 효과를 끈다.
  //  실제 마우스·터치가 움직이면 다시 켠다.
  const [pointerIdle, setPointerIdle] = useState(false);
  // 콤보 5·10·15… 마다 작은 폭죽 — 화면을 가리지 않게 상단에서 짧게.
  // (동작 줄이기 사용자는 lib/confetti 가 알아서 건너뛴다)
  useEffect(() => {
    if (typeof combo !== 'number') return;
    if (combo >= 5 && combo % 5 === 0) fireComboConfetti();
  }, [combo]);
  // 🃏 2026-12-26 고스톱 손맛 — 정답 수가 올라가는 순간만 [ +10 · 연속 콤보 ] 팝업 + 탁 붙는 애니메이션
  const popStateRef = useRef(createScorePopState());
  const popTimerRef = useRef(null);
  const [scorePop, setScorePop] = useState(null);
  useEffect(() => {
    const { state, pop } = stepScorePop(popStateRef.current, {
      score,
      correctCount,
      wrongCount: incorrectCount,
    });
    popStateRef.current = state;
    if (!pop) return undefined;
    setScorePop({ ...pop, id: `${Date.now()}-${Math.random()}` });
    if (popTimerRef.current) clearTimeout(popTimerRef.current);
    popTimerRef.current = setTimeout(() => setScorePop(null), 720);
    return undefined;
  }, [score, correctCount, incorrectCount]);
  useEffect(() => () => {
    if (popTimerRef.current) clearTimeout(popTimerRef.current);
  }, []);
  useEffect(() => {
    setPointerIdle(true);
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      const el = document.activeElement;
      if (el.closest && el.closest('.game-stage')) el.blur();
    }
    // 실제로 마우스·터치가 움직이거나 키를 누를 때만 hover 를 다시 켠다.
    const wake = () => setPointerIdle(false);
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [current]);

  return (
    <div
      className="game-stage"
      data-game-theme={theme}
      data-testid={testId}
      data-pointer={pointerIdle ? 'idle' : 'active'}
    >
      <div className={`game-stage-frame ${narrow ? 'is-narrow' : ''}`}>
        {showHeader && (
          <header className="gsh-head">
            <div className="gsh-head-row">
              <div className="gsh-head-left">
                {onBack ? (
                  <button type="button" className="gsh-back" onClick={onBack}>
                    <ArrowLeft size={15} /> {t('gh.back')}
                  </button>
                ) : (
                  <Link to={backTo} className="gsh-back">
                    <ArrowLeft size={15} /> {backLabel || t('gh.back')}
                  </Link>
                )}
                <span className="gsh-icon" aria-hidden="true">{emoji}</span>
                <div style={{ minWidth: 0 }}>
                  <h1 className="gsh-title">{displayTitle}</h1>
                  <p className="gsh-sub">
                    {subtitle || `${current} / ${safeTotal}`}
                  </p>
                </div>
              </div>
              <div className="gsh-pills">
                {tutorial?.hasTutorial ? (
                  <button
                    type="button"
                    className="gsh-help"
                    data-testid="tutorial-help-btn"
                    onClick={tutorial.openTutorial}
                    aria-label={tutorial.helpLabel}
                    title={tutorial.helpLabel}
                  >
                    ?
                  </button>
                ) : null}
                {headerExtra}
                <QuestionQuickReport gameType={gameType} />
                {teamMode && (
                  <Link to="/team-battle" className="gsh-pill" style={{ textDecoration: 'none' }}>
                    <Swords size={14} /> {t('gh.toTeam')}
                  </Link>
                )}
                {isExamMode && timer !== undefined && (
                  <span className={`gsh-pill ${isUrgent ? 'is-danger' : 'is-strong'}`} data-testid="game-timer">
                    <Clock size={15} /> {timerText || `${timer}s`}
                  </span>
                )}
                {score !== undefined && (
                  <span className="gsh-pill is-strong" data-testid="game-score">
                    <Trophy size={15} /> {Number(score || 0).toLocaleString()}
                  </span>
                )}
                {combo >= 2 && (
                  <span className="gsh-pill">🔥 {t('gh.combo', { n: combo })}</span>
                )}
                {!hideStats && (
                  <span className="gsh-pill" data-testid="game-stats">
                    <span style={{ color: 'var(--g-success)', display: 'inline-flex' }}><StateIcon kind="check" size={13} /></span> {correctCount}
                    <span style={{ margin: '0 4px', opacity: 0.35 }}>·</span>
                    <span style={{ color: 'var(--g-danger)', display: 'inline-flex' }}><StateIcon kind="cross" size={13} /></span> {incorrectCount}
                    <span style={{ margin: '0 4px', opacity: 0.35 }}>·</span> 🎯 {acc}%
                  </span>
                )}
              </div>
            </div>
            <div className="gsh-progress">
              <div className="gsh-progress-track" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
                <div className="gsh-progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <span className="gsh-progress-label">
                <b>{hasTotal ? Math.min(current, safeTotal) : 0}</b> / {hasTotal ? safeTotal : 0}
              </span>
            </div>
          </header>
        )}

        <div className={`gsh-body ${scorePop ? 'gs-hit' : ''} ${bodyClassName}`}>
          {feedback}
          <TutorialContext.Provider value={tutorial}>{children}</TutorialContext.Provider>
        </div>

        {/* 🃏 정답 순간 탁 붙는 점수 팝업 (+10 · 연속 콤보) */}
        {scorePop ? (
          <ScorePop key={scorePop.id} show points={scorePop.points} combo={scorePop.combo} />
        ) : null}

        {footer && <footer className="gsh-foot">{footer}</footer>}
      </div>

      {/* 🎮 단계별 인터랙티브 튜토리얼 오버레이 */}
      {tutorial?.hasTutorial ? (
        <GameTutorialOverlay
          gameKey={tutorial.gameKey}
          open={tutorial.open}
          onClose={tutorial.closeTutorial}
        />
      ) : null}
    </div>
  );
}
