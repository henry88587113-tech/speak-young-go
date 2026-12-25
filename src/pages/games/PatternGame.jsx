import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { PATTERNS, shuffleArray } from "../../lib/gameData";
import { loadGameContent, dbLevelToGameLevel } from "../../lib/gameContentLoader";
import { filterLocalContent, gameLevelFromParam } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameStageShell, { GameQuestionCard, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check, Volume2 } from "lucide-react";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { applyVoiceToUtterance } from "@/lib/ttsVoice";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const EXAM_TIME_LIMIT = 15;

export default function PatternGame() {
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
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["pattern", user?.id || "guest", gameLevel, category, grade || "-"]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  const resumePendingRef = useRef(Boolean(resumeRef.current?.pattern));
  useClearStudyOnLeave(studyKey, isStudyMode);

  const [pattern, setPattern] = useState(null);
  const [wordIndex, setWordIndex] = useState(0);
  const [patternIndex, setPatternIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [completed, setCompleted] = useState([]);
  const [isComplete, setIsComplete] = useState(false);
  const [timer, setTimer] = useState(EXAM_TIME_LIMIT);
  const [responseTimes, setResponseTimes] = useState([]);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const timerRef = useRef(null);
  const questionStartTime = useRef(null);
  const responseTimesRef = useRef([]);
  // 🎮 인터랙티브 튜토리얼 — 첫 패턴 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("pattern", {
    ready: !noContent && !isComplete && Boolean(pattern),
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const availablePatternsRef = useRef(PATTERNS);
  const isAdvancingRef = useRef(false);

  const generate = useCallback(async () => {
    // 새로고침(F5)으로 돌아온 판 — 저장된 패턴·단어 위치·점수로 이어 간다.
    if (resumePendingRef.current && resumeRef.current?.pattern) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      availablePatternsRef.current = [saved.pattern];
      isAdvancingRef.current = false;
      setPattern(saved.pattern);
      setPatternIndex(Number(saved.patternIndex) || 0);
      setWordIndex(Math.min(Math.max(0, Number(saved.wordIndex) || 0), (saved.pattern.words?.length || 1) - 1));
      setScore(Number(saved.score) || 0);
      setCorrect(Number(saved.correct) || 0);
      setIncorrect(Number(saved.incorrect) || 0);
      setCompleted(Array.isArray(saved.completed) ? saved.completed : []);
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      setIsComplete(false);
      setTimer(EXAM_TIME_LIMIT);
      return;
    }
    const level = gameLevel;
    const dbContents = await loadGameContent({
      gameType: "pattern",
      userLevel: level,
      category, grade,
      minCount: 4,
    });
    if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
    let available;
    if (dbContents) {
      const groups = {};
      for (const c of dbContents) {
        const template = c.question || "";
        if (!groups[template]) groups[template] = [];
        groups[template].push(c);
      }
      available = [];
      for (const [template, records] of Object.entries(groups)) {
        if (records.length < 2) continue;
        const parts = template.split("___");
        const words = records.map(r => {
          let w = r.answer || "";
          if (parts.length === 2) {
            if (w.startsWith(parts[0])) w = w.slice(parts[0].length);
            if (parts[1] && w.endsWith(parts[1])) w = w.slice(0, w.length - parts[1].length);
          }
          return w.trim();
        });
        const translations = records.map(r => r.korean_pronunciation || r.hint || "");
        const question_ids = records.map(r => r.question_id || "");
        available.push({
          level: dbLevelToGameLevel(records[0].level),
          pattern: template,
          words, translations, question_ids,
        });
      }
      if (available.length === 0) {
        available = filterLocalContent(PATTERNS, level);
      }
    } else {
      available = filterLocalContent(PATTERNS, level);
    }
    // 한 판은 패턴 하나만 — Q10/10 처럼 마지막 단어를 맞히면 바로 결과 화면으로 끝난다.
    // (예전에는 고른 난이도를 무시하고 초급 패턴 2개를 이어 돌아, Q10/10 뒤 Q1/10 으로 돌아가
    //  정답 수가 11이 됐다 — 2026-12-17 수정.)
    const session = shuffleArray(available).slice(0, 1);
    availablePatternsRef.current = session;
    isAdvancingRef.current = false;
    setPattern(session[0]);
    setPatternIndex(0);
    setWordIndex(0);
    setCompleted([]);
  }, [gameLevel, category, grade]);

  useEffect(() => { generate(); }, [generate]);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!pattern) return;
    if (isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { pattern, patternIndex, wordIndex, score, correct, incorrect, completed, wrongWords });
  }, [studyKey, isStudyMode, pattern, patternIndex, wordIndex, score, correct, incorrect, completed, wrongWords, isComplete]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "pattern");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "pattern", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 모든 모드에서 문제가 바뀔 때 응답 시간의 기준 시각을 잡는다.
  // (예전에는 시험 모드에서만 잡아서, 학습 모드에서는 Date.now() - null 이 응답 시간이 됐다)
  useEffect(() => {
    if (!pattern || isComplete) return;
    questionStartTime.current = Date.now();
  }, [patternIndex, wordIndex, pattern, isComplete]);

  // 시험 모드 타이머
  useEffect(() => {
    if (!isExamMode || isComplete || !pattern) return;

    setTimer(EXAM_TIME_LIMIT);
    questionStartTime.current = Date.now();

    timerRef.current = setInterval(() => {
      // 🎮 튜토리얼이 열린 동안 시험 모드 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
      setTimer(prev => {
        if (prev <= 1) {
          handleTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [patternIndex, wordIndex, isExamMode, isComplete]);

  const handleTimeUp = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIncorrect(ic => ic + 1);
    const responseTime = EXAM_TIME_LIMIT;
    responseTimesRef.current = [...responseTimesRef.current, responseTime];
    setResponseTimes(prev => [...prev, responseTime]);

    handleNext(true);
  };

  const handleNext = (timedOut = false) => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    if (!timedOut && timerRef.current) clearInterval(timerRef.current);
    
    let responseTime = EXAM_TIME_LIMIT;
    if (!timedOut) {
      responseTime = (Date.now() - (questionStartTime.current || Date.now())) / 1000;
      responseTimesRef.current = [...responseTimesRef.current, responseTime];
      setResponseTimes(prev => [...prev, responseTime]);
    }

    answersRef.current.push({
      question_id: pattern.question_ids?.[wordIndex] || "",
      question_index: wordIndex,
      user_answer: pattern.pattern.replace("___", pattern.words[wordIndex]),
      response_time_ms: timedOut ? EXAM_TIME_LIMIT * 1000 : Math.round(responseTime * 1000),
      word: pattern.words[wordIndex],
    });

    const newCompleted = [...completed, pattern.words[wordIndex]];
    setCompleted(newCompleted);
    setScore(s => s + 80);
    setCorrect(c => c + 1);

    // 오답노트 저장 (타임아웃 또는 오답) — 마지막 문제에서도 저장에 포함되게 최종 배열을 직접 만든다
    let finalWrongWords = wrongWords;
    if (timedOut || incorrect > 0) {
      const wrongEntry = {
        word: pattern.words[wordIndex],
        ko: pattern.translations[wordIndex],
        emoji: "🔄",
        userAnswer: t("gc2.noAnswerMark"),
        correct: pattern.words[wordIndex],
        explanation: `${pattern.pattern.replace('___', pattern.words[wordIndex])}`,
        example: pattern.pattern.replace('___', pattern.words[wordIndex])
      };
      finalWrongWords = [...wrongWords, wrongEntry];
      setWrongWords(prev => [...prev, wrongEntry]);
    }

    // 오답이면 1.5 초 후 다음 문제, 정답이면 바로
    const delay = (timedOut || incorrect > 0) ? 1500 : 800;
    setTimeout(() => {
      isAdvancingRef.current = false;
      if (wordIndex + 1 >= pattern.words.length) {
        const available = availablePatternsRef.current;
        if (patternIndex + 1 >= available.length) {
          setIsComplete(true);
          saveScore(score + 80, correct + 1, finalWrongWords);
          saveFirebaseResult(score + 80);
        } else {
          const nextPatternIdx = patternIndex + 1;
          setPatternIndex(nextPatternIdx);
          setPattern(available[nextPatternIdx]);
          setWordIndex(0);
          setCompleted([]);
        }
      } else {
        setWordIndex(w => w + 1);
      }
    }, delay);
  };

  const saveFirebaseResult = useCallback((finalScore) => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), finalScore);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  }, [isTeamMode, isSoloMode, roomId, myId]);

  const saveScore = async (finalScore = score, finalCorrect = correct, finalWrongWords = wrongWords) => {
    if (!user) return;
    const times = responseTimesRef.current;
    const totalTime = times.reduce((sum, t) => sum + t, 0);
    const avgResponseTime = times.length > 0
      ? Math.round(totalTime / times.length)
      : 0;
    const totalCount = finalCorrect + incorrect || finalCorrect;
    await saveGameResult({
      userId: user.id, gameType: "pattern", score: finalScore,
      correctCount: finalCorrect, totalCount,
      wrongWords: finalWrongWords, timeSpentSeconds: totalTime,
      isExam: isExamMode, avgResponseTime,
      sessionId: sessionIdRef.current, answers: answersRef.current,
    });
  };

  const calculateGrade = (score) => {
    const percentage = (score / (correct + incorrect || correct)) * 10;
    if (percentage >= 90) return "A+";
    if (percentage >= 80) return "A";
    if (percentage >= 70) return "B";
    if (percentage >= 60) return "C";
    return "D";
  };

  const speakWord = (text) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    applyVoiceToUtterance(utterance, "en-US"); // 2026-12-24 — 한국어 보이스로 영어를 읽지 않게
    speechSynthesis.speak(utterance);
  };

  const restart = () => {
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    setScore(0); setCorrect(0); setIncorrect(0); setIsComplete(false); 
    setTimer(EXAM_TIME_LIMIT); setResponseTimes([]);
    responseTimesRef.current = [];
    setWrongWords([]);
    if (timerRef.current) clearInterval(timerRef.current);
    generate();
  };

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    setScore(0);
    setCorrect(0);
    setIncorrect(0);
    setIsComplete(false);
    setTimer(EXAM_TIME_LIMIT);
    setResponseTimes([]);
    responseTimesRef.current = [];
    setWrongWords([]);
    generate();
  };

  if (noContent) return <NoContentMessage gameName="문장 패턴 바꾸기" />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={correct + incorrect} wrongWords={wrongWords} gameType="pattern" onRestart={restart} onRestartWrongOnly={restartWrongOnly} />;
  if (!pattern) return null;

  const currentWord = pattern.words[wordIndex];
  const currentTranslation = pattern.translations[wordIndex];
  const fullSentence = pattern.pattern.replace("___", currentWord);

  return (
    <GameStageShell
      title="패턴 변환" emoji="🔄" score={score}
      subtitle="기본 패턴의 빈칸에 바뀐 단어를 넣어 문장을 말해 보세요"
      current={wordIndex + 1} total={pattern.words.length}
      correctCount={correct} incorrectCount={incorrect}
      timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      gameType="pattern"
      testId="pattern-stage"
      tutorial={tutorial}
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>문장을 소리 내어 말한 뒤 [다음]을 누르세요</span>}
    >
      <AnimatePresence mode="wait">
        <motion.div key={`${patternIndex}-${wordIndex}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GameQuestionCard
            chip={t("gc2.basePattern")}
            chips={[{ label: `Q${wordIndex + 1} / ${pattern.words.length}`, plain: true }]}
          >
            <p className="gq-prompt" style={{ textAlign: "center" }} data-tutorial="pattern-prompt">{pattern.pattern}</p>
          </GameQuestionCard>

          <div className="gq-card" style={{ borderLeftColor: "var(--g-accent-2)", textAlign: "center" }}>
            <p style={{ fontSize: 12.5, fontWeight: 800, color: "var(--g-sub)", margin: "0 0 6px" }}>{t("gc2.changeWord")}</p>
            <p className="gq-big" style={{ margin: "0 0 4px" }} data-testid="pattern-word">{currentWord}</p>
            <p style={{ fontSize: 17, fontWeight: 700, color: "var(--g-sub)", margin: 0 }}>({currentTranslation})</p>
          </div>

          <div style={{
            background: "var(--g-btn-bg)", color: "#fff", borderRadius: "var(--g-radius-sm)",
            padding: "18px 22px", marginBottom: 18, textAlign: "center",
          }}>
            <p style={{ fontSize: 12.5, fontWeight: 800, opacity: 0.75, margin: "0 0 6px" }}>{t("gc2.completed")}</p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
              <p style={{ fontSize: 24, fontWeight: 900, margin: 0 }} data-testid="pattern-sentence">{fullSentence}</p>
              <button type="button" onClick={() => speakWord(fullSentence)} aria-label="듣기" style={{ background: "none", border: "none", color: "#fff", opacity: 0.85, cursor: "pointer" }}>
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginBottom: 20 }}>
            {completed.map((w, i) => (
              <span key={i} className="gq-chip">
                <Check className="w-3 h-3" /> {w}
              </span>
            ))}
          </div>

          <GameStageButton variant="primary" size="lg" block onClick={() => handleNext()} data-testid="pattern-next" data-tutorial="pattern-next">
            {t("gc2.saidNext")} <ArrowRight className="ml-2 w-5 h-5" />
          </GameStageButton>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
