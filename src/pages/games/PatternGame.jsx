import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { PATTERNS } from "../../lib/gameData";
import { loadGameContent, dbLevelToGameLevel } from "../../lib/gameContentLoader";
import { filterLocalContent } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check, Volume2 } from "lucide-react";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";

const EXAM_TIME_LIMIT = 15;

export default function PatternGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'study';
  const isExamMode = mode === 'exam';
  const isTeamMode = mode === 'team';
  const isSoloMode = mode === 'solo';
  const roomId = searchParams.get("room") || "";
  const myId = user?.id || "";
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  const gameStartTimeRef = useRef(Date.now());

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
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const availablePatternsRef = useRef(PATTERNS);
  const isAdvancingRef = useRef(false);

  const generate = useCallback(async () => {
    const level = user?.level || 1;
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
    availablePatternsRef.current = available;
    isAdvancingRef.current = false;
    setPattern(available[0]);
    setPatternIndex(0);
    setWordIndex(0);
    setCompleted([]);
  }, [user?.level, category, grade]);

  useEffect(() => { generate(); }, [generate]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "pattern");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "pattern", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 시험 모드 타이머
  useEffect(() => {
    if (!isExamMode || isComplete || !pattern) return;

    setTimer(EXAM_TIME_LIMIT);
    questionStartTime.current = Date.now();

    timerRef.current = setInterval(() => {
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
    setResponseTimes(prev => [...prev, responseTime]);

    handleNext(true);
  };

  const handleNext = (timedOut = false) => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    if (!timedOut && timerRef.current) clearInterval(timerRef.current);
    
    if (!timedOut) {
      const responseTime = (Date.now() - questionStartTime.current) / 1000;
      setResponseTimes(prev => [...prev, responseTime]);
    }

    answersRef.current.push({
      question_id: pattern.question_ids?.[wordIndex] || "",
      question_index: wordIndex,
      user_answer: pattern.pattern.replace("___", pattern.words[wordIndex]),
      response_time_ms: timedOut ? EXAM_TIME_LIMIT * 1000 : Math.round(((Date.now() - questionStartTime.current) / 1000) * 1000),
      word: pattern.words[wordIndex],
    });

    const newCompleted = [...completed, pattern.words[wordIndex]];
    setCompleted(newCompleted);
    setScore(s => s + 80);
    setCorrect(c => c + 1);

    // 오답노트 저장 (타임아웃 또는 오답)
    if (timedOut || incorrect > 0) {
      setWrongWords(prev => [...prev, {
        word: pattern.words[wordIndex],
        ko: pattern.translations[wordIndex],
        emoji: "🔄",
        userAnswer: t("gc2.noAnswerMark"),
        correct: pattern.words[wordIndex],
        explanation: `${pattern.pattern.replace('___', pattern.words[wordIndex])}`,
        example: pattern.pattern.replace('___', pattern.words[wordIndex])
      }]);
    }

    // 오답이면 1.5 초 후 다음 문제, 정답이면 바로
    const delay = (timedOut || incorrect > 0) ? 1500 : 800;
    setTimeout(() => {
      isAdvancingRef.current = false;
      if (wordIndex + 1 >= pattern.words.length) {
        const available = availablePatternsRef.current;
        if (patternIndex + 1 >= available.length) {
          setIsComplete(true);
          saveScore();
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

  const saveScore = async () => {
    if (!user) return;
    const totalTime = responseTimes.reduce((sum, t) => sum + t, 0);
    const avgResponseTime = responseTimes.length > 0
      ? Math.round(responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length)
      : 0;
    const totalCount = correct + incorrect || correct;
    await saveGameResult({
      userId: user.id, gameType: "pattern", score,
      correctCount: correct, totalCount,
      wrongWords, timeSpentSeconds: totalTime,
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
    speechSynthesis.speak(utterance);
  };

  const restart = () => {
    setScore(0); setCorrect(0); setIncorrect(0); setIsComplete(false); 
    setTimer(EXAM_TIME_LIMIT); setResponseTimes([]);
    setWrongWords([]);
    if (timerRef.current) clearInterval(timerRef.current);
    generate();
  };

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    setScore(0);
    setCorrect(0);
    setIncorrect(0);
    setIsComplete(false);
    setTimer(EXAM_TIME_LIMIT);
    setResponseTimes([]);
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
    <div>
      <GameHeader 
        title="패턴 변환" 
        emoji="🔄" 
        score={score} 
        combo={0} 
        current={wordIndex + 1} 
        total={pattern.words.length} 
        correctCount={correct} 
        incorrectCount={incorrect}
        timer={isExamMode ? timer : undefined}
        isExamMode={isExamMode}
      />
      <div className="max-w-lg mx-auto px-4 py-10">
        <AnimatePresence mode="wait">
          <motion.div key={`${patternIndex}-${wordIndex}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
            <div className="bg-white rounded-2xl p-6 border border-border mb-6 shadow-sm">
              <p className="text-sm text-muted-foreground mb-2">{t("gc2.basePattern")}</p>
              <p className="text-2xl font-bold text-primary">{pattern.pattern}</p>
            </div>

            <div className="bg-secondary/10 rounded-2xl p-8 mb-6">
              <p className="text-sm text-muted-foreground mb-2">{t("gc2.changeWord")}</p>
              <p className="text-4xl font-black text-secondary mb-1">{currentWord}</p>
              <p className="text-lg text-muted-foreground">({currentTranslation})</p>
            </div>

            <div className="bg-primary rounded-2xl p-6 mb-6">
              <p className="text-sm text-white/60 mb-2">{t("gc2.completed")}</p>
              <div className="flex items-center justify-center gap-3">
                <p className="text-xl font-bold text-white">{fullSentence}</p>
                <button onClick={() => speakWord(fullSentence)} className="text-white/70 hover:text-white">
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-center mb-8">
              {completed.map((w, i) => (
                <span key={i} className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-semibold flex items-center gap-1">
                  <Check className="w-3 h-3" /> {w}
                </span>
              ))}
            </div>

            <Button onClick={handleNext} size="lg" className="rounded-2xl bg-secondary hover:bg-secondary/90 text-white px-10 py-6 text-lg font-bold">
              {t("gc2.saidNext")} <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}