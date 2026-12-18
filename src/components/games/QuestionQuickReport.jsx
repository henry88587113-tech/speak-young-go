import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { reportQuestionIssue } from '@/lib/errorReporter';

/**
 * 🐛 1초 문항 신고 — 게임 화면에서 그 자리에서 바로 누르는 버튼 (영고)
 *
 * 왜 필요한가
 *  · 학습자가 오타·이상한 보기·복수 정답을 발견해도 신고 창에 설명을 쓰게 하면 대부분 넘어간다.
 *    그래서 한 번(1초) 누르면 지금 화면의 문제가 그대로 접수된다.
 *  · 두 곳에 남긴다.
 *      ① 영고 QuestionIssueReport — 관리자 화면에서 바로 확인·처리(상태 변경)
 *      ② 관제탑이 읽는 Firestore bug_reports — 4개 사이트 신고를 한 곳에서 본다
 */

function readVisibleQuestionText() {
  if (typeof document === 'undefined') return '';
  const selectors = [
    '[data-question-prompt]',
    '[data-testid="wrong-review-prompt"]',
    '.gq-prompt',
    '.gq-card p',
    'main p.text-lg',
    '[data-testid="image-click-picture"]',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    const text = el?.textContent?.replace(/\s+/g, ' ').trim();
    if (text) return text.slice(0, 300);
  }
  // 카드 뒤집기처럼 문제 문장이 없는 게임 — 뒤집혀 보이는 카드 글자를 적고, 없으면 게임 제목을 적는다.
  // (예전에는 어느 게임에서든 "(화면에서 읽지 못함)" 으로만 접수됐다 — 2026-12-18)
  const cards = [...document.querySelectorAll('.game-stage .gopt-grid button')]
    .map((b) => b.textContent.replace(/\s+/g, ' ').trim())
    .filter((text) => text && text !== '?' && text !== '✓' && text !== '✕');
  if (cards.length) return `카드: ${cards.slice(0, 4).join(', ')}`.slice(0, 300);
  const title = document.querySelector('.game-stage .gsh-title')?.textContent?.trim();
  if (title) return title.slice(0, 300);
  return '';
}

export default function QuestionQuickReport({ gameType = '', className = '' }) {
  const [state, setState] = useState('idle'); // idle | sending | done | error

  const handleClick = async () => {
    if (state === 'sending') return;
    setState('sending');
    const prompt = readVisibleQuestionText();
    const route = typeof location !== 'undefined' ? (location.hash || location.pathname) : '';
    try {
      await base44.entities.QuestionIssueReport.create({
        game_type: gameType || '',
        prompt,
        route,
        status: 'pending',
        source: 'student-1tap',
        created_date: new Date().toISOString(),
      });
    } catch (e) {
      /* 영고 DB 저장 실패해도 관제탑 신고는 계속 시도한다 */
    }
    const res = await reportQuestionIssue({
      site: 'younggo',
      game: gameType || '학습게임',
      question: prompt,
      note: `문항 신고 (${route})`,
    });
    setState(res?.ok ? 'done' : 'error');
    setTimeout(() => setState('idle'), 2600);
  };

  const label = state === 'sending' ? '보내는 중…'
    : state === 'done' ? '✅ 접수됐어요'
      : state === 'error' ? '잠시 뒤 다시'
        : '🐛 문항 신고';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === 'sending'}
      data-testid="quick-question-report"
      title="이 문제가 이상해요? 한 번 누르면 지금 문제가 그대로 접수됩니다"
      aria-label="문항 신고"
      className={`gsh-pill ${className}`.trim()}
      style={{
        border: '1px solid rgba(148,163,184,.5)',
        background: state === 'done' ? 'rgba(16,185,129,.12)' : 'transparent',
        color: state === 'done' ? '#059669' : undefined,
        cursor: state === 'sending' ? 'default' : 'pointer',
        fontWeight: 800,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </button>
  );
}
