import React, { useCallback, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { recordGameComplete } from "@/lib/rewards";
import { recordUnifiedSession } from "@/lib/unifiedHistory";
import { saveGameResult, generateGameSessionId } from "@/lib/saveGameResult";
import { mountSpellingBee } from "@/lib/spellingBeeEngine";

/**
 * 🐝 한·영 스펠링 비 (BattleLingo Spelling Bee) — 영고 정식판 (#/game/spelling-bee)
 *
 * 2026-12-29 정식 탑재 — 배틀링고·영고·말문클릭 공용 엔진(spellingBeeEngine.js) + 120단어(spellingBeeData.js)
 *  · English 60단어(easy/medium/hard 각 20 · 자주 틀리는 철자 포함) + 한국어 60단어(자모 스펠링 비) — 영고는 English 기본
 *  · 채점 = 100% 타일 탭 · 실제 키보드 (음성 인식은 정답 뒤 "🎤 Say it aloud!" 선택 보너스만 · 하트·점수 차감 0)
 *  · 3하트 · 콤보 · 20초 타이머(끄기 가능) · 첫 화면 3단계 안내 카드 · 다시 듣기/천천히(0.7×)/뜻/예문(빈칸)
 *  · 정적 MP3 240개(public/spelling-bee-audio · ₩0) · BGM 은 전역 bgmEngine(자동 덕킹·마이크 음소거)
 *  · 한 판을 마치면 학습 보상(recordGameComplete) + 로그인 학생 LearningResult 저장 + 📊 통합 학습 이력
 *    (student_history · site younggo · game spelling-bee) 자동 합산
 */

const PAGE_CSS = `
.sbg-page{max-width:560px;margin:0 auto;padding:0 0 16px}
.sbg-top{display:flex;align-items:center;gap:8px;padding:6px 10px;height:50px}
.sbg-btn{width:42px;height:40px;border-radius:14px;background:#fff;border:2px solid #e3ebf7;font-size:20px;font-weight:800;
  display:flex;align-items:center;justify-content:center;text-decoration:none;color:#1f2a44;cursor:pointer;box-shadow:0 3px 0 #d5e0ee;padding:0}
.sbg-btn:active{transform:translateY(2px);box-shadow:none}
.sbg-ttl{flex:1;min-width:0;font-weight:900;font-size:17px;color:#1f2a44;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
.sbg-ttl small{font-weight:700;color:#5b6b8c;font-size:12px;margin-left:4px}
`;

export default function SpellingBeeGame() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const hostRef = useRef(null);
  const userRef = useRef(null);
  userRef.current = user || null;
  const uiLang = String(lang || "ko").toLowerCase().startsWith("en") ? "en" : "ko";

  const onComplete = useCallback((p) => {
    try {
      const durationSec = Math.max(0, Number(p.durationSec) || 0);
      const accuracy = Math.max(0, Math.min(100, Number(p.accuracy) || 0));
      // 🏆 학습 보상 — 게임을 끝까지 마치면 불꽃·별·XP 적립(이 기기 · 회원·비회원 모두 · 실패해도 게임 흐름 무관)
      try {
        recordGameComplete({ gameType: "spelling-bee", accuracy });
      } catch (e) { /* 무시 */ }
      const u = userRef.current;
      if (u && u.id) {
        // 로그인 학생: LearningResult 저장 + 📊 통합 학습 이력(student_history · site younggo) 자동 합산
        try {
          Promise.resolve(saveGameResult({
            userId: u.id,
            gameType: "spelling-bee",
            score: Number(p.score) || 0,
            correctCount: Number(p.correct) || 0,
            totalCount: Number(p.answered) || 0,
            wrongWords: (p.wrongItems || []).map((w) => w.item),
            timeSpentSeconds: durationSec,
            isExam: false,
            level: String(p.level || ""),
            avgResponseTime: p.answered > 0 ? Math.round((durationSec / p.answered) * 10) / 10 : 0,
            sessionId: generateGameSessionId(u.id, "spelling-bee"),
            answers: [],
          })).catch(() => {});
        } catch (e) { /* 무시 */ }
      } else {
        // 비로그인: 통합 이력 키가 연결돼 있으면 바로 합산 · 없으면 대기열에 저장(연결 시 합산)
        try {
          recordUnifiedSession({
            site: "younggo",
            game: "spelling-bee",
            minutes: Math.max(1, Math.round(durationSec / 60)),
            score: Number(p.score) || 0,
            total: Number(p.answered) || 0,
            accuracy,
            wrongItems: p.wrongItems || [],
            email: "",
          }).catch(() => {});
        } catch (e) { /* 무시 */ }
      }
    } catch (e) { /* 보상·저장 실패는 게임 흐름을 막지 않는다 */ }
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;
    const base = (import.meta.env && import.meta.env.BASE_URL) || "./";
    const inst = mountSpellingBee(el, {
      audioBase: `${base}spelling-bee-audio/`,
      lang: uiLang,
      defaultMode: "en", // 영고 = English Spelling Bee 기본 (첫 화면에서 한국어로 바로 전환 가능)
      defaultLevel: "easy",
      onComplete,
    });
    return () => inst.destroy();
  }, [uiLang, onComplete]);

  return (
    <div className="sbg-page" data-testid="spelling-bee-page" dir="ltr" lang={uiLang}>
      <style>{PAGE_CSS}</style>
      <header className="sbg-top">
        <Link to="/games" className="sbg-btn" aria-label={uiLang === "en" ? "Game list" : "게임 목록"} data-testid="sbg-home-link">🏠</Link>
        <div className="sbg-ttl">🐝 {uiLang === "en" ? "Korean · English Spelling Bee" : "한·영 스펠링 비"}<small>Spelling Bee</small></div>
      </header>
      <div ref={hostRef} data-testid="spelling-bee-host" />
    </div>
  );
}
