import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { getGameTutorial, shouldAutoShowTutorial, tutorialUi } from "@/lib/gameTutorials";

/**
 * 2026-12-26 🎮 게임 화면 하나에 붙이는 인터랙티브 튜토리얼 훅.
 *
 *   const tutorial = useGameTutorial("typing", { ready: !loading && !isComplete });
 *   <GameStageShell tutorial={tutorial} ...>          ← [?] 다시보기 버튼 + 오버레이
 *   if (tutorial.open) return;                         ← 타이머 일시정지(카운트다운 effect)
 *   if (tutorial.isOpenRef.current) return;            ← setInterval 콜백 안에서 남은 시간 유지하며 정지
 *
 *  · 처음 1번만 자동 표시(localStorage syg.tutorial.v1.{gameKey}) — ready 가 true 일 때만.
 *  · [?] 버튼은 저장값과 무관하게 언제든 다시 연다.
 *  · liveMatch(실시간 대전 방)에서는 자동 표시하지 않는다(수동 [?] 로만).
 */
export function useGameTutorial(gameKey, { auto = true, liveMatch = false, ready = true } = {}) {
  const { lang } = useI18n();
  const hasTutorial = Boolean(getGameTutorial(gameKey));
  const [open, setOpen] = useState(false);
  const isOpenRef = useRef(false);
  isOpenRef.current = open;
  const autoTriedRef = useRef(new Set());

  useEffect(() => {
    if (!hasTutorial || !ready) return;
    if (autoTriedRef.current.has(gameKey)) return;
    autoTriedRef.current.add(gameKey);
    if (shouldAutoShowTutorial({ gameKey, liveMatch, auto })) setOpen(true);
  }, [hasTutorial, ready, gameKey, liveMatch, auto]);

  const openTutorial = useCallback(() => {
    if (hasTutorial) setOpen(true);
  }, [hasTutorial]);
  const closeTutorial = useCallback(() => setOpen(false), []);
  const helpLabel = useMemo(() => tutorialUi("help", lang), [lang]);

  return useMemo(
    () => ({
      gameKey,
      hasTutorial,
      open,
      isOpenRef,
      openTutorial,
      closeTutorial,
      helpLabel,
    }),
    [gameKey, hasTutorial, open, openTutorial, closeTutorial, helpLabel],
  );
}

export default useGameTutorial;
