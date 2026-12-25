import React, { useState, useEffect, useRef, useCallback } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { shuffleArray } from "../../lib/gameData";
import GameStageShell, { GameQuestionCard, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { Button } from "@/components/ui/button";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { Mic, Volume2, MicOff, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { gameLevelFromParam } from "@/lib/levelFilter";
import { speakTutor, stopTutorSpeech } from "@/lib/tutorSpeech";

const SHADOWING_SENTENCES = {
  beginner: [
    { en: "I eat pizza every day.", ko: "나는 매일 피자를 먹어요." },
    { en: "She likes to read books.", ko: "그녀는 책 읽는 것을 좋아해요." },
    { en: "We go to school together.", ko: "우리는 함께 학교에 가요." },
    { en: "He plays soccer on weekends.", ko: "그는 주말에 축구를 해요." },
    { en: "They drink coffee in the morning.", ko: "그들은 아침에 커피를 마셔요." },
  ],
  intermediate: [
    { en: "I have been studying English for two years.", ko: "나는 2년째 영어를 공부하고 있어요." },
    { en: "She is going to visit her friend tomorrow.", ko: "그녀는 내일 친구를 방문할 예정이에요." },
    { en: "We should practice speaking every day.", ko: "우리는 매일 말하기 연습을 해야 해요." },
    { en: "He decided to change his job last year.", ko: "그는 작년에 직업을 바꾸기로 결정했어요." },
    { en: "They have never been to Korea before.", ko: "그들은 한국에 한 번도 가본 적이 없어요." },
  ],
  advanced: [
    { en: "The more you practice, the better you become.", ko: "연습할수록 더 잘하게 돼요." },
    { en: "It is important to review what you have learned.", ko: "배운 것을 복습하는 것이 중요해요." },
    { en: "She has been working on this project since Monday.", ko: "그녀는 월요일부터 이 프로젝트를 진행하고 있어요." },
    { en: "Despite the difficulty, he never gave up his dream.", ko: "어려움에도 불구하고 그는 꿈을 포기하지 않았어요." },
    { en: "The key to success is consistency and dedication.", ko: "성공의 열쇠는 일관성과 헌신이에요." },
  ],
};

function getSentencesForLevel(level) {
  if (level <= 3) return SHADOWING_SENTENCES.beginner;
  if (level <= 6) return SHADOWING_SENTENCES.intermediate;
  return SHADOWING_SENTENCES.advanced;
}

function calcScore(recognized, original) {
  if (!recognized) return 0;
  const orig = original.toLowerCase().replace(/[.,!?]/g, "").split(" ");
  const reco = recognized.toLowerCase().replace(/[.,!?]/g, "").split(" ");
  let matches = 0;
  orig.forEach(word => { if (reco.includes(word)) matches++; });
  return Math.round((matches / orig.length) * 100);
}

function getFeedbackLabel(score) {
  if (score >= 90) return { text: "Excellent! 😊", color: "text-green-600" };
  if (score >= 70) return { text: "Great! 👍", color: "text-blue-600" };
  if (score >= 50) return { text: "Good! 💪", color: "text-yellow-600" };
  return { text: "Try again! 🔄", color: "text-red-500" };
}

const TOTAL = 5;

export default function ShadowingGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);

  const [sentences, setSentences] = useState([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [scores, setScores] = useState([]);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [recognized, setRecognized] = useState("");
  const [roundScore, setRoundScore] = useState(null);
  const [micError, setMicError] = useState(""); // 마이크 오류 안내 문구(비어 있으면 정상)
  const [hasSpeechAPI, setHasSpeechAPI] = useState(true);
  const [speaking, setSpeaking] = useState(false); // 원어민 음성 재생 중 표시

  const recognitionRef = useRef(null);
  const gameStartTimeRef = useRef(Date.now());
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  // 🎮 인터랙티브 튜토리얼 — 첫 문장이 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("shadowing", { ready: !isComplete && sentences.length > 0 });

  // 문장 초기화
  useEffect(() => {
    const level = gameLevel;
    const pool = getSentencesForLevel(level);
    setSentences(shuffleArray(pool).slice(0, TOTAL));
  }, [gameLevel]);

  // SpeechRecognition 지원 여부 확인
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) setHasSpeechAPI(false);
  }, []);

  // 게임 세션 초기화
  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "shadowing");
    answersRef.current = [];
    gameStartTimeRef.current = Date.now();
    if (user) {
      startGameSession({ userId: user.id, gameType: "shadowing", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: "solo" });
    }
  }, [user?.id]);

  // 원어민 음성 — 성우 음성(MP3) 우선, 실패하면 브라우저 내장 음성으로 자동 폴백
  const speakHandleRef = useRef(null);
  const speak = useCallback((text) => {
    try { stopTutorSpeech(); } catch (e) { /* noop */ }
    setSpeaking(true);
    speakHandleRef.current = speakTutor({
      text,
      lang: "en-US",
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }, []);

  useEffect(() => () => {
    try { stopTutorSpeech(); } catch (e) { /* noop */ }
  }, []);

  // 마이크 오류 코드 → 친절한 한국어 안내 (영어 raw 오류를 그대로 보여 주지 않는다)
  const micMessage = useCallback((code) => {
    if (code === "not-allowed" || code === "service-not-allowed") return t("gc2.micNotAllowed");
    if (code === "audio-capture") return t("gc2.micNotFound");
    if (code === "network") return t("gc2.micNetwork");
    if (code === "no-speech") return t("gc2.micNoSpeech");
    return t("gc2.micErrorGeneric");
  }, [t]);

  const startRecording = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setHasSpeechAPI(false); setMicError(t("gc2.micNotSupported")); return; }

    setRecognized("");
    setRoundScore(null);
    setIsListening(true);
    setMicError("");

    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || "";
      setRecognized(text);
      const s = calcScore(text, sentences[current].en);
      setRoundScore(s);
      setIsListening(false);
    };

    recognition.onerror = (e) => {
      setIsListening(false);
      // 오류 코드가 무엇이든 화면에는 한국어 안내만 보여 준다.
      setMicError(micMessage(e?.error));
    };

    recognition.onend = () => { setIsListening(false); };

    try {
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setMicError(micMessage(err?.name || err?.message));
    }
  }, [sentences, current, micMessage, t]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const goNext = useCallback(() => {
    const thisScore = roundScore ?? 0;
    const newScores = [...scores, thisScore];
    const newTotal = score + thisScore;
    const isC = thisScore >= 70;

    setScores(newScores);
    setScore(newTotal);
    if (isC) setCorrect(c => c + 1);
    else setIncorrect(i => i + 1);

    // 답안 기록
    answersRef.current.push({
      question_index: current,
      sentence: sentences[current]?.en || "",
      user_answer: recognized || "",
      completed: thisScore >= 70,
      response_time_ms: 0,
    });

    const nextIdx = current + 1;
    if (nextIdx >= TOTAL) {
      setIsComplete(true);
      // saveGameResult를 통한 서버 저장
      if (user) {
        const avg = Math.round(newScores.reduce((a, b) => a + b, 0) / newScores.length);
        const correctCount = newScores.filter(s => s >= 70).length;
        const totalTime = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
        saveGameResult({
          userId: user.id,
          gameType: "shadowing",
          score: avg,
          correctCount,
          totalCount: TOTAL,
          timeSpentSeconds: totalTime,
          level: user?.level ? String(user.level) : "",
          sessionId: sessionIdRef.current,
          answers: answersRef.current,
        });
      }
    } else {
      setCurrent(nextIdx);
      setRecognized("");
      setRoundScore(null);
      setMicError("");
    }
  }, [roundScore, scores, score, current, user]);

  const restart = () => {
    try { stopTutorSpeech(); } catch (e) { /* noop */ }
    setSpeaking(false);
    if (recognitionRef.current) recognitionRef.current.stop();
    const level = gameLevel;
    const pool = getSentencesForLevel(level);
    setSentences(shuffleArray(pool).slice(0, TOTAL));
    setCurrent(0);
    setScore(0);
    setScores([]);
    setCorrect(0);
    setIncorrect(0);
    setIsComplete(false);
    setRecognized("");
    setRoundScore(null);
    setIsListening(false);
    // 세션 초기화
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "shadowing");
    answersRef.current = [];
    gameStartTimeRef.current = Date.now();
  };

  if (isComplete) {
    const avg = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    return (
      <GameComplete
        score={avg}
        correct={correct}
        total={TOTAL}
        onRestart={restart}
        wrongWords={[]}
        gameType="shadowing"
      />
    );
  }

  if (!sentences.length) return null;

  const q = sentences[current];
  const feedback = roundScore !== null ? getFeedbackLabel(roundScore) : null;

  return (
    <GameStageShell
      title="쉐도잉" emoji="🎤" score={score}
      subtitle="원어민 발음을 듣고 따라 말해 보세요"
      current={current + 1} total={TOTAL}
      correctCount={correct} incorrectCount={incorrect}
      gameType="shadowing"
      testId="shadowing-stage"
      tutorial={tutorial}
    >
      <GameQuestionCard chip="따라 말하기" chips={[{ label: `Q${current + 1} / ${TOTAL}`, plain: true }]}>
        <p className="gq-prompt" style={{ textAlign: "center" }}>{q.en}</p>
        <p className="gq-sub" style={{ textAlign: "center" }}>{q.ko}</p>
      </GameQuestionCard>

      {/* 듣기 버튼 */}
      <button
        type="button"
        onClick={() => speak(q.en)}
        data-testid="shadowing-listen"
        data-tutorial="shadowing-listen"
        data-speaking={speaking ? "1" : "0"}
        className="gbtn is-primary is-block is-lg"
        style={{ marginBottom: 14 }}
      >
        {speaking ? (
          <span style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height: 20 }} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} style={{ width: 4, borderRadius: 99, background: "#fff", height: [10, 18, 14, 20][i], display: "inline-block" }} />
            ))}
          </span>
        ) : (
          <Volume2 className="w-5 h-5" />
        )}
        {speaking ? t("gc2.speaking") : t("gc2.listenNative")}
      </button>

      {/* 녹음 버튼 */}
      {!hasSpeechAPI || micError ? (
        <div className="gfb" style={{ background: "var(--g-warn-soft)", borderColor: "var(--g-warn-border)", color: "var(--g-warn-text)", display: "block", textAlign: "center" }} data-testid="shadowing-mic-error">
          <MicOff className="w-8 h-8 mx-auto mb-2" />
          <p style={{ margin: 0, fontWeight: 800 }}>{micError || t("gc2.micNotSupported")}</p>
          <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600 }}>{t("gc2.micHelp")}</p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 12 }}>
            <GameStageButton onClick={() => { if (!hasSpeechAPI) return; setMicError(""); startRecording(); }} disabled={!hasSpeechAPI}>
              <Mic className="w-4 h-4" /> {t("gc2.micRetry")}
            </GameStageButton>
            <GameStageButton onClick={goNext}>{t("gc2.skipSentence")}</GameStageButton>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
          <button
            type="button"
            onClick={isListening ? stopRecording : startRecording}
            data-tutorial="shadowing-record"
            disabled={roundScore !== null}
            style={{
              width: 104, height: 104, borderRadius: 999, border: "none",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
              color: "#fff", fontWeight: 800, cursor: roundScore !== null ? "not-allowed" : "pointer",
              background: roundScore !== null ? "#94A3B8" : "#EF4444",
              boxShadow: isListening ? "0 0 0 10px rgba(239,68,68,.2)" : "0 12px 24px -12px rgba(239,68,68,.6)",
              transform: isListening ? "scale(1.06)" : "none",
              transition: "all .15s ease",
            }}
          >
            <Mic className="w-8 h-8" />
            <span style={{ fontSize: 12 }}>{isListening ? t("gc2.listening") : t("gc2.record")}</span>
          </button>
        </div>
      )}

      {/* 인식된 텍스트 */}
      {recognized && (
        <div className="gfb is-info" style={{ marginBottom: 14 }}>
          <span className="gfb-icon">🎧</span>
          <div>
            <p className="gfb-title" style={{ fontSize: 13 }}>{t("gc2.youSaid")}</p>
            <p className="gfb-desc" style={{ fontStyle: "italic" }}>"{recognized}"</p>
          </div>
        </div>
      )}

      {/* 점수 결과 */}
      {roundScore !== null && (
        <div className="gq-card" style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontSize: 46, fontWeight: 900, lineHeight: 1, color: "var(--g-accent-text)" }}>
            {roundScore}<span style={{ fontSize: 16, color: "var(--g-sub)" }}>{t("gh.points")}</span>
          </div>
          <div className={`text-xl font-bold ${feedback.color}`} style={{ marginTop: 4 }}>{feedback.text}</div>
        </div>
      )}

      {/* 다음 버튼 */}
      {(roundScore !== null || micError || !hasSpeechAPI) && (
        <GameStageButton variant="primary" size="lg" block onClick={goNext}>
          {current + 1 >= TOTAL ? t("gc2.viewResult") : t("gc2.nextSentence")}
          <ChevronRight className="w-5 h-5" />
        </GameStageButton>
      )}
    </GameStageShell>
  );
}
