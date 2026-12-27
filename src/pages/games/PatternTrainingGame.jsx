import React, { useState, useEffect, useRef } from "react";
import { getRouteQuery } from '@/lib/routeQuery';
import { useOutletContext } from "react-router-dom";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Volume2, Mic, RotateCcw, Check, ArrowRight, Star, Trophy, AlertCircle, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { fireWinConfetti } from "@/lib/confetti";
import { useI18n } from "@/lib/i18n";
import GameStageShell from "@/components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import WrongAnswerNotebook from "@/components/games/WrongAnswerNotebook";
import { recordWrongAnswers, recordQuizTotals } from "@/lib/wrongAnswerNotebook";
import { recordGameComplete } from "@/lib/rewards";
import { applyVoiceToUtterance } from "@/lib/ttsVoice";

const STAGES = [
  { id: 1, name: "기본문장 반복", emoji: "📖" },
  { id: 2, name: "문장 확장", emoji: "🌟" },
  { id: 3, name: "빈칸 문제", emoji: "✍️" },
  { id: 4, name: "단어 카드 조합", emoji: "🧩" },
  { id: 5, name: "말하기 테스트", emoji: "🎤" },
  { id: 6, name: "틀린문장 복습", emoji: "🔄" },
];

const PATTERN_SENTENCES = {
  beginner: [
    { base: "I eat pizza", ko: "나는 피자를 먹는다", extensions: ["I eat pizza with my mom", "I eat pizza at home", "I ate pizza yesterday", "I eat pizza at home with my mom", "I ate pizza at home yesterday"] },
    { base: "I drink water", ko: "나는 물을 마신다", extensions: ["I drink water with my friend", "I drink water in the kitchen", "I drank water this morning", "I drink water in the kitchen with my friend", "I drank water in the kitchen this morning"] },
    { base: "I read books", ko: "나는 책을 읽는다", extensions: ["I read books with my teacher", "I read books at school", "I read books last night", "I read books at school with my teacher", "I read books at school last night"] },
    { base: "I play soccer", ko: "나는 축구를 한다", extensions: ["I play soccer with my friends", "I play soccer at the park", "I played soccer yesterday", "I play soccer at the park with my friends", "I played soccer at the park yesterday"] },
    { base: "I study English", ko: "나는 영어를 공부한다", extensions: ["I study English with my tutor", "I study English at home", "I studied English this morning", "I study English at home with my tutor", "I studied English at home this morning"] },
    { base: "She walks to school", ko: "그녀는 학교에 걸어간다", extensions: ["She walks to school with her friend", "She walks to school in the morning", "She walked to school early", "She walks to school in the morning with her friend", "She walked to school in the morning early"] },
    { base: "He drinks coffee", ko: "그는 커피를 마신다", extensions: ["He drinks coffee with his colleague", "He drinks coffee at the office", "He drank coffee this morning", "He drinks coffee at the office with his colleague", "He drank coffee at the office this morning"] },
    { base: "We watch movies", ko: "우리는 영화를 본다", extensions: ["We watch movies with our family", "We watch movies at home", "We watched movies last weekend", "We watch movies at home with our family", "We watched movies at home last weekend"] },
    { base: "They play basketball", ko: "그들은 농구를 한다", extensions: ["They play basketball with their team", "They play basketball at the gym", "They played basketball yesterday", "They play basketball at the gym with their team", "They played basketball at the gym yesterday"] },
    { base: "I write letters", ko: "나는 편지를 쓴다", extensions: ["I write letters with my pen", "I write letters at my desk", "I wrote letters yesterday", "I write letters at my desk with my pen", "I wrote letters at my desk yesterday"] },
  ],
  intermediate: [
    { base: "I will study tomorrow", ko: "나는 내일 공부할 것이다", extensions: ["I will study with my friend tomorrow", "I will study at the library tomorrow", "I will study hard tomorrow", "I will study at the library with my friend tomorrow", "I will study hard at the library tomorrow"] },
    { base: "She is reading a book", ko: "그녀는 책을 읽고 있다", extensions: ["She is reading an interesting book", "She is reading in her room", "She was reading a book yesterday", "She is reading an interesting book in her room", "She was reading an interesting book yesterday"] },
    { base: "They have finished homework", ko: "그들은 숙제를 끝냈다", extensions: ["They have finished their homework already", "They have finished homework at school", "They had finished homework before dinner", "They have finished their homework at school already", "They had finished their homework before dinner"] },
    { base: "He can speak English", ko: "그는 영어를 말할 수 있다", extensions: ["He can speak English fluently", "He can speak English with natives", "He could speak English well", "He can speak English fluently with natives", "He could speak English fluently well"] },
    { base: "We are going to travel", ko: "우리는 여행갈 예정이다", extensions: ["We are going to travel abroad", "We are going to travel next month", "We were going to travel last year", "We are going to travel abroad next month", "We were going to travel abroad last year"] },
  ],
  advanced: [
    { base: "If I had time, I would exercise", ko: "시간이 있다면 운동할 텐데", extensions: ["If I had more time, I would exercise regularly", "If I had time, I would exercise at the gym", "If I had had time, I would have exercised", "If I had more time, I would exercise at the gym regularly", "If I had had more time, I would have exercised regularly"] },
    { base: "She has been studying for 3 hours", ko: "그녀는 3 시간 동안 공부하고 있다", extensions: ["She has been studying English for 3 hours", "She has been studying in her room for 3 hours", "She had been studying for 3 hours before dinner", "She has been studying English in her room for 3 hours", "She had been studying English for 3 hours before dinner"] },
    { base: "The report was written by the manager", ko: "그 보고서는 부장에 의해 작성되었다", extensions: ["The important report was written by the manager", "The report was written by the manager yesterday", "The report had been written by the manager before the meeting", "The important report was written by the manager yesterday", "The important report had been written by the manager before the meeting"] },
  ],
};

