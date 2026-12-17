/**
 * WrongAnswerNotebook.jsx — 틀린 문항 목록(문제 · 내 답 빨강 취소선 · 정답 초록 · 해설).
 * GameComplete(종료 화면)와 #/wrong-notebook(누적 오답노트) 페이지에서 함께 쓴다.
 */
import React from 'react';
import { X, Check, Lightbulb } from 'lucide-react';
import { normalizeWrongItem, gameTypeLabel } from '@/lib/wrongAnswerNotebook';

function SentenceWithHighlight({ text, answer }) {
  const src = String(text || '');
  const ans = String(answer || '').trim();
  if (!ans) return src;
  const at = src.toLowerCase().indexOf(ans.toLowerCase());
  if (at < 0) return src;
  return (
    <>
      {src.slice(0, at)}
      <span style={{ color: 'var(--g-success-text)', fontWeight: 900 }}>{src.slice(at, at + ans.length)}</span>
      {src.slice(at + ans.length)}
    </>
  );
}

export default function WrongAnswerNotebook({ items = [], emptyText, showGameType = true, compact = false }) {
  const norm = (items || []).map((it, i) => ({ it: normalizeWrongItem(it), i })).filter((x) => x.it);
  if (norm.length === 0) {
    return (
      <div className="gcomp-perfect">
        <div className="big">🎉</div>
        <div className="t">{emptyText || '틀린 문제가 없어요!'}</div>
      </div>
    );
  }
  return (
    <div className="wrn-list" data-testid="wrong-answer-notebook">
      {norm.map(({ it, i }) => (
        <article className="wrn-item" key={i} data-testid="wrong-note-item">
          <div className="wrn-head">
            <span className="wrn-no">Q{i + 1}</span>
            {showGameType && it.gameType ? (
              <span className="gq-chip is-plain">{gameTypeLabel(it.gameType)}</span>
            ) : null}
            {it.dueLabel ? (
              <span className="gq-chip" data-testid="wrong-note-due">📅 {it.dueLabel}</span>
            ) : null}
            {it.emoji ? <span aria-hidden="true">{it.emoji}</span> : null}
          </div>
          <p className="wrn-prompt">{it.prompt}</p>
          <div className="wrn-answers">
            <div className="wrn-ans my" data-testid="wrong-note-my-answer">
              <span className="k">내 답</span>
              <X size={14} aria-hidden="true" />
              <span className="v">{it.userAnswer}</span>
            </div>
            <div className="wrn-ans correct" data-testid="wrong-note-correct-answer">
              <span className="k">정답</span>
              <Check size={14} aria-hidden="true" />
              <span className="v">{it.correct}</span>
            </div>
          </div>
          {it.example ? (
            <p className="wrn-exp" data-testid="wrong-completed-sentence">
              <b style={{ color: 'var(--g-success-text)' }}>📝 완성 문장</b>{' '}
              <SentenceWithHighlight text={it.example} answer={it.correct} />
            </p>
          ) : null}
          {it.explanation ? (
            <p className="wrn-exp" data-testid="wrong-note-explanation" style={{ marginTop: it.example ? 6 : 0 }}>
              <Lightbulb size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4, color: 'var(--g-warn-text)' }} />
              {it.explanation}
            </p>
          ) : null}
          {!compact && it.choices && it.choices.length > 1 ? null : null}
        </article>
      ))}
    </div>
  );
}
