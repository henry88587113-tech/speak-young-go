import React, { useState, useEffect, useRef, useCallback } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { shuffleArray } from "../../lib/gameData";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { Button } from "@/components/ui/button";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { Mic, Volume2, MicOff, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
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

  // 문장 초기화
  useEffect(() => {
    const level = user?.level || 1;
    const pool = getSentencesForLevel(level);
    setSentences(shuffleArray(pool).slice(0, TOTAL));
  }, [user?.level]);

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
    const level = user?.level || 1;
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
    <div>
      <GameHeader
        title="쉐도잉"
        emoji="🎤"
        score={score}
        combo={0}
        current={current + 1}
        total={TOTAL}
        correctCount={correct}
        incorrectCount={incorrect}
        isExamMode={false}
      />

      <div className="max-w-lg mx-auto px-4 py-8">
        {/* 문장 카드 */}
        <div className="bg-white rounded-3xl shadow-md border border-border p-8 mb-6 text-center">
          <p className="text-2xl font-black text-primary leading-relaxed mb-3">{q.en}</p>
          <p className="text-base text-muted-foreground">{q.ko}</p>
        </div>

        {/* 듣기 버튼 — 재생 중에는 파형 애니메이션과 '재생 중' 상태를 보여 준다 */}
        <Button
          onClick={() => speak(q.en)}
          data-testid="shadowing-listen"
          data-speaking={speaking ? "1" : "0"}
          className={`w-full mb-4 h-12 rounded-2xl text-white font-bold text-base gap-2 ${
            speaking ? "bg-indigo-600 hover:bg-indigo-600" : "bg-blue-500 hover:bg-blue-600"
          }`}
        >
          {speaking ? (
            <span className="flex items-end gap-0.5 h-5" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-white animate-pulse"
                  style={{ height: `${[10, 18, 14, 20][i]}px`, animationDelay: `${i * 120}ms` }}
                />
              ))}
            </span>
          ) : (
            <Volume2 className="w-5 h-5" />
          )}
          {speaking ? t("gc2.speaking") : t("gc2.listenNative")}
        </Button>

        {/* 녹음 버튼 */}
        {!hasSpeechAPI || micError ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center mb-4" data-testid="shadowing-mic-error">
            <MicOff className="w-8 h-8 text-amber-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-amber-800">
              {micError || t("gc2.micNotSupported")}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{t("gc2.micHelp")}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button onClick={() => { if (!hasSpeechAPI) return; setMicError(""); startRecording(); }} variant="outline" className="rounded-xl text-sm" disabled={!hasSpeechAPI}>
                <Mic className="w-4 h-4 mr-1" /> {t("gc2.micRetry")}
              </Button>
              <Button onClick={goNext} variant="outline" className="rounded-xl text-sm">
                {t("gc2.skipSentence")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-center mb-4">
            <button
              onClick={isListening ? stopRecording : startRecording}
              disabled={roundScore !== null}
              className={`w-24 h-24 rounded-full flex flex-col items-center justify-center shadow-lg transition-all font-bold text-white gap-1 ${
                roundScore !== null
                  ? "bg-gray-300 cursor-not-allowed"
                  : isListening
                  ? "bg-red-500 animate-pulse scale-110"
                  : "bg-red-500 hover:bg-red-600 hover:scale-105"
              }`}
            >
              <Mic className="w-8 h-8" />
              <span className="text-xs">{isListening ? t("gc2.listening") : t("gc2.record")}</span>
            </button>
          </div>
        )}

        {/* 인식된 텍스트 */}
        {recognized && (
          <div className="bg-muted/40 rounded-2xl p-4 mb-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">{t("gc2.youSaid")}</p>
            <p className="text-base font-semibold text-foreground italic">"{recognized}"</p>
          </div>
        )}

        {/* 점수 결과 */}
        {roundScore !== null && (
          <div className="bg-white rounded-2xl border border-border p-5 mb-4 text-center shadow-sm">
            <div className="text-5xl font-black text-primary mb-1">{roundScore}<span className="text-lg text-muted-foreground">{t("gh.points")}</span></div>
            <div className={`text-xl font-bold ${feedback.color}`}>{feedback.text}</div>
          </div>
        )}

        {/* 다음 버튼 */}
        {(roundScore !== null || micError || !hasSpeechAPI) && (
          <Button
            onClick={goNext}
            className="w-full h-12 rounded-2xl bg-secondary hover:bg-secondary/90 text-white font-bold text-base gap-2"
          >
            {current + 1 >= TOTAL ? t("gc2.viewResult") : t("gc2.nextSentence")}
            <ChevronRight className="w-5 h-5" />
          </Button>
        )}
      </div>
    </div>
  );
}