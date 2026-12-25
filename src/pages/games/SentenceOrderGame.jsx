import React, { useState, useCallback, useRef, useEffect } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { SENTENCES, getSentencesForGrade, shuffleArray } from "../../lib/gameData";
import { loadGameContent, dbLevelToGameLevel } from "../../lib/gameContentLoader";
import { filterLocalContent, gameLevelFromParam } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameStageShell, { GameQuestionCard, GameFeedbackBanner, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { Button } from "@/components/ui/button";
import { RotateCcw, Check } from "lucide-react";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const TOTAL = 8;
const EXAM_TIME_LIMIT = 30;

export default function SentenceOrderGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'study';
  const isExamMode = mode === 'exam';
  const isTeamMode = mode === 'team';
  const isSoloMode = mode === 'solo';
  const isStudyMode = mode === 'study';
  const roomId = searchParams.get("room") || "";
  const myId = user?.id || "";
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  const gameStartTimeRef = useRef(Date.now());
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["sentence-order", user?.id || "guest", gameLevel, category, grade || "-"]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  const resumePendingRef = useRef(Boolean(resumeRef.current?.questions?.length));
  useClearStudyOnLeave(studyKey, isStudyMode);

  // ✅ 모든 게임 상태를 하나의 객체로 관리
  const [noContent, setNoContent] = useState(false);
  const [gameState, setGameState] = useState({
    questions: [],
    current: 0,
    available: [],
    placed: [],
    score: 0,
    correct: 0,
    incorrect: 0,
    feedback: null, // null | "correct" | "wrong"
    isComplete: false,
    timer: EXAM_TIME_LIMIT,
    wrongWords: [],
    processing: false,
  });

  const timerRef = useRef(null);
  const nextTimerRef = useRef(null);
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("sentence_order", {
    ready: !noContent && !gameState.isComplete && gameState.questions.length > 0,
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

  // 문제 초기화
  const initQuestion = (questions, idx) => {
    const q = questions[idx];
    if (!q) return {};
    return {
      available: shuffleArray(q.words.map((w, i) => ({ word: w, id: `${idx}_${i}` }))),
      placed: [],
      feedback: null,
      processing: false,
      timer: EXAM_TIME_LIMIT,
    };
  };

  // 게임 시작
  const startGame = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);

    // 새로고침(F5)으로 돌아온 판 — 저장된 문제·진행도·점수로 이어 간다.
    if (resumePendingRef.current && Array.isArray(resumeRef.current?.questions) && resumeRef.current.questions.length) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      const idx = Math.min(Math.max(0, Number(saved.current) || 0), saved.questions.length - 1);
      setGameState({
        questions: saved.questions,
        current: idx,
        ...initQuestion(saved.questions, idx),
        score: Number(saved.score) || 0,
        correct: Number(saved.correct) || 0,
        incorrect: Number(saved.incorrect) || 0,
        isComplete: false,
        wrongWords: Array.isArray(saved.wrongWords) ? saved.wrongWords : [],
      });
      return;
    }

    const level = gameLevel;
    const dbContents = await loadGameContent({
      gameType: "sentence-order",
      userLevel: level,
      category, grade,
      minCount: TOTAL,
    });
    if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
    let questions;
    if (dbContents) {
      questions = dbContents.slice(0, TOTAL).map(c => ({
        question_id: c.question_id || "",
        level: dbLevelToGameLevel(c.level),
        words: (c.answer || "").split(" ").filter(w => w),
        ko: c.question || "",
      }));
    } else {
      // 학교교재 탭이면 그 학년의 학습 문장(CURRICULUM.sentences)을 먼저 쓴다 — 학년과 다른 문장을 내지 않게.
      const gradeSentences = category === "school" ? getSentencesForGrade(grade) : null;
      const pool = gradeSentences
        ? gradeSentences.map((s, i) => ({ question_id: `school_${grade}_${i}`, level: 1, words: [...s.words], ko: s.ko }))
        : filterLocalContent(SENTENCES, level);
      questions = shuffleArray(pool).slice(0, TOTAL);
    }

    setGameState({
      questions,
      current: 0,
      ...initQuestion(questions, 0),
      score: 0,
      correct: 0,
      incorrect: 0,
      isComplete: false,
      wrongWords: [],
    });
  }, [gameLevel, category, grade]);

  useEffect(() => { startGame(); }, [startGame]);

  // 학습 모드 진행 저장 — 새로고침해도 같은 판으로 돌아온다. 끝나면 지운다.
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!gameState.questions.length) return;
    if (gameState.isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, {
      questions: gameState.questions,
      current: gameState.current,
      score: gameState.score,
      correct: gameState.correct,
      incorrect: gameState.incorrect,
      wrongWords: gameState.wrongWords,
    });
  }, [studyKey, isStudyMode, gameState.questions, gameState.current, gameState.score, gameState.correct, gameState.incorrect, gameState.wrongWords, gameState.isComplete]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "sentence_order");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "sentence_order", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 타이머
  useEffect(() => {
    if (!isExamMode) return;
    if (gameState.isComplete) return;
    if (!gameState.questions.length) return;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      // 🎮 튜토리얼이 열린 동안 시험 모드 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
      setGameState(prev => {
        if (prev.processing || prev.feedback) return prev;
        if (prev.timer <= 1) {
          clearInterval(timerRef.current);
          // 시간초과 처리
          const curQ = prev.questions[prev.current];
          const newWrong = curQ ? [{
            word: curQ.words.join(" "),
            ko: curQ.ko,
            emoji: "📋",
            userAnswer: t("gc2.timeout"),
            correct: curQ.words.join(" "),
            explanation: t("gc2.answerIs", { a: curQ.words.join(" ") }),
            example: curQ.ko
          }] : [];

          const updatedWrongWords = [...prev.wrongWords, ...newWrong];

          // 다음 문제로
          if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
          nextTimerRef.current = setTimeout(() => {
            setGameState(g => {
              const nextIdx = g.current + 1;
              if (nextIdx >= g.questions.length) {
                return { ...g, isComplete: true };
              }
              return {
                ...g,
                current: nextIdx,
                ...initQuestion(g.questions, nextIdx),
              };
            });
          }, 1000);

          return {
            ...prev,
            timer: 0,
            feedback: "wrong",
            incorrect: prev.incorrect + 1,
            wrongWords: updatedWrongWords,
            processing: true,
          };
        }
        return { ...prev, timer: prev.timer - 1 };
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [gameState.current, gameState.isComplete, gameState.questions.length, isExamMode]);

  const addWord = (item) => {
    if (gameState.processing || gameState.feedback) return;
    setGameState(prev => ({
      ...prev,
      placed: [...prev.placed, item],
      available: prev.available.filter(x => x.id !== item.id),
    }));
  };

  const removeWord = (item) => {
    if (gameState.processing || gameState.feedback) return;
    setGameState(prev => ({
      ...prev,
      available: [...prev.available, item],
      placed: prev.placed.filter(x => x.id !== item.id),
    }));
  };

  const resetCurrent = () => {
    if (gameState.processing || gameState.feedback) return;
    const q = gameState.questions[gameState.current];
    if (!q) return;
    setGameState(prev => ({
      ...prev,
      ...initQuestion(prev.questions, prev.current),
    }));
  };

  const checkAnswer = () => {
    if (gameState.processing) return;
    if (timerRef.current) clearInterval(timerRef.current);

    const q = gameState.questions[gameState.current];
    if (!q) return;

    const answer = gameState.placed.map(p => p.word).join(" ");
    const correctAnswer = q.words.join(" ");
    const isCorrect = answer === correctAnswer;
    answersRef.current.push({
      question_id: q.question_id || "",
      question_index: gameState.current,
      user_answer: answer,
      response_time_ms: 0,
      word: correctAnswer,
    });

    const newWrongWords = isCorrect ? gameState.wrongWords : [
      ...gameState.wrongWords,
      {
        word: correctAnswer,
        ko: q.ko,
        emoji: "📋",
        userAnswer: answer,
        correct: correctAnswer,
        prompt: q.ko,
        question_id: q.question_id || "",
        explanation: t("gc2.answerIs", { a: correctAnswer }),
        example: q.ko
      }
    ];

    setGameState(prev => ({
      ...prev,
      feedback: isCorrect ? "correct" : "wrong",
      score: isCorrect ? prev.score + 150 : prev.score,
      correct: isCorrect ? prev.correct + 1 : prev.correct,
      incorrect: isCorrect ? prev.incorrect : prev.incorrect + 1,
      wrongWords: newWrongWords,
      processing: true,
    }));

    // ✅ 핵심: setTimeout에서 state 직접 안쓰고 함수형 업데이트 사용
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    nextTimerRef.current = setTimeout(() => {
      setGameState(prev => {
        const nextIdx = prev.current + 1;
        if (nextIdx >= prev.questions.length) {
          // Firebase 저장 (팀전/개인전)
          if ((isTeamMode || isSoloMode) && roomId && myId) {
            const totalSeconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
            const finalScore = prev.score + (isCorrect ? 150 : 0);
            set(ref(db, `rooms/${roomId}/players/${myId}/score`), finalScore);
            set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
          }
          // 점수 저장
          if (user) {
            const finalScore = prev.score + (isCorrect ? 150 : 0);
            const finalCorrect = prev.correct + (isCorrect ? 1 : 0);
            saveGameResult({
              userId: user.id, gameType: "sentence_order",
              score: finalScore, correctCount: finalCorrect, totalCount: TOTAL,
              wrongWords: prev.wrongWords, timeSpentSeconds: 0,
              isExam: isExamMode, sessionId: sessionIdRef.current,
              answers: answersRef.current,
            }).catch(console.error);
          }
          return { ...prev, isComplete: true };
        }
        return {
          ...prev,
          current: nextIdx,
          ...initQuestion(prev.questions, nextIdx),
        };
      });
    }, isCorrect ? 1000 : 1500);
  };

  const restart = () => { if (studyKey) clearStudyResume(studyKey); resumePendingRef.current = false; startGame(); };

  const restartWrongOnly = () => {
    if (gameState.wrongWords.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    const qs = gameState.wrongWords.map((w) => ({
      question_id: w.question_id || "",
      words: String(w.correct || "").split(" ").filter(Boolean),
      ko: w.prompt || w.ko || w.example || "",
    })).filter((q) => q.words.length > 0);
    if (qs.length === 0) return;
    setGameState({
      questions: qs,
      current: 0,
      ...initQuestion(qs, 0),
      score: 0,
      correct: 0,
      incorrect: 0,
      isComplete: false,
      wrongWords: [],
    });
  };

  // 완료 화면
  if (noContent) return <NoContentMessage gameName="문장 순서 맞추기" />;

  if (gameState.isComplete) {
    return (
      <GameComplete
        score={gameState.score}
        correct={gameState.correct}
        total={gameState.questions.length}
        wrongWords={gameState.wrongWords}
        gameType="sentence_order"
        onRestart={restart}
        onRestartWrongOnly={restartWrongOnly}
      />
    );
  }

  // 로딩
  if (!gameState.questions.length) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-400">{t("gc2.loadingShort")}</div>
      </div>
    );
  }

  const q = gameState.questions[gameState.current];
  if (!q) return null;

  const totalNow = gameState.questions.length;
  const isCorrectFb = gameState.feedback === "correct";
  const isWrongFb = gameState.feedback === "wrong";
  const feedbackNode = isCorrectFb ? (
    <GameFeedbackBanner type="success" title={t("gc2.correctPraise")} />
  ) : isWrongFb ? (
    <GameFeedbackBanner type="danger" title={t("gc2.answerIs", { a: q.words.join(" ") })} desc={q.ko} />
  ) : null;

  return (
    <GameStageShell
      title="문장 나열" emoji="📋" score={gameState.score}
      subtitle="단어를 순서대로 눌러 한국어 문장에 맞는 영어 문장을 만드세요"
      current={gameState.current + 1} total={totalNow}
      correctCount={gameState.correct} incorrectCount={gameState.incorrect}
      timer={isExamMode ? gameState.timer : undefined} isExamMode={isExamMode}
      feedback={feedbackNode}
      gameType="sentence-order"
      testId="sentenceorder-stage"
      tutorial={tutorial}
    >
      <div key={`q-${gameState.current}`}>
        <GameQuestionCard
          chip={t("gc2.makeSentence")}
          chips={[{ label: `Q${gameState.current + 1} / ${totalNow}`, plain: true }]}
        >
          <p className="gq-prompt" data-testid="sentenceorder-prompt" style={{ textAlign: "center" }}>{q.ko}</p>
        </GameQuestionCard>

        {/* 배열 영역 */}
        <div style={{
          minHeight: 76,
          display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8,
          borderRadius: 18,
          border: "2px solid " + (isCorrectFb ? "var(--g-success)" : isWrongFb ? "var(--g-danger)" : "var(--g-border)"),
          background: isCorrectFb ? "var(--g-success-soft)" : isWrongFb ? "var(--g-danger-soft)" : "var(--g-panel-2)",
          padding: 14, marginBottom: 16, transition: "all .15s ease",
        }} data-testid="sentenceorder-placed" data-tutorial="so-placed">
          {gameState.placed.map(item => (
            <button
              type="button"
              key={item.id}
              onClick={() => removeWord(item)}
              className={`gchip ${isCorrectFb ? "is-correct" : isWrongFb ? "is-wrong" : "is-used"}`}
            >
              {item.word}
            </button>
          ))}
          {gameState.placed.length === 0 && (
            <span style={{ fontSize: 15, fontWeight: 700, color: "var(--g-sub)" }}>{t("gc2.arrangeWords")}</span>
          )}
        </div>

        {/* 단어 블록 */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginBottom: 20 }} data-tutorial="so-bank">
          {gameState.available.map(item => (
            <button
              type="button"
              key={item.id}
              onClick={() => addWord(item)}
              disabled={!!gameState.feedback || gameState.processing}
              className="gchip"
            >
              {item.word}
            </button>
          ))}
        </div>

        {/* 버튼 */}
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <GameStageButton
            onClick={resetCurrent}
            disabled={!!gameState.feedback || gameState.processing}
          >
            <RotateCcw className="w-4 h-4" /> {t("gc2.reset")}
          </GameStageButton>
          <GameStageButton
            variant="primary"
            onClick={checkAnswer}
            disabled={
              gameState.placed.length !== q.words.length ||
              !!gameState.feedback ||
              gameState.processing
            }
            data-testid="sentenceorder-check"
            data-tutorial="so-check"
          >
            <Check className="w-4 h-4" /> {t("gc2.check")}
          </GameStageButton>
        </div>
      </div>
    </GameStageShell>
  );
}
