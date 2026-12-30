import React, { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import GameComplete from "../../components/games/GameComplete";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";
import { spreadChoiceOptions, mulberry32, hashString } from "@/lib/choiceSpread";

const MOCK_QUESTIONS = {
  high: [
    { type: "어휘", question: "밑줄 친 단어의 뜻으로 알맞은 것은?", sentence: "The phenomenon attracted many scientists.", target: "phenomenon", answer: "현상", options: ["현상", "기록", "의견", "계획"], ko: "그 현상은 많은 과학자의 관심을 끌었다." },
    { type: "어휘", question: "밑줄 친 단어의 뜻으로 알맞은 것은?", sentence: "The scientist remained skeptical about the new theory.", target: "skeptical", answer: "회의적인", options: ["회의적인", "열정적인", "확신하는", "기쁜"], ko: "과학자는 새 이론에 대해 회의적이었다." },
    { type: "어휘", question: "다음 빈칸에 알맞은 단어는?", sentence: "His argument was based on ___ evidence.", answer: "empirical", options: ["empirical", "empirically", "imagine", "imagination"], ko: "그의 주장은 경험적 증거에 기반했다." },
    { type: "문법", question: "빈칸에 알맞은 것은?", sentence: "If I ___ rich, I would travel the world.", answer: "were", options: ["were", "am", "is", "be"], ko: "내가 부유하다면, 세계를 여행할 텐데." },
    { type: "어휘", question: "밑줄 친 단어와 가장 비슷한 뜻은?", sentence: "The painting has an abstract style.", target: "abstract", answer: "theoretical", options: ["theoretical", "realistic", "simple", "colorful"], ko: "그 그림은 추상적인 스타일이다." },
    { type: "문법", question: "빈칸에 알맞은 것은?", sentence: "She has been studying English ___ 3 years.", answer: "for", options: ["for", "since", "during", "while"], ko: "그녀는 3 년 동안 영어를 공부해왔다." },
    { type: "어휘", question: "밑줄 친 단어의 뜻으로 알맞은 것은?", sentence: "The scientist proposed a new hypothesis.", target: "hypothesis", answer: "가설", options: ["가설", "결론", "사실", "증거"], ko: "과학자는 새로운 가설을 제안했다." },
    { type: "독해", question: "빈칸에 알맞은 단어는?", sentence: "Contrary to popular belief, the study found ___.", answer: "otherwise", options: ["otherwise", "similarly", "equally", "likewise"], ko: "일반적인 믿음과 달리, 연구는 다른 결과를 발견했다." },
    { type: "문법", question: "빈칸에 알맞은 것은?", sentence: "Not only ___ he smart, but he is also kind.", answer: "is", options: ["is", "does", "has", "be"], ko: "그는 똑똑할 뿐만 아니라, 친절하기도 하다." },
    { type: "어휘", question: "다음 빈칸에 알맞은 단어는?", sentence: "She used ___ to convince the audience.", answer: "rhetoric", options: ["rhetoric", "convincing", "angrily", "forcefully"], ko: "그녀는 수사학을 사용해 청중을 설득했다." },
  ],
  toeic: [
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "___ the difficulty, she finished the project on time.", answer: "Despite", options: ["Despite", "Because", "Since", "While"], ko: "어려움에도 불구하고, 그녀는 제때 프로젝트를 완성했다." },
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "He was tired; ___, he kept working.", answer: "however", options: ["however", "because", "since", "so"], ko: "그는 피곤했다; 그러나 계속 일했다." },
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "She studied hard; ___, she passed the exam.", answer: "therefore", options: ["therefore", "however", "but", "although"], ko: "그녀는 열심히 공부했다; 따라서 합격했다." },
    { type: "문법", question: "빈칸에 알맞은 것은?", sentence: "The meeting ___ postponed last week because of the storm.", answer: "was", options: ["was", "have been", "will be", "is being"], ko: "그 회의는 폭우 때문에 지난주에 연기되었다." },
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "I don't know ___ she is coming to the meeting.", answer: "whether", options: ["whether", "although", "despite", "unless"], ko: "나는 그녀가 회의에 올지 모르겠다." },
    { type: "어휘", question: "빈칸에 알맞은 것은?", sentence: "Study hard, ___ you will fail the test.", answer: "otherwise", options: ["otherwise", "therefore", "however", "moreover"], ko: "열심히 공부해, 그렇지 않으면 시험에 떨어질 거야." },
    { type: "문법", question: "빈칸에 알맞은 것은?", sentence: "Could you please ___ the proposal by Friday?", answer: "review", options: ["review", "reviews", "reviewed", "reviewing"], ko: "금요일까지 제안서를 검토해 주시겠어요?" },
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "He is kind ___ strict with his students.", answer: "whereas", options: ["whereas", "because", "since", "so"], ko: "그는 학생들에게 친절한 반면 엄격하다." },
    { type: "어휘", question: "빈칸에 알맞은 것은?", sentence: "We ___ your continued support and cooperation.", answer: "appreciate", options: ["appreciate", "ignore", "deny", "avoid"], ko: "지속적인 지원과 협조에 감사드립니다." },
    { type: "어휘", question: "빈칸에 알맞은 접속사는?", sentence: "___, the project was a great success.", answer: "Nevertheless", options: ["Nevertheless", "Because", "Since", "So"], ko: "그럼에도 불구하고, 프로젝트는 큰 성공이었다." },
  ],
};

