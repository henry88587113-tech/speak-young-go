import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import GameComplete from "../../components/games/GameComplete";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";
import { gameLevelFromParam } from "@/lib/levelFilter";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";
import { spreadChoiceOptions, mulberry32, hashString } from "@/lib/choiceSpread";

const TIME_LIMIT = 15;

const CONTEXT_DATA = {
  elem34: [
    { sentence: "I ___ an apple every day.", answer: "eat", options: ["eat", "run", "sleep", "swim"], ko: "나는 매일 사과를 먹어." },
    { sentence: "She ___ to school by bus.", answer: "goes", options: ["goes", "runs", "flies", "swims"], ko: "그녀는 버스로 학교에 가." },
    { sentence: "The ___ is shining brightly.", answer: "sun", options: ["sun", "rain", "snow", "wind"], ko: "태양이 밝게 빛나고 있어." },
    { sentence: "I like to read ___.", answer: "books", options: ["books", "cars", "dogs", "milk"], ko: "나는 책 읽기를 좋아해." },
    { sentence: "My ___ is very cute.", answer: "cat", options: ["cat", "bus", "pen", "rain"], ko: "내 고양이는 아주 귀여워." },
    { sentence: "We drink ___ every morning.", answer: "milk", options: ["milk", "snow", "book", "fire"], ko: "우리는 매일 아침 우유를 마셔." },
    { sentence: "He lives in a big ___.", answer: "house", options: ["house", "star", "bird", "fish"], ko: "그는 큰 집에 살아." },
    { sentence: "The ___ is singing in the tree.", answer: "bird", options: ["bird", "fish", "milk", "pen"], ko: "새가 나무에서 노래하고 있어." },
    { sentence: "I write with a ___.", answer: "pen", options: ["pen", "egg", "milk", "star"], ko: "나는 펜으로 써." },
    { sentence: "The ___ is in the pond.", answer: "fish", options: ["fish", "book", "bus", "snow"], ko: "물고기가 연못에 있어." },
  ],
  elem56: [
    { sentence: "She loves to ___ new places.", answer: "discover", options: ["discover", "arrive", "rely", "belong"], ko: "그녀는 새로운 곳을 발견하는 것을 좋아해." },
    { sentence: "We must protect the ___.", answer: "environment", options: ["environment", "homework", "weather", "schedule"], ko: "우리는 환경을 보호해야 해." },
    { sentence: "They will ___ the new year together.", answer: "celebrate", options: ["celebrate", "arrive", "rely", "belong"], ko: "그들은 함께 새해를 축하할 거야." },
    { sentence: "Learning a new ___ is fun.", answer: "language", options: ["language", "learn", "cleverly", "difficult"], ko: "새로운 언어를 배우는 건 재미있어." },
    { sentence: "Everyone deserves ___.", answer: "freedom", options: ["freedom", "free", "freely", "freeing"], ko: "모든 사람은 자유를 누릴 자격이 있어." },
    { sentence: "He has a lot of ___.", answer: "knowledge", options: ["knowledge", "know", "wisely", "sunny"], ko: "그는 많은 지식을 가지고 있어." },
    { sentence: "She can ___ a perfect future.", answer: "imagine", options: ["imagine", "imagination", "imaginary", "imaginably"], ko: "그녀는 완벽한 미래를 상상할 수 있어." },
    { sentence: "It was a great ___.", answer: "adventure", options: ["adventure", "adventurous", "adventurously", "adventures"], ko: "그것은 멋진 모험이었어." },
    { sentence: "Life is a long ___.", answer: "journey", options: ["journey", "journeying", "journeyed", "journeys"], ko: "인생은 긴 여행이야." },
    { sentence: "Music brings ___ to people.", answer: "harmony", options: ["harmony", "harmonize", "harmoniously", "harmonious"], ko: "음악은 사람들에게 조화를 가져다줘." },
  ],
  mid1: [
    { sentence: "She wants to ___ her dream.", answer: "achieve", options: ["achieve", "arrive", "rely", "belong"], ko: "그녀는 꿈을 이루고 싶어해." },
    { sentence: "He always tries to ___ others.", answer: "encourage", options: ["encourage", "rely", "consist", "belong"], ko: "그는 항상 다른 사람을 격려하려 해." },
    { sentence: "It is ___ to study every day.", answer: "important", options: ["important", "importance", "importantly", "import"], ko: "매일 공부하는 것은 중요해." },
    { sentence: "She is always ___ about her work.", answer: "honest", options: ["honest", "honesty", "honestly", "honestness"], ko: "그녀는 항상 일에 대해 정직해." },
    { sentence: "We ___ that he will succeed.", answer: "believe", options: ["believe", "rely", "consist", "belong"], ko: "우리는 그가 성공할 것을 믿어." },
    { sentence: "He is ___ for her help.", answer: "grateful", options: ["grateful", "angry", "bored", "confused"], ko: "그는 그녀의 도움에 감사해." },
    { sentence: "This game is ___.", answer: "fantastic", options: ["fantastic", "enjoy", "interest", "excite"], ko: "이 게임은 환상적이야." },
    { sentence: "She will ___ her skills.", answer: "develop", options: ["develop", "development", "developer", "developing"], ko: "그녀는 기술을 발전시킬 거야." },
    { sentence: "This is a big ___.", answer: "challenge", options: ["challenge", "challenging", "challenges", "challenged"], ko: "이것은 큰 도전이야." },
    { sentence: "Life is a long ___.", answer: "journey", options: ["journey", "journeying", "journeyed", "journeys"], ko: "인생은 긴 여정이야." },
  ],
  mid2: [
    { sentence: "She ___ her goals every year.", answer: "accomplishes", options: ["accomplishes", "arrive", "rely", "belong"], ko: "그녀는 매년 목표를 성취해." },
    { sentence: "He showed great ___ for the project.", answer: "enthusiasm", options: ["enthusiasm", "enthusiastic", "enthusiastically", "enthuse"], ko: "그는 프로젝트에 큰 열정을 보였어." },
    { sentence: "The result was a ___ of their actions.", answer: "consequence", options: ["consequence", "color", "season", "schedule"], ko: "그 결과는 그들의 행동의 결과야." },
    { sentence: "Her performance was ___.", answer: "brilliant", options: ["brilliant", "brilliance", "brilliantly", "brilliantness"], ko: "그녀의 공연은 훌륭했어." },
    { sentence: "He tried to ___ his decision.", answer: "justify", options: ["justify", "arrive", "rely", "belong"], ko: "그는 자신의 결정을 정당화하려 했어." },
    { sentence: "The new design is very ___.", answer: "innovative", options: ["innovative", "innovate", "innovation", "innovatively"], ko: "새 디자인은 매우 혁신적이야." },
    { sentence: "She ___ the key point in the essay.", answer: "highlights", options: ["highlights", "arrive", "rely", "belong"], ko: "그녀는 에세이의 핵심을 강조했어." },
    { sentence: "The story was ___.", answer: "fascinating", options: ["fascinating", "fascinate", "fascination", "fascinatingly"], ko: "그 이야기는 매혹적이었어." },
    { sentence: "He is always ___ to others.", answer: "generous", options: ["generous", "generosity", "generously", "generate"], ko: "그는 항상 다른 사람에게 관대해." },
    { sentence: "She will ___ the new system.", answer: "demonstrate", options: ["demonstrate", "demonstration", "demonstrative", "demonstrably"], ko: "그녀는 새 시스템을 증명할 거야." },
  ],
  mid3: [
    { sentence: "The situation is quite ___.", answer: "ambiguous", options: ["ambiguous", "ambiguity", "ambiguously", "ambiguate"], ko: "상황은 꽤 모호해." },
    { sentence: "Climate change is ___.", answer: "inevitable", options: ["inevitable", "inevitably", "inevitability", "inevitableness"], ko: "기후변화는 불가피해." },
    { sentence: "She has a unique ___ on life.", answer: "perspective", options: ["perspective", "schedule", "color", "sound"], ko: "그녀는 삶에 대한 독특한 관점을 가지고 있어." },
    { sentence: "The flood was ___ in scale.", answer: "overwhelming", options: ["overwhelming", "overwhelm", "overwhelmingly", "overwhelms"], ko: "홍수는 규모가 압도적이었어." },
    { sentence: "Trust is ___ in any relationship.", answer: "fundamental", options: ["fundamental", "fundamentally", "fundament", "fundamentals"], ko: "신뢰는 모든 관계에서 근본적이야." },
    { sentence: "The criminal was ___.", answer: "notorious", options: ["notorious", "notoriety", "notoriously", "notoriousness"], ko: "그 범죄자는 악명높았어." },
    { sentence: "It was a ___ act.", answer: "deliberate", options: ["deliberate", "deliberately", "deliberation", "deliberateness"], ko: "그것은 의도적인 행동이었어." },
    { sentence: "She gave a very ___ answer.", answer: "elaborate", options: ["elaborate", "elaborately", "elaboration", "elaborating"], ko: "그녀는 매우 정교한 답변을 했어." },
    { sentence: "This is a ___ work of art.", answer: "magnificent", options: ["magnificent", "magnificence", "magnificently", "magnify"], ko: "이것은 장엄한 예술 작품이야." },
    { sentence: "___ art often reflects current events.", answer: "contemporary", options: ["contemporary", "contemporarily", "contemporariness", "contemporize"], ko: "현대 미술은 종종 현재 사건을 반영해." },
  ],
  high: [
    { sentence: "The ___ can be attributed to various factors.", answer: "phenomenon", options: ["phenomenon", "phenomenally", "phenomenal", "phenomenology"], ko: "그 현상은 다양한 요인에 기인할 수 있다." },
    { sentence: "She remained ___ about the new theory.", answer: "skeptical", options: ["skeptical", "skepticism", "skeptically", "skeptic"], ko: "그녀는 새 이론에 대해 회의적이었다." },
    { sentence: "His argument was based on ___ evidence.", answer: "empirical", options: ["empirical", "empirically", "empiricism", "empiric"], ko: "그의 주장은 경험적 증거에 기반했다." },
    { sentence: "The scientist proposed a new ___.", answer: "hypothesis", options: ["hypothesis", "hypothetical", "hypothesize", "hypothetically"], ko: "과학자는 새로운 가설을 제안했다." },
    { sentence: "The painting has a very ___ style.", answer: "abstract", options: ["abstract", "abstraction", "abstractly", "abstractness"], ko: "그 그림은 매우 추상적인 스타일이다." },
    { sentence: "The judge made an ___ decision.", answer: "arbitrary", options: ["arbitrary", "arbitrate", "arbitrarily", "arbitration"], ko: "판사는 임의적인 결정을 내렸다." },
    { sentence: "The brain's ___ functions are complex.", answer: "cognitive", options: ["cognitive", "cognition", "cognitively", "cognize"], ko: "뇌의 인지 기능은 복잡하다." },
    { sentence: "He faced a serious ___.", answer: "dilemma", options: ["dilemma", "solution", "answer", "color"], ko: "그는 심각한 딜레마에 직면했다." },
    { sentence: "She used ___ to convince the audience.", answer: "rhetoric", options: ["rhetoric", "convincing", "angrily", "forcefully"], ko: "그녀는 수사학을 사용해 청중을 설득했다." },
    { sentence: "His argument contained a logical ___.", answer: "paradox", options: ["paradox", "agree", "solve", "factual"], ko: "그의 주장에는 논리적 역설이 있었다." },
  ],
  toeic: [
    { sentence: "___ the difficulty, she finished the project.", answer: "Despite", options: ["Despite", "Because", "Since", "While"], ko: "어려움에도 불구하고, 그녀는 프로젝트를 완성했다." },
    { sentence: "He was tired; ___, he kept working.", answer: "however", options: ["however", "because", "since", "so"], ko: "그는 피곤했지만, 그럼에도 계속 일했다." },
    { sentence: "She studied hard; ___, she passed.", answer: "therefore", options: ["therefore", "however", "but", "although"], ko: "그녀는 열심히 공부했다; 따라서 합격했다." },
    { sentence: "He is kind ___ strict.", answer: "whereas", options: ["whereas", "because", "since", "so"], ko: "그는 친절한 반면 엄격하다." },
    { sentence: "I don't know ___ she is coming.", answer: "whether", options: ["whether", "although", "despite", "unless"], ko: "나는 그녀가 올지 모르겠다." },
    { sentence: "The meeting was ___ she was absent.", answer: "while", options: ["while", "despite", "because of", "during"], ko: "회의는 그녀가 없는 동안 진행됐다." },
    { sentence: "___, the project was a success.", answer: "Nevertheless", options: ["Nevertheless", "Because", "Since", "So"], ko: "그럼에도 불구하고, 프로젝트는 성공이었다." },
    { sentence: "Study hard, ___ you will fail.", answer: "otherwise", options: ["otherwise", "therefore", "however", "moreover"], ko: "열심히 공부해, 그렇지 않으면 실패할 거야." },
    { sentence: "The result was good; ___, we were happy.", answer: "moreover", options: ["moreover", "although", "unless", "during"], ko: "결과가 좋았다; 더욱이 우리는 행복했다." },
    { sentence: "___ he worked very hard, he failed the exam.", answer: "Although", options: ["Although", "Despite", "Because of", "Despite of"], ko: "그는 매우 열심히 일했지만 시험에 떨어졌다." },
  ],
};