export default function PatternTrainingGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const { toast } = useToast();
  const urlParams = getRouteQuery();
  const level = urlParams.get("level") || "beginner";

  const [stage, setStage] = useState(1);
  const [sentences, setSentences] = useState([]);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  const [repeatCount, setRepeatCount] = useState(1);
  const [completedSentences, setCompletedSentences] = useState([]);
  const [wrongSentences, setWrongSentences] = useState([]);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  // 🎮 인터랙티브 튜토리얼 — 첫 단계가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("pattern_training", {
    ready: !isComplete && sentences.length > 0 && stage >= 1 && stage <= 5,
  });
  const [saveStatus, setSaveStatus] = useState("idle"); // "idle" | "saving" | "success" | "failed"

  // Stage-specific state
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [wordOrder, setWordOrder] = useState([]);
  const [recordingScore, setRecordingScore] = useState(null);
  const [showHint, setShowHint] = useState(false);
  // 3단계: 빈칸 정답 단어와 보기를 문제 진입 시 1회만 결정 (Math.random 중복 호출 방지)
  const [stage3BlankWord, setStage3BlankWord] = useState("");
  const [stage3Options, setStage3Options] = useState([]);
  // 5단계: 음성 인식 상태
  const [isListening, setIsListening] = useState(false);
  const [recognizedText, setRecognizedText] = useState("");
  const [micError, setMicError] = useState(false);
  const [hasSpeechAPI, setHasSpeechAPI] = useState(true);
  const recognitionRef = useRef(null);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const gameStartTimeRef = useRef(Date.now());
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef(null);

  useEffect(() => {
    const patternData = PATTERN_SENTENCES[level] || PATTERN_SENTENCES.beginner;
    setSentences(patternData.slice(0, 10));
  }, [level]);

  // 틀린 문장은 누적 오답노트에 자동 저장 (완료 시 한 번)
  useEffect(() => {
    if (!isComplete) return;
    const attempted = Array.isArray(sentences) ? sentences.length : 0;
    if (attempted > 0) {
      try { recordQuizTotals({ total: attempted, correct: Math.max(0, attempted - wrongSentences.length) }); } catch (e) { /* noop */ }
      // 🏆 학습 보상 — 문장 늘리기(패턴 훈련) 완료도 불꽃·별·XP 적립(이 기기 · 비회원도)
      try {
        const acc = Math.round(((attempted - wrongSentences.length) / attempted) * 100);
        recordGameComplete({ gameType: "pattern_training", accuracy: Math.max(0, Math.min(100, acc)) });
      } catch (e) { /* noop */ }
    }
    if (wrongSentences.length === 0) return;
    try {
      recordWrongAnswers("pattern-training", wrongSentences.map((sn) => ({
        prompt: sn.ko, userAnswer: "복습 필요", correct: sn.base,
        explanation: `${sn.ko} → ${sn.base}`, emoji: "🧩",
      })));
    } catch (e) { /* noop */ }
  }, [isComplete]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "pattern_training");
    answersRef.current = [];
    gameStartTimeRef.current = Date.now();
    if (user) {
      startGameSession({ userId: user.id, gameType: "pattern_training", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: "solo" });
    }
  }, [user?.id]);

  // 3단계 진입 시 또는 문제가 바뀔 때 빈칸 정답 단어와 보기를 1회만 결정
  useEffect(() => {
    if (stage !== 3) return;
    const sentence = sentences[currentSentenceIndex];
    if (!sentence) return;
    const words = sentence.base.split(' ');
    const blank = words[Math.floor(Math.random() * words.length)];
    let opts = [...words].sort(() => Math.random() - 0.5).slice(0, 4);
    if (!opts.includes(blank)) {
      opts[0] = blank;
      opts = opts.sort(() => Math.random() - 0.5);
    }
    setStage3BlankWord(blank);
    setStage3Options(opts);
  }, [stage, currentSentenceIndex, sentences]);

  // 5단계: SpeechRecognition 브라우저 지원 확인
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) setHasSpeechAPI(false);
  }, []);

  // 5단계: 단계 변경 또는 컴포넌트 종료 시 진행 중인 음성 인식 정리
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) speechSynthesis.cancel(); // 단계 변경/언마운트 시 TTS 정리
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
        recognitionRef.current = null;
      }
      setIsListening(false);
    };
  }, [stage]);

  const speakText = (text) => {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel(); // 이전 TTS 재생 취소 (큐 누적 방지)
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      applyVoiceToUtterance(utterance, 'en-US'); // 2026-12-24 — 한국어 보이스로 영어를 읽지 않게
      speechSynthesis.speak(utterance);
    }
  };

  // 5단계: 음성 인식 기반 문장 일치도 계산 (단어 순서 반영, 발음 정확도 아님)
  const calcSpeechScore = (recognized, original) => {
    if (!recognized || !recognized.trim()) return null;
    const normalize = (s) => s.toLowerCase().replace(/[.,!?;:]/g, "").trim().split(/\s+/).filter(Boolean);
    const orig = normalize(original);
    const reco = normalize(recognized);
    if (orig.length === 0 || reco.length === 0) return null;

    // 단어 단위 Levenshtein 편집 거리 (순서, 누락, 추가, 중복 반영)
    const m = orig.length, n = reco.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = orig[i - 1] === reco[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    const dist = dp[m][n];
    const maxLen = Math.max(m, n);
    const score = Math.round((1 - dist / maxLen) * 100);
    return Math.max(0, Math.min(100, score));
  };

  // 5단계: 음성 인식 시작
  const startSpeechRecognition = () => {
    if (isListening || recognitionRef.current) return; // 중복 클릭 방지
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setHasSpeechAPI(false); return; }
    const sentence = sentences[currentSentenceIndex];
    if (!sentence) return;

    // 마이크 시작 전 TTS 재생 중단 (TTS 소리가 음성 인식에 잡히는 것 방지)
    if ('speechSynthesis' in window) speechSynthesis.cancel();

    setRecognizedText("");
    setRecordingScore(null);
    setMicError(false);
    setIsListening(true);

    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setRecognizedText(text);
      const s = calcSpeechScore(text, sentence.base);
      if (s !== null) setRecordingScore(s);
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onerror = (e) => {
      setIsListening(false);
      recognitionRef.current = null;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMicError(true);
      } else if (e.error === "no-speech" || e.error === "aborted") {
        setRecognizedText("");
      } else {
        setMicError(true);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch (e) {
      // 시작 실패 시 상태 복구 + 실패한 인스턴스의 이벤트 핸들러 무효화 (뒤늦게 실행되어 상태 변경 방지)
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognitionRef.current = null;
      setIsListening(false);
      setMicError(true);
      toast({ variant: "destructive", title: t("pt.toastMicTitle"), description: t("pt.toastMicBody") });
    }
  };

  // 5단계: 음성 인식 중지
  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
    }
    setIsListening(false);
  };

  const handleStage1Complete = () => {
    setCompletedSentences([...completedSentences, ...sentences.map(s => s.base)]);
    setStage(2);
    setCurrentSentenceIndex(0);
  };

  const handleStage2Complete = () => {
    setStage(3);
    setCurrentSentenceIndex(0);
  };

  const handleStage3Answer = (isCorrect, sentence, selectedWord) => {
    // 채점은 고른 단어가 빈칸에 맞는지로 하되, 기록에는 **빈칸을 채운 문장 전체**를 남긴다.
    const filledSentence = stage3BlankSentence.includes("___")
      ? stage3BlankSentence.replace("___", isCorrect ? stage3BlankWord : selectedWord || "")
      : sentence?.base || "";
    if (isCorrect) {
      setCorrectCount(c => c + 1);
      setScore(s => s + 100);
    } else {
      setIncorrectCount(ic => ic + 1);
      setWrongSentences([...wrongSentences, sentence]);
    }
    
    answersRef.current.push({
      question_id: "",
      question_index: 300 + currentSentenceIndex,
      user_answer: filledSentence,
      correct_answer: sentence?.base || "",
      response_time_ms: 0,
      word: "stage3",
    });
    
    if (currentSentenceIndex + 1 >= 5) {
      setStage(4);
      setCurrentSentenceIndex(0);
    } else {
      setCurrentSentenceIndex(c => c + 1);
    }
  };

  const handleStage4Complete = (isCorrect, userAnswer) => {
    if (isCorrect) {
      setCorrectCount(c => c + 1);
      setScore(s => s + 100);
    } else {
      setIncorrectCount(ic => ic + 1);
    }
    
    answersRef.current.push({
      question_id: "",
      question_index: 400 + currentSentenceIndex,
      user_answer: userAnswer || "",
      response_time_ms: 0,
      word: "stage4",
    });
    setWordOrder([]);
    
    if (currentSentenceIndex + 1 >= 5) {
      setStage(5);
      setCurrentSentenceIndex(0);
    } else {
      setCurrentSentenceIndex(c => c + 1);
    }
  };

  // 5단계: 음성 인식 성공 후 채점 및 다음 문장으로
  const handleStage5Complete = (score) => {
    if (score >= 70) {
      setCorrectCount(c => c + 1);
      setScore(s => s + 100);
    } else {
      setIncorrectCount(ic => ic + 1);
      const sentence = sentences[currentSentenceIndex];
      setWrongSentences([...wrongSentences, sentence]);
    }

    answersRef.current.push({
      question_id: "",
      question_index: 500 + currentSentenceIndex,
      user_answer: recognizedText || "",
      response_time_ms: 0,
      word: "stage5_stt:" + score,
    });

    // 다음 문장을 위해 음성 인식 상태 {t("pt.reset")}
    setRecognizedText("");
    setRecordingScore(null);
    setIsListening(false);

    if (currentSentenceIndex + 1 >= 5) {
      setStage(6);
    } else {
      setCurrentSentenceIndex(c => c + 1);
    }
  };

  // 5단계: {t("pt.skipShort")} (정답/오답 카운트 변경 없이 다음 문장으로)
  const handleStage5Skip = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
      recognitionRef.current = null;
    }
    
    answersRef.current.push({
      question_id: "",
      question_index: 500 + currentSentenceIndex,
      user_answer: "",
      response_time_ms: 0,
      word: "stage5_skip",
    });
    
    setRecognizedText("");
    setRecordingScore(null);
    setIsListening(false);
    setMicError(false);

    if (currentSentenceIndex + 1 >= 5) {
      setStage(6);
    } else {
      setCurrentSentenceIndex(c => c + 1);
    }
  };

  // 학습 결과 서버 저장 (성공/실패/중복/재시도 처리)
  const doSave = async () => {
    if (isSavingRef.current) return; // 중복 클릭 방지
    if (!pendingSaveRef.current) return;

    isSavingRef.current = true;
    setSaveStatus("saving");

    // 이 저장 호출이 속한 세션 ID 캡처 (재시작 후 새 세션 응답과 구분)
    const saveSessionId = pendingSaveRef.current.sessionId;

    try {
      const res = await saveGameResult(pendingSaveRef.current);

      // 재시작으로 세션이 바뀌었다면 이 응답은 무시 (새 세션 상태 덮어쓰기 방지)
      if (saveSessionId !== sessionIdRef.current) return;

      if (res && res.success && res.saved) {
        setSaveStatus("success");
        toast({ title: t("pt.toastSavedTitle"), description: t("pt.toastSavedBody") });
      } else if (res && res.duplicate) {
        // 동일 세션이 이미 저장된 경우 - 데이터는 보존됨, 별도 안내
        setSaveStatus("success");
        toast({ title: t("pt.toastAlreadyTitle"), description: t("pt.toastAlreadyBody") });
      } else {
        setSaveStatus("failed");
        toast({ variant: "destructive", title: t("pt.toastFailTitle"), description: t("pt.saveFailed") });
      }
    } catch (e) {
      // saveGameResult 내부에서 catch되지만 예외 대비
      if (saveSessionId !== sessionIdRef.current) return;
      setSaveStatus("failed");
      toast({ variant: "destructive", title: t("pt.toastFailTitle"), description: t("pt.saveFailed") });
    } finally {
      // 이전 세션의 응답인 경우 새 세션의 isSavingRef 가드를 해제하지 않음
      if (saveSessionId === sessionIdRef.current) {
        isSavingRef.current = false;
      }
    }
  };

  const handleStage6Complete = () => {
    setIsComplete(true);
    fireWinConfetti();

    // 비로그인(체험) 학습자는 저장할 계정이 없다 — user.id 를 읽다가 화면이 로그인으로 튕기던 문제(2026-12-17).
    if (!user?.id) {
      setSaveStatus("guest");
      return;
    }

    const totalCount = correctCount + incorrectCount;
    const timeSpent = Math.round((Date.now() - gameStartTimeRef.current) / 1000);

    // 재시도에 사용할 저장 데이터 캡처 (시간은 이 시점에 고정, 점수/정답/answers는 유지)
    pendingSaveRef.current = {
      userId: user.id, gameType: "pattern_training",
      score, correctCount, totalCount,
      wrongWords: [], timeSpentSeconds: timeSpent,
      isExam: false, sessionId: sessionIdRef.current,
      answers: answersRef.current,
    };

    doSave();
  };

  // 저장 실패 시 재시도 (동일 sessionId + 동일 학습 결과 재사용)
  const handleRetrySave = () => {
    doSave();
  };

  const restart = () => {
    if ('speechSynthesis' in window) speechSynthesis.cancel(); // 재시작 시 TTS 정리
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
      recognitionRef.current = null;
    }
    setStage(1);
    setCurrentSentenceIndex(0);
    setScore(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    setWrongSentences([]);
    setCompletedSentences([]);
    setIsComplete(false);
    setRecordingScore(null);
    setRecognizedText("");
    setIsListening(false);
    setMicError(false);
    setWordOrder([]);
    setSaveStatus("idle");
    isSavingRef.current = false;
    pendingSaveRef.current = null;
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "pattern_training");
    answersRef.current = [];
    gameStartTimeRef.current = Date.now();
  };

  if (isComplete) {
    const accuracy = correctCount + incorrectCount > 0 ? Math.round((correctCount / (correctCount + incorrectCount)) * 100) : 0;
    return (
      <GameStageShell
        title={t("pt.doneTitle")} emoji="🏆" subtitle={t("pt.doneSub")}
        backTo="/games" current={1} total={1} testId="patterntraining-done"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-10 shadow-lg border border-border text-center"
        >
          <Trophy className="w-20 h-20 mx-auto mb-6 text-secondary" />
          <h2 className="text-3xl font-black text-primary mb-2">{t("pt.doneTitle")}</h2>
          <p className="text-muted-foreground mb-8">{t("pt.doneSub")}</p>
          
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-muted rounded-xl p-4">
              <div className="text-3xl font-black text-primary">{score}</div>
              <div className="text-xs text-muted-foreground">{t("pt.total")}</div>
            </div>
            <div className="bg-muted rounded-xl p-4">
              <div className="text-3xl font-black text-primary">{accuracy}%</div>
              <div className="text-xs text-muted-foreground">{t("pt.accuracyLabel")}</div>
            </div>
            <div className="bg-muted rounded-xl p-4">
              <div className="text-3xl font-black text-primary">{sentences.length}</div>
              <div className="text-xs text-muted-foreground">{t("pt.studySentences")}</div>
            </div>
          </div>

          {/* 저장 상태 표시 */}
          {saveStatus === "guest" && (
            <div className="mb-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              로그인하면 이번 학습 결과가 내 기록에 저장돼요.
            </div>
          )}
          {saveStatus === "saving" && (
            <div className="mb-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("pt.saving")}
            </div>
          )}
          {saveStatus === "success" && (
            <div className="mb-4 flex items-center justify-center gap-2 text-sm text-green-600">
              <Check className="w-4 h-4" />
              {t("pt.saved")}
            </div>
          )}
          {saveStatus === "failed" && (
            <div className="mb-4 space-y-3">
              <div className="flex items-center justify-center gap-2 text-sm text-red-600">
                <AlertCircle className="w-4 h-4" />
                {t("pt.saveFailed")}
              </div>
              <Button
                onClick={handleRetrySave}
                variant="outline"
                className="w-full rounded-xl"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                {t("pt.saveAgain")}
              </Button>
            </div>
          )}

          <Button
            onClick={() => { window.location.hash = "#/dashboard"; }}
            className="rounded-xl bg-secondary hover:bg-secondary/90 text-white"
            size="lg"
          >
            {t("pt.toReport")} <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </motion.div>
        {wrongSentences.length > 0 && (
          <div className="gcomp-card" style={{ marginTop: 16 }}>
            <h3>📝 오답노트</h3>
            <p className="hint">틀린 문장은 누적 오답노트에도 자동 저장돼요.</p>
            <WrongAnswerNotebook
              items={wrongSentences.map((sn) => ({
                prompt: sn.ko, userAnswer: "복습 필요", correct: sn.base,
                explanation: `${sn.ko} → ${sn.base}`, emoji: "🧩",
              }))}
              showGameType={false}
            />
          </div>
        )}
      </GameStageShell>
    );
  }

  const currentSentence = sentences[currentSentenceIndex];

  // 3단계 빈칸 문제 — 화면에는 "단어 + ___" 가 아니라 **문장 전체에서 그 단어만 ___ 로 가린 문장**을 보여 준다.
  // (2026-12-17 수정: 예전에는 단어와 밑줄만 크게 나와서 문제 문장이 보이지 않고,
  //  채점·오답노트에도 그 단어 하나만 남았다.)
  // (훅 아님 — 위쪽 early return 뒤이므로 useMemo 를 쓰면 훅 순서가 깨진다.)
  const stage3BlankSentence = (() => {
    const base = currentSentence?.base || "";
    const blank = stage3BlankWord || "";
    if (!base || !blank) return base;
    const at = base.indexOf(blank);
    if (at === -1) return `${base} ___`;
    return `${base.slice(0, at)}___${base.slice(at + blank.length)}`;
  })();

  return (
    <GameStageShell
      title={t("pt.title")} emoji="🧩" subtitle={t("pt.subtitle")}
      current={currentSentenceIndex + 1} total={Math.max(1, sentences.length)}
      correctCount={correctCount} incorrectCount={incorrectCount}
      gameType="pattern-training"
      testId="patterntraining-stage"
      tutorial={tutorial}
    >
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-black text-primary">{t("pt.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("pt.subtitle")}</p>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="text-sm">
              {level === "beginner" ? t("pt.levelBeginner") : level === "intermediate" ? t("pt.levelIntermediate") : t("pt.levelAdvanced")}
            </Badge>
          </div>
        </div>

        {/* Stage Progress */}
        <div className="grid grid-cols-6 gap-2 mb-4" data-tutorial="pt-stages">
          {STAGES.map((s, i) => (
            <div
              key={s.id}
              className={`text-center p-2 rounded-xl border-2 transition-all ${
                stage >= s.id
                  ? "bg-primary text-white border-primary"
                  : "bg-muted text-muted-foreground border-border"
              }`}
            >
              <div className="text-lg mb-1">{s.emoji}</div>
              <div className="text-xs font-semibold truncate">{s.name}</div>
            </div>
          ))}
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>{t("pt.progress")}</span>
            <span>{currentSentenceIndex + 1} / {sentences.length}</span>
          </div>
          <Progress value={((currentSentenceIndex + 1) / sentences.length) * 100} className="h-2" />
        </div>

        {/* Stats */}
        <div className="flex gap-4">
          <Badge className="bg-green-100 text-green-700 border-green-300">
            {t("pt.correctCount", { n: correctCount })}
          </Badge>
          <Badge className="bg-red-100 text-red-700 border-red-300">
            {t("pt.wrongCount", { n: incorrectCount })}
          </Badge>
          <Badge className="bg-blue-100 text-blue-700 border-blue-300">
            {t("pt.accuracy", { n: correctCount + incorrectCount > 0 ? Math.round((correctCount / (correctCount + incorrectCount)) * 100) : 0 })}
          </Badge>
        </div>
      </div>

      {/* Stage Content */}
      <div data-tutorial="pt-content">
      <AnimatePresence mode="wait">
        {stage === 1 && (
          <motion.div
            key="stage1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">📖</span>
                  {t("pt.stage1", { a: currentSentenceIndex + 1, b: sentences.length })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">{currentSentence?.ko}</div>
                  <div className="text-2xl font-bold text-primary mb-4">{currentSentence?.base}</div>
                  <Button
                    onClick={() => speakText(currentSentence?.base)}
                    variant="outline"
                    className="rounded-xl"
                  >
                    <Volume2 className="w-4 h-4 mr-2" />
                    듣기
                  </Button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-semibold mb-2 block">{t("pt.repeatCount")}</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map(n => (
                        <Button
                          key={n}
                          onClick={() => setRepeatCount(n)}
                          variant={repeatCount === n ? "default" : "outline"}
                          size="sm"
                          className="rounded-xl"
                        >
                          {t("pt.times", { n })}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <Button
                    onClick={handleStage1Complete}
                    className="w-full rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                    size="lg"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    {t("pt.memorized")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {stage === 2 && (
          <motion.div
            key="stage2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">🌟</span>
                  {t("pt.stage2", { a: currentSentenceIndex + 1, b: 5 })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {currentSentence?.extensions?.slice(0, currentSentenceIndex + 1).map((ext, i) => (
                    <div key={i} className="flex items-center gap-3 p-4 bg-muted rounded-xl">
                      <Button
                        onClick={() => speakText(ext)}
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </Button>
                      <div>
                        <div className="font-semibold text-primary">{ext}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {currentSentenceIndex < 4 ? (
                  <Button
                    onClick={() => setCurrentSentenceIndex(c => c + 1)}
                    className="w-full rounded-xl"
                    size="lg"
                  >
                    {t("pt.nextExpand")} <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                ) : (
                  <Button
                    onClick={handleStage2Complete}
                    className="w-full rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                    size="lg"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    {t("pt.repeatDone")}
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {stage === 3 && (
          <motion.div
            key="stage3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">✍️</span>
                  {t("pt.stage3", { a: currentSentenceIndex + 1, b: 5 })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center py-6">
                  <div className="text-2xl font-bold text-primary mb-2 leading-snug" data-testid="pattern-training-stage3-sentence">
                    {stage3BlankSentence}
                  </div>
                  <div className="text-muted-foreground">{currentSentence?.ko}</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {stage3Options.map((word, i) => (
                    <Button
                      key={`s3-${currentSentenceIndex}-${i}`}
                      onClick={() => handleStage3Answer(word === stage3BlankWord, currentSentence, word)}
                      variant="outline"
                      className="rounded-xl py-4 sm:py-6 px-2 text-[13px] sm:text-lg whitespace-nowrap [word-break:keep-all]"
                    >
                      {word}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {stage === 4 && (
          <motion.div
            key="stage4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">🧩</span>
                  {t("pt.stage4")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center">
                  <div className="text-muted-foreground mb-4">{currentSentence?.ko}</div>
                  <div className="flex flex-wrap gap-2 justify-center min-h-16 p-4 bg-muted rounded-xl">
                    {wordOrder.map((word, i) => (
                      <Badge key={i} className="text-sm px-3 py-2 bg-primary text-white">
                        {word}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-center">
                  {currentSentence?.base.split(' ').sort(() => Math.random() - 0.5).map((word, i) => (
                    <Button
                      key={i}
                      onClick={() => setWordOrder([...wordOrder, word])}
                      variant="outline"
                      className="rounded-xl"
                      disabled={wordOrder.includes(word)}
                    >
                      {word}
                    </Button>
                  ))}
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={() => setWordOrder([])}
                    variant="outline"
                    className="flex-1 rounded-xl"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    {t("pt.reset")}
                  </Button>
                  <Button
                    onClick={() => handleStage4Complete(wordOrder.join(' ') === currentSentence?.base, wordOrder.join(' '))}
                    className="flex-1 rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    {t("pt.checkAnswer")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {stage === 5 && (
          <motion.div
            key="stage5"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">🎤</span>
                  {t("pt.stage5")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center py-6">
                  <div className="text-2xl font-bold text-primary mb-2">{currentSentence?.base}</div>
                  <div className="text-muted-foreground mb-4">{currentSentence?.ko}</div>
                  <div className="flex gap-3 justify-center">
                    <Button
                      onClick={() => speakText(currentSentence?.base)}
                      variant="outline"
                      className="rounded-xl"
                    >
                      <Volume2 className="w-4 h-4 mr-2" />
                      듣기
                    </Button>
                    <Button
                      onClick={() => speakText(currentSentence?.base)}
                      variant="outline"
                      className="rounded-xl"
                    >
                      {t("pt.sayAlong")}
                    </Button>
                  </div>
                </div>

                {/* 음성 인식 마이크 / 에러 / 미지원 안내 */}
                {!hasSpeechAPI || micError ? (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
                    <Mic className="w-8 h-8 text-red-400 mx-auto mb-2" />
                    <p className="text-sm text-red-600 font-semibold">
                      {micError ? t("pt.micDenied") : t("pt.noSpeech")}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {micError ? t("pt.allowMic") : t("pt.useChrome")}
                    </p>
                    <Button
                      onClick={handleStage5Skip}
                      variant="outline"
                      className="mt-3 rounded-xl text-sm"
                    >
                      {t("pt.skip")}
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <button
                      onClick={isListening ? stopSpeechRecognition : startSpeechRecognition}
                      disabled={recordingScore !== null}
                      className={`rounded-full w-24 h-24 flex flex-col items-center justify-center shadow-lg transition-all font-bold text-white gap-1 ${
                        recordingScore !== null
                          ? "bg-gray-300 cursor-not-allowed"
                          : isListening
                          ? "bg-red-500 animate-pulse scale-110"
                          : "bg-secondary hover:bg-secondary/90 hover:scale-105"
                      }`}
                    >
                      <Mic className="w-8 h-8" />
                      <span className="text-xs">{isListening ? t("gc2.listening") : t("gc2.record")}</span>
                    </button>
                    <div className="text-sm text-muted-foreground mt-4">
                      {isListening ? t("pt.speakEnglish") : t("pt.pressMic")}
                    </div>
                  </div>
                )}

                {/* 인식된 문장 표시 */}
                {recognizedText && (
                  <div className="bg-muted/40 rounded-2xl p-4 text-center">
                    <p className="text-xs text-muted-foreground mb-1">{t("pt.youSaid")}</p>
                    <p className="text-base font-semibold text-foreground italic">"{recognizedText}"</p>
                  </div>
                )}

                {/* 점수 결과 (음성 인식 기반 문장 일치도) */}
                {recordingScore !== null && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center p-6 bg-muted rounded-xl"
                  >
                    <div className="text-4xl font-black text-primary mb-2">{t("pt.scoreN", { n: recordingScore })}</div>
                    <div className="text-sm text-muted-foreground mb-2">
                      {t("pt.scoreNote")}
                    </div>
                    <div className="text-lg font-semibold mb-2">
                      {recordingScore >= 90 ? "Excellent! 😊" :
                       recordingScore >= 70 ? "Great! 👍" :
                       recordingScore >= 50 ? "Good! 💪" : "Try again! 🔄"}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {recordingScore >= 90 ? t("pt.praise1") :
                       recordingScore >= 70 ? t("pt.praise2") :
                       recordingScore >= 50 ? t("pt.praise3") : t("pt.praise4")}
                    </div>
                  </motion.div>
                )}

                {/* 다음 / {t("pt.skipShort")} 버튼 */}
                <div className="flex gap-3">
                  {recordingScore !== null ? (
                    <Button
                      onClick={() => handleStage5Complete(recordingScore)}
                      className="flex-1 rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                      size="lg"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      {currentSentenceIndex + 1 >= 5 ? t("pt.viewResult") : t("pt.nextSentence")}
                    </Button>
                  ) : (
                    <Button
                      onClick={handleStage5Skip}
                      variant="outline"
                      className="flex-1 rounded-xl"
                      size="lg"
                    >
                      {t("pt.skipShort")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {stage === 6 && (
          <motion.div
            key="stage6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">🔄</span>
                  {t("pt.stage6")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {wrongSentences.length === 0 ? (
                  <div className="text-center py-8">
                    <Star className="w-16 h-16 mx-auto mb-4 text-secondary" />
                    <div className="text-xl font-bold text-primary mb-2">{t("pt.perfect")}</div>
                    <div className="text-muted-foreground">{t("pt.noWrong")}</div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {wrongSentences.map((s, i) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-muted rounded-xl">
                        <div>
                          <div className="font-semibold text-primary">{s.base}</div>
                          <div className="text-sm text-muted-foreground">{s.ko}</div>
                        </div>
                        <Button
                          onClick={() => speakText(s.base)}
                          variant="outline"
                          size="sm"
                        >
                          <Volume2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  onClick={handleStage6Complete}
                  className="w-full rounded-xl bg-secondary hover:bg-secondary/90 text-white"
                  size="lg"
                >
                  <Check className="w-4 h-4 mr-2" />
                  {t("pt.repeatAllDone")}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </GameStageShell>
  );
}