const TYPE_COLORS = {
  "어휘": "bg-blue-100 text-blue-700",
  "문법": "bg-green-100 text-green-700",
  "독해": "bg-purple-100 text-purple-700",
};

function getQuestions(curriculumId) {
  return MOCK_QUESTIONS[curriculumId] || MOCK_QUESTIONS.high;
}

// 🖍️ 2026-12-31 뮤즈 FAIL: "밑줄 친 단어" 라는 발문인데 문장에 밑줄이 없어 대상 단어를 추측해야 했다.
//   target(없으면 보기·정답에서 문장 속 영어 단어)을 찾아 그 단어만 밑줄·굵게 그린다.
function examTargetOf(q) {
  if (!q) return "";
  if (q.target && String(q.sentence || "").includes(q.target)) return q.target;
  const ans = String(q.answer || "");
  if (/^[A-Za-z][A-Za-z -]*$/.test(ans) && String(q.sentence || "").includes(ans)) return ans;
  return "";
}

function renderExamSentence(sentence, target, answer = "") {
  const text = String(sentence || "");
  const word = examTargetOf({ sentence: text, target, answer });
  if (!word) return text;
  const at = text.indexOf(word);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <u
        data-testid="mockexam-underline"
        style={{ textDecorationThickness: "2px", textUnderlineOffset: "4px", fontWeight: 900 }}
      >
        {word}
      </u>
      {text.slice(at + word.length)}
    </>
  );
}