function getData(id) { return CONTEXT_DATA[id] || CONTEXT_DATA.mid1; }

export default function ContextVocabGame() {
  const { t } = useI18n();
  const outletContext = useOutletContext() || {};
  const user = outletContext.user || null;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const grade = searchParams.get("grade") || "";
  const levelNum = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  // 팀 대결의 curriculum 이 우선, 없으면 학교교재 학년(grade), 그것도 없으면 난이도(?level)로 학년 세트를 고른다.
  // (2026-12-18: 예전에는 ?level=beginner 여도 늘 mid1 문장이 나와, 초등부·초급에 중1 단어가 나왔다)
  const curriculumId = searchParams.get("curriculum")
    || (CONTEXT_DATA[grade] ? grade : "")
    || (levelNum <= 2 ? "elem34" : levelNum <= 3 ? "elem56" : levelNum <= 4 ? "mid1" : levelNum <= 5 ? "mid2" : levelNum <= 6 ? "mid3" : levelNum <= 8 ? "high" : "toeic");
  const mode = searchParams.get("mode") || "study";
  const isTeamMode = mode === "team";
  const isSoloMode = mode === "solo";
  const isStudyMode = mode === "study";
  const roomId = searchParams.get("room") || "";
  const myId   = user?.id || "";

  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [round, setRound] = useState(0);
  const [total, setTotal] = useState(10);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [finished, setFinished] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);
  const [opponentLeft, setOpponentLeft] = useState(false);
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기 (게임 완료 화면은 ready=false)
  const tutorial = useGameTutorial("context_vocab", {
    ready: !finished && Boolean(current),
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

  const gameStartTimeRef = useRef(Date.now());
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["context-vocab", user?.id || "guest", curriculumId]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  useClearStudyOnLeave(studyKey, isStudyMode);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "context_vocab");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "context_vocab", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 팀전/개인전: 내 점수 Firebase 업데이트
  useEffect(() => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
  }, [score]);

  // 팀전: 상대방 나갔는지 감지
  useEffect(() => {
    if (!isTeamMode || !roomId) return;
    const playersRef = ref(db, `rooms/${roomId}/players`);
    onValue(playersRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      if (Object.values(data).length < 2) setOpponentLeft(true);
    });
    return () => off(playersRef);
  }, [roomId, myId]);

  // 팀전: 나가기
  const handleTeamLeave = async () => {
    if (!window.confirm(t("gc2.confirmLeave"))) return;
    try { await remove(ref(db, `rooms/${roomId}/players/${myId}`)); } catch(e) { console.error(e); }
    navigate(-1);
  };

  const loadNext = useCallback((q) => {
    if (q.length === 0) { setFinished(true); return; }
    const next = q[0];
    setCurrent(next);
    setSelected(null);
    setTimeLeft(TIME_LIMIT);
    setQueue(q.slice(1));
  }, []);

  useEffect(() => {
    const saved = resumeRef.current;
    if (saved && saved.current) {
      resumeRef.current = null;
      setCurrent(saved.current);
      setQueue(Array.isArray(saved.queue) ? saved.queue : []);
      setRound(Number(saved.round) || 1);
      setTotal(Number(saved.total) || 10);
      setScore(Number(saved.score) || 0); scoreRef.current = Number(saved.score) || 0;
      setCorrectCount(Number(saved.correctCount) || 0); correctRef.current = Number(saved.correctCount) || 0;
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      setSelected(null);
      setFinished(false);
      setTimeLeft(TIME_LIMIT);
      return;
    }
    const data = getData(curriculumId);
    const shuffled = [...data].sort(() => Math.random() - 0.5).slice(0, total);
    // 🎲 정답 셔플(2026-12-24): 본 경로가 current.options 그대로(정답 ① 70/70)였다 → 시드 고정 Fisher–Yates + 균등 배치.
    //    학습 모드 이어하기(writeStudyResume)는 섞인 문항 객체를 그대로 저장 → 새로고침해도 같은 보기 순서.
    const spread = spreadChoiceOptions(shuffled, mulberry32(hashString(`younggo-context-vocab-${curriculumId}`)));
    setCurrent(spread[0]);
    setQueue(spread.slice(1));
    setRound(1);
  }, []);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!current) return;
    if (finished) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { current, queue, round, total, score, correctCount, wrongWords });
  }, [studyKey, isStudyMode, current, queue, round, total, score, correctCount, wrongWords, finished]);

  useEffect(() => {
    if (!current || selected !== null || finished) return;
    if (isStudyMode) return; // 학습 모드 — 타이머 없음
    if (tutorial.open) return; // 🎮 튜토리얼이 열린 동안 제한시간 타이머 일시정지(닫힌 뒤 남은 시간부터)
    if (timeLeft <= 0) {
      setSelected("__timeout__");
      answersRef.current.push({
        question_index: round - 1,
        user_answer: "",
        response_time_ms: TIME_LIMIT * 1000,
        word: current?.answer || "",
      });
      setWrongWords(p => [...p, { emoji: "📖", correct: current.answer, userAnswer: t("gc2.timeout"), prompt: current.sentence, choices: current.options, item: current, explanation: current.ko }]);
      setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 1000);
      return;
    }
    const timerId = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(timerId);
  }, [timeLeft, current, selected, finished, tutorial.open]);

  const handleSelect = (opt) => {
    if (selected !== null) return;
    setSelected(opt);
    if (opt === current.answer) {
      const newScore = score + 100 + (isStudyMode ? 0 : timeLeft * 5);
      scoreRef.current = newScore;
      correctRef.current += 1;
      setScore(newScore);
      setCorrectCount(c => c + 1);
    } else {
      setWrongWords(p => [...p, { emoji: "📖", correct: current.answer, userAnswer: opt, prompt: current.sentence, choices: current.options, item: current, explanation: current.ko }]);
    }
    answersRef.current.push({
      question_index: round - 1,
      user_answer: opt,
      response_time_ms: (TIME_LIMIT - timeLeft) * 1000,
      word: current?.answer || "",
    });
    setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 1000);
  };

  useEffect(() => {
    if (!finished) return;
    const totalTime = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    if (user) {
      saveGameResult({
        userId: user.id, gameType: "context_vocab", score: scoreRef.current,
        correctCount: correctRef.current, totalCount: total,
        wrongWords, timeSpentSeconds: totalTime,
        level: user?.level ? String(user.level) : "",
        sessionId: sessionIdRef.current, answers: answersRef.current,
      });
    }
    if ((isTeamMode || isSoloMode) && roomId && myId) {
      set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
      set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalTime);
    }
  }, [finished]);

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    const retry = wrongWords.map((ww) => {
      const base = ww.item || { sentence: ww.prompt || "___", answer: ww.correct, options: [], ko: ww.explanation || "" };
      let opts = Array.isArray(ww.choices) && ww.choices.length >= 2 ? ww.choices : [ww.correct, ww.userAnswer];
      opts = Array.from(new Set(opts.filter(Boolean)));
      while (opts.length < 2) opts.push(`${ww.correct} `);
      return { ...base, options: opts.slice(0, 4) };
    }).sort(() => Math.random() - 0.5);
    const spreadRetry = spreadChoiceOptions(retry, mulberry32(hashString(`younggo-context-retry-${Date.now()}`)));
    setFinished(false);
    if (studyKey) clearStudyResume(studyKey);
    setTotal(spreadRetry.length);
    setRound(1);
    setScore(0); scoreRef.current = 0; setCorrectCount(0); correctRef.current = 0;
    setWrongWords([]); setSelected(null); setTimeLeft(TIME_LIMIT);
    setCurrent(spreadRetry[0]);
    setQueue(spreadRetry.slice(1));
  };

  if (finished) {
    return (
      <GameComplete
        score={score} correct={correctCount} total={total}
        wrongWords={wrongWords} gameType="context-vocab"
        onRestart={() => window.location.reload()}
        onRestartWrongOnly={restartWrongOnly}
      />
    );
  }

  if (!current) return null;

  const parts = String(current.sentence || "___").split("___");
  const curOptions = current.fixedOptions || current.options;
  const isCorrectSel = selected === current.answer;
  const blankText = selected && selected !== "__timeout__" ? selected : "___";
  const feedbackNode = selected ? (
    selected === "__timeout__" ? (
      <GameFeedbackBanner type="danger" title={`시간 초과! 정답은 "${current.answer}"`} desc={current.ko} />
    ) : isCorrectSel ? (
      <GameFeedbackBanner type="success" title="정답이에요! 🎉" desc={`${current.sentence.replace(/_{2,}/g, current.answer)} · ${current.ko}`} />
    ) : (
      <GameFeedbackBanner type="danger" title={`아쉬워요! 정답은 "${current.answer}"`} desc={current.ko} />
    )
  ) : null;

  return (
    <GameStageShell
      title="문맥 어휘" emoji="📖" score={score}
      subtitle="문장의 빈칸에 알맞은 단어를 고르세요"
      current={round} total={total}
      correctCount={correctCount} incorrectCount={Math.max(0, round - 1 - correctCount)}
      timer={isStudyMode ? undefined : timeLeft} isExamMode={!isStudyMode}
      feedback={feedbackNode}
      gameType="context-vocab"
      testId="contextvocab-stage"
      tutorial={tutorial}
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>{isStudyMode ? "시간 제한 없이 풀어 보세요" : `⏱ 남은 시간 ${timeLeft}초`}</span>}
    >
      {isTeamMode && opponentLeft && <GameFeedbackBanner type="danger" title={t("gc2.opponentLeft")} />}
      {!isStudyMode && (
        <div className="gtime-track" aria-hidden="true">
          <div className={`gtime-fill ${timeLeft <= 4 ? "is-low" : ""}`} style={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }} />
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={current.sentence} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
          <GameQuestionCard
            chip={t("gc2.pickBlank")}
            chips={[{ label: `Q${round} / ${total}`, plain: true }]}
          >
            <p className="gq-prompt" data-testid="contextvocab-prompt" data-tutorial="contextvocab-prompt">
              {parts[0]}
              <span
                className="gq-blank"
                style={selected ? {
                  borderColor: isCorrectSel ? "var(--g-success)" : "var(--g-danger)",
                  color: isCorrectSel ? "var(--g-success-text)" : "var(--g-danger-text)",
                } : undefined}
              >
                {blankText}
              </span>
              {parts[1]}
            </p>
            {/* 🃏 2026-12-26 TOP5 #4 — 한국어 해석(번역)은 답을 고른 뒤에만 공개. 답 전에 보이면 빈칸의 뜻이 드러나 정답이 보인다. */}
            {selected !== null ? <p className="gq-sub" data-testid="contextvocab-meaning">{current.ko}</p> : null}
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="contextvocab-choices">
            {curOptions.map((opt, idx) => {
              const isCorrect = opt === current.answer;
              const isSel = selected === opt;
              let state = "idle";
              if (selected !== null) {
                if (isCorrect) state = "correct";
                else if (selected !== "__timeout__" && isSel) state = "wrong";
                else state = "dim";
              }
              return (
                <GameOptionButton
                  key={opt}
                  label={opt}
                  index={idx}
                  state={state}
                  showTag={selected !== null && isCorrect ? "정답" : selected !== null && selected !== "__timeout__" && isSel ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={selected !== null}
                  testId={`contextvocab-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
