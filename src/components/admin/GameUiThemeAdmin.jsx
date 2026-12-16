import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, RefreshCw, Save } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  GAME_UI_THEMES, DEFAULT_THEME, saveGameUiTheme, useGameUiTheme,
} from '@/lib/gameUiTheme';

function Preview({ id }) {
  if (id === 'A') {
    return (
      <div className="gt-admin-preview" style={{ background: '#F4F7FB' }}>
        <div className="top" style={{ background: '#FFFFFF', borderBottom: '1px solid #E7ECF3' }}>
          <span className="dot" style={{ background: '#12B76A' }} />
          <span className="bar" style={{ background: '#E6EEF6', maxWidth: 70 }} />
        </div>
        <div className="body">
          <div className="line" style={{ background: '#FFFFFF', border: '1px solid #E7ECF3', height: 18, borderRadius: 8 }} />
          <div className="opts">
            <div className="opt" style={{ background: '#E9F9F0', border: '1.5px solid #12B76A' }} />
            <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E7ECF3' }} />
            <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E7ECF3' }} />
            <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E7ECF3' }} />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'B') {
    return (
      <div className="gt-admin-preview" style={{ background: '#E9F0FA' }}>
        <div className="top" style={{ background: '#FFFDF6', borderBottom: '2px solid #E7DFC8' }}>
          <span className="dot" style={{ background: '#2E6FE0' }} />
          <span className="bar" style={{ background: '#E9E1CC', maxWidth: 70 }} />
        </div>
        <div className="body">
          <div className="line" style={{ background: 'linear-gradient(90deg,#2E6FE0,#1B4C8F)', height: 10 }} />
          <div className="opts">
            <div className="opt" style={{ background: '#2E6FE0', height: 22 }} />
            <div className="opt" style={{ background: '#1E9E5A', height: 22 }} />
            <div className="opt" style={{ background: '#F0A62E', height: 22 }} />
            <div className="opt" style={{ background: '#D6408A', height: 22 }} />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="gt-admin-preview" style={{ background: '#F0F3F9' }}>
      <div className="top" style={{ background: 'linear-gradient(135deg,#0C1A38,#1B3468)', borderBottom: '2px solid #C9A227' }}>
        <span className="dot" style={{ background: '#C9A227' }} />
        <span className="bar" style={{ background: 'rgba(255,255,255,0.25)', maxWidth: 70 }} />
      </div>
      <div className="body">
        <div className="line" style={{ background: '#FFFFFF', border: '1px solid #E2E8F3', height: 18, borderRadius: 8 }} />
        <div className="opts">
          <div className="opt" style={{ background: '#EEF1FF', border: '1.5px solid #3B4FE0' }} />
          <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E2E8F3' }} />
          <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E2E8F3' }} />
          <div className="opt" style={{ background: '#FFFFFF', border: '1.5px solid #E2E8F3' }} />
        </div>
      </div>
    </div>
  );
}

export default function GameUiThemeAdmin({ user }) {
  const liveTheme = useGameUiTheme();
  const [draft, setDraft] = useState(liveTheme);
  const [status, setStatus] = useState('idle'); // idle | saving | saved | local-only
  const [message, setMessage] = useState('');

  useEffect(() => { setDraft(liveTheme); }, [liveTheme]);

  const dirty = draft !== liveTheme;

  const handleSave = async () => {
    setStatus('saving');
    setMessage('');
    const res = await saveGameUiTheme(draft, user?.email || user?.full_name || 'admin');
    if (res.ok) {
      setStatus('saved');
      setMessage(`'${GAME_UI_THEMES.find((t) => t.id === res.theme)?.name || res.theme}' 저장 완료 — Firestore에 저장되어 모든 학생 화면에 실시간 반영됩니다.`);
    } else {
      setStatus('local-only');
      setMessage(`이 브라우저에는 적용했지만 Firestore 저장에 실패했어요 (${res.error}). 네트워크·권한을 확인해 주세요.`);
    }
  };

  const currentMeta = GAME_UI_THEMES.find((t) => t.id === liveTheme) || GAME_UI_THEMES[0];

  return (
    <Card className="p-5" data-testid="game-ui-theme-admin">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2">🎨 게임 UI 테마 선택</h2>
          <p className="text-sm text-muted-foreground mt-1">
            영고의 모든 학습게임(단어·유의어·문맥어휘·빈칸·듣기·타이핑·모의고사 등)에 적용됩니다.
            선택하면 Firestore 설정 문서에 저장되고, 학생 게임 화면에 <b>실시간</b> 반영돼요.
          </p>
        </div>
        <div className="text-right text-xs font-bold text-muted-foreground whitespace-nowrap">
          현재 적용 중<br />
          <span className="text-sm text-primary" data-testid="current-game-theme">{currentMeta.name}</span>
          <br />
          <span className="font-normal">기본값: 시안 A · 클린 화이트</span>
        </div>
      </div>

      <div className="gt-admin-grid" role="radiogroup" aria-label="게임 UI 테마 선택">
        {GAME_UI_THEMES.map((t) => {
          const active = draft === t.id;
          const isLive = liveTheme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`theme-option-${t.id}`}
              className={`gt-admin-card ${active ? 'is-active' : ''}`}
              onClick={() => { setDraft(t.id); setStatus('idle'); setMessage(''); }}
            >
              <Preview id={t.id} />
              <div className="gt-admin-name">
                {t.name}
                {active && <span className="gt-admin-check"><Check size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> 선택</span>}
                {isLive && <span className="gt-admin-check" style={{ background: '#12B76A' }}>적용 중</span>}
              </div>
              <div className="gt-admin-desc">{t.desc}</div>
              <div className="flex gap-1 mt-2">
                {t.swatch.map((c, i) => (
                  <span key={i} style={{ width: 16, height: 16, borderRadius: 99, background: c, border: '1px solid rgba(15,23,42,.15)' }} />
                ))}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 flex-wrap mt-5">
        <Button onClick={handleSave} disabled={status === 'saving'} data-testid="theme-save-btn" className="rounded-xl gap-2">
          {status === 'saving' ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {dirty ? `'${GAME_UI_THEMES.find((t) => t.id === draft)?.short}' 테마 저장` : `${GAME_UI_THEMES.find((t) => t.id === draft)?.short} 저장`}
        </Button>
        <Button variant="outline" asChild className="rounded-xl gap-2">
          <a href="#/game/fill-blank" target="_blank" rel="noreferrer">
            <ExternalLink className="w-4 h-4" /> 게임 화면으로 확인
          </a>
        </Button>
        {dirty && (
          <Button variant="ghost" className="rounded-xl" onClick={() => setDraft(liveTheme)}>
            되돌리기
          </Button>
        )}
        <a href="#/game/image-click" target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline">
          이미지 클릭 게임으로 확인
        </a>
        <a href="#/wrong-notebook" target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline">
          오답노트 화면 보기
        </a>
      </div>

      {message && (
        <p
          data-testid="theme-saved-msg"
          className={`mt-3 text-sm font-bold ${status === 'saved' ? 'text-green-600' : 'text-amber-600'}`}
        >
          {status === 'saved' ? '✅ ' : '⚠️ '}{message}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        · 시안 A 클린 화이트 · 시안 B 전자칠판 고가독성 · 시안 C 프리미엄 네이비 — 언제든 다시 바꿀 수 있어요.
      </p>
    </Card>
  );
}