export default function MockExamGame() {
  const { t } = useI18n();
  const outletContext = useOutletContext() || {};
  const user = outletContext.user || null;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const curriculumId = searchParams.get("curriculum") || "high";

  const sessionIdRef = useRef("");
  const gameStartTimeRef = useRef(Date.now());
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600);
  const [currentQ, setCurrentQ] = useState(0);
  // 🎮 인터랙티브 튜토리얼 — 시험지가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("mock_exam", { ready: !submitted && questions.length > 0 });

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "mock_exam");
    if (user) {
      startGameSession({ userId: user.id, gameType: "mock_exam", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: "solo" });
    }
  }, [user?.id]);

  useEffect(() => {
    const qs = getQuestions(curriculumId).sort(() => Math.random() - 0.5).slice(0, 10);
    // 🎲 정답 셔플(2026-12-24): 보기가 정답 ① 고정(20/20)이었다 → 시드 고정 Fisher–Yates + 정답 위치 균등 배치.
    //    채점·해설·오답노트는 q.answer 문자열 비교 그대로(오답노트 choices 도 섞인 보기 순서).
    setQuestions(spreadChoiceOptions(qs, mulberry32(hashString(`younggo-mock-exam-${curriculumId}`))));
  }, [curriculumId]);

  useEffect(() => {
    if (submitted || questions.length === 0) return;
    if (tutorial.open) return; // 🎮 튜토리얼이 열린 동안 시험 타이머 일시정지(닫힌 뒤 남은 시간부터)
    if (timeLeft <= 0) {
      setSubmitted(true);
      return;
    }
    const timerId = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(timerId);
  }, [timeLeft, submitted, questions.length, tutorial.open]);

  const handleAnswer = (qIndex, opt) => {
    if (submitted) return;
    setAnswers(p => ({ ...p, [qIndex]: opt }));
  };

  const handleSubmit = () => setSubmitted(true);

  useEffect(() => {
    if (!submitted || questions.length === 0 || !user) return;
    const correct = questions.filter((q, i) => answers[i] === q.answer).length;
    const finalScore = correct * 100;
    const totalTime = 600 - timeLeft;
    const ansList = questions.map((q, i) => ({
      question_index: i,
      user_answer: answers[i] || "",
      response_time_ms: 0,
      word: q.answer || "",
    }));
    saveGameResult({
      userId: user.id, gameType: "mock_exam", score: finalScore,
      correctCount: correct, totalCount: questions.length,
      timeSpentSeconds: totalTime,
      isExam: true,
      level: user?.level ? String(user.level) : "",
      sessionId: sessionIdRef.current, answers: ansList,
    });
  }, [submitted]);

  const score = submitted
    ? questions.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 10 : 0), 0)
    : 0;

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");

  const restartWrongOnly = () => {
    const wrongQs = questions.filter((q, i) => answers[i] !== q.answer);
    if (wrongQs.length === 0) return;
    setQuestions(wrongQs);
    setAnswers({});
    setCurrentQ(0);
    setTimeLeft(600);
    setSubmitted(false);
  };

  if (submitted && questions.length > 0) {
    const correct = questions.filter((q, i) => answers[i] === q.answer).length;
    // ⚠️ 오답노트의 '내 답'이 다른 문제의 답으로 나오던 문제(2026-12-24): filter 뒤 map 의 i 는 걸러진 배열 인덱스(0,1…)라
    //    원래 문항 번호(i)와 어긋났다. 원래 인덱스를 붙들고 filter→map 해서 내 답·해설이 그 문항과 정확히 맞게 한다.
    const wrongWords = questions
      .map((q, i) => ({ q, i }))
      .filter(({ q, i }) => answers[i] !== q.answer)
      .map(({ q, i }) => ({
        emoji: "📝",
        correct: q.answer,
        userAnswer: answers[i] || t("gc2.noAnswer"),
        prompt: `${q.question || ""} ${q.sentence || ""}`.trim(),
        choices: q.options,
        explanation: q.ko
      }));
    return (
      <GameComplete
        score={score * 10}
        correct={correct}
        total={questions.length}
        wrongWords={wrongWords}
        gameType="mock-exam"
        onRestart={() => window.location.reload()}
        onRestartWrongOnly={restartWrongOnly}
      />
    );
  }

  if (questions.length === 0) return null;

  const q = questions[currentQ];
  const answeredCount = Object.keys(answers).length;
  const isLast = currentQ === questions.length - 1;

  return (
    <GameStageShell
      title="모의고사" emoji="📝"
      subtitle={`${t("gc2.answered", { a: answeredCount, b: questions.length })} · ${t("gc2.qNumber", { n: currentQ + 1 })}`}
      current={currentQ + 1} total={questions.length}
      correctCount={0} incorrectCount={0}
      hideStats
      timer={timeLeft} timerText={`${mm}:${ss}`} timerDangerAt={60} isExamMode={true}
      gameType="mock-exam"
      testId="mockexam-stage"
      tutorial={tutorial}
      footer={
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {questions.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentQ(i)}
                aria-label={`${i + 1}번 문제`}
                style={{
                  width: 36, height: 36, borderRadius: 99,
                  border: "2px solid " + (currentQ === i ? "var(--g-accent)" : answers[i] ? "var(--g-success-border)" : "var(--g-border)"),
                  background: currentQ === i ? "var(--g-accent)" : answers[i] ? "var(--g-success-soft)" : "var(--g-panel)",
                  color: currentQ === i ? "#fff" : answers[i] ? "var(--g-success-text)" : "var(--g-sub)",
                  fontWeight: 900, fontSize: 13, cursor: "pointer",
                }}
              >{i + 1}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <GameStageButton onClick={() => navigate(-1)}>{t("gc2.leave")}</GameStageButton>
            {currentQ > 0 && (
              <GameStageButton onClick={() => setCurrentQ(p => p - 1)}>← {t("gc2.prev")}</GameStageButton>
            )}
            {!isLast ? (
              <GameStageButton variant="primary" onClick={() => setCurrentQ(p => p + 1)}>{t("gc2.next")} →</GameStageButton>
            ) : (
              <GameStageButton variant="primary" onClick={handleSubmit} data-testid="mockexam-submit">{t("gc2.submit")}</GameStageButton>
            )}
          </div>
        </>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQ}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
        >
          <GameQuestionCard
            chip={q.type || "문제"}
            chips={[{ label: t("gc2.qNumber", { n: currentQ + 1 }), plain: true }]}
          >
            <p className="gq-sub" style={{ marginTop: 0, marginBottom: 8 }}>{q.question}</p>
            <p className="gq-prompt" data-testid="mockexam-prompt" data-tutorial="mockexam-prompt">{renderExamSentence(q.sentence, q.target, q.answer)}</p>
            {/* 시험 중에는 번역 문장을 숨긴다 — 정답 단어(회의적이었다·현상·가설 등)가 그대로 노출됐다(2026-12-17). */}
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="mockexam-choices">
            {q.options.map((opt, oi) => {
              const isSel = answers[currentQ] === opt;
              return (
                <GameOptionButton
                  key={opt}
                  label={opt}
                  index={oi}
                  state={isSel ? "selected" : "idle"}
                  showTag={isSel ? "선택" : undefined}
                  onClick={() => handleAnswer(currentQ, opt)}
                  testId={`mockexam-option-${oi}`}
                />
              );
            })}
          </div>
          <p style={{ marginTop: 14, fontSize: 13, fontWeight: 700, color: "var(--g-sub)", textAlign: "center" }}>
            답을 고르면 문제 번호가 초록색으로 바뀌어요. 마지막 문제에서 [제출]을 누르면 오답노트가 만들어집니다.
          </p>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
