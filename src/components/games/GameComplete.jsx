import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { RotateCcw, ArrowRight, BookOpen, Volume2, Lightbulb } from "lucide-react";
import { motion } from "framer-motion";
import { fireWinConfetti, fireComboConfetti } from "@/lib/confetti";
import { recordDeviceBest } from "@/lib/deviceBest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { ref, onValue, off, set, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { applyVoiceToUtterance } from "@/lib/ttsVoice";
import WrongAnswerNotebook from "@/components/games/WrongAnswerNotebook";
import { recordWrongAnswers, recordQuizTotals, normalizeWrongItem } from "@/lib/wrongAnswerNotebook";
import { GameStageButton } from "@/components/games/GameStageShell";
import { trackLiveActivity } from "@/lib/liveActivityTracker";
import { recordGameComplete } from "@/lib/rewards";

export default function GameComplete({ score, correct, total, wrongWords, gameType, onRestart, onRestartWrongOnly }) {
  // 👥 관제탑 「실제 사람 실시간 활동」 — 한 판을 끝까지 마치고 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
  useEffect(() => {
    try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ }
  }, []);
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mode = searchParams.get("mode") || "study";
  const isTeamMode = mode === "team";
  const isSoloMode = mode === "solo";
  const roomId = searchParams.get("room") || "";
  const myTeam = searchParams.get("team") || "A";
  const hostId = searchParams.get("host") || "";
  const myId = searchParams.get("myId") || "";
  const isHost = hostId && myId && hostId === myId;

  // 정확도는 최대 100% (초과 계산 방지)
  const accuracy = total > 0 ? Math.max(0, Math.min(100, Math.round((correct / total) * 100))) : 0;

  // 🏆 학습 보상 — 게임을 끝까지 마치면 불꽃·별·XP 적립(이 기기 · 비회원도 · 같은 완료 신호는 rewards.js 가 한 번만 셈)
  useEffect(() => {
    try {
      const refType = gameType || `game_${Number(total) || 0}_${Number(correct) || 0}`;
      recordGameComplete({ gameType: refType, accuracy });
    } catch (e) { /* 보상 적립 실패는 결과 화면을 막지 않는다 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [activeTab, setActiveTab] = useState(wrongWords?.length > 0 ? "wrong" : "summary");
  const cardRef = useRef(null);
  const handleTabChange = (value) => {
    setActiveTab(value);
    setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const [players, setPlayers] = useState([]);
  const [rematchMsg, setRematchMsg] = useState("");

  useEffect(() => {
    if ((!isTeamMode && !isSoloMode) || !roomId) return;
    const roomRef = ref(db, `rooms/${roomId}`);
    onValue(roomRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      if (data.players) setPlayers(Object.values(data.players));
    });
    set(ref(db, `rooms/${roomId}/status`), "finished");
    return () => off(roomRef);
  }, [roomId, isTeamMode, isSoloMode]);

  // 팀전 점수 계산
  const teamAPlayers = players.filter(p => p.user_id === hostId);
  const teamBPlayers = players.filter(p => p.user_id !== hostId);
  const teamAScore = teamAPlayers.reduce((sum, p) => sum + (p.score || 0), 0);
  const teamBScore = teamBPlayers.reduce((sum, p) => sum + (p.score || 0), 0);
  const myTeamScore = myTeam === "A" ? teamAScore : teamBScore;
  const oppTeamScore = myTeam === "A" ? teamBScore : teamAScore;
  const isWin = myTeamScore > oppTeamScore;
  const isDraw = myTeamScore === oppTeamScore;

  // 개인전 순위 계산
  const soloRanked = [...players].sort((a, b) => {
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return (a.time_seconds || 999) - (b.time_seconds || 999);
  });
  const myRank = soloRanked.findIndex(p => p.user_id === myId) + 1;

  /* ── 폭죽 팡파레 ───────────────────────────────────────────────
   *  · 팀전 승리 · 개인전 1위              → 승리 팡파레
   *  · 학습(일반) 모드 정답률 90% 이상      → 승리 팡파레
   *  · 이 기기 최고 점수 갱신(신기록)        → 승리 팡파레 + 결과에 '신기록' 배지
   *  · 정답률 70~89%                       → 작은 콤보 폭죽(예전과 같은 정도의 축하)
   *  동작 줄이기(prefers-reduced-motion) 사용자에게는 lib/confetti 가 알아서 뛰지 않는다.
   */
  const [deviceRecord, setDeviceRecord] = useState(false);
  const firedRef = useRef({ win: false });
  const recordCheckedRef = useRef(false);
  useEffect(() => {
    if (isTeamMode) {
      if (isWin && !firedRef.current.win) { firedRef.current.win = true; fireWinConfetti(); }
      return;
    }
    if (isSoloMode) {
      if (myRank === 1 && !firedRef.current.win) { firedRef.current.win = true; fireWinConfetti(); }
      return;
    }
    if (recordCheckedRef.current) return;
    if (!(Number(total) > 0)) return;
    recordCheckedRef.current = true;
    let isNew = false;
    try {
      isNew = recordDeviceBest(gameType || "game", { score: Number(score) || 0, accuracy }).isNew;
    } catch (e) {
      isNew = false;
    }
    setDeviceRecord(isNew);
    if (isNew || accuracy >= 90) { fireWinConfetti(); return; }
    if (accuracy >= 70) fireComboConfetti();
  }, [accuracy, isTeamMode, isSoloMode, isWin, myRank, gameType, score, total]);

  // 게임에서 틀린 문항을 누적 오답노트에 자동 기록 (게임 타입별로 한 번만)
  const recordedRef = useRef(false);
  useEffect(() => {
    if (recordedRef.current) return;
    if (!wrongWords || wrongWords.length === 0) return;
    if (isTeamMode || isSoloMode) return;
    recordedRef.current = true;
    try { recordWrongAnswers(gameType || 'game', wrongWords); } catch (e) { /* noop */ }
  }, [wrongWords, gameType, isTeamMode, isSoloMode]);

  // 이번 판의 '푼 문제·맞힌 문제'를 누적한다 — 오답노트 상단 통계(전체 푼 문제·정답률)의 근거.
  // 오답이 없는 판도 기록해야 정답률이 실제와 맞는다.
  const totalsRef = useRef(false);
  useEffect(() => {
    if (totalsRef.current) return;
    if (isTeamMode || isSoloMode) return;
    const attempted = Number(total) || 0;
    if (attempted <= 0) return;
    totalsRef.current = true;
    try { recordQuizTotals({ total: attempted, correct: Number(correct) || 0 }); } catch (e) { /* noop */ }
  }, [total, correct, isTeamMode, isSoloMode]);

  const handleRematch = async () => {
    if (!roomId) { navigate("/team-battle"); return; }
    try {
      const snap = await get(ref(db, `rooms/${roomId}`));
      if (!snap.exists()) {
        setRematchMsg(t("gc.roomClosed"));
        setTimeout(() => navigate("/team-battle"), 2000);
        return;
      }
      if (isHost) {
        await set(ref(db, `rooms/${roomId}/status`), "waiting");
        const playersSnap = await get(ref(db, `rooms/${roomId}/players`));
        if (playersSnap.exists()) {
          for (const pid of Object.keys(playersSnap.val())) {
            await set(ref(db, `rooms/${roomId}/players/${pid}/score`), 0);
            await set(ref(db, `rooms/${roomId}/players/${pid}/time_seconds`), 0);
          }
        }
      } else {
        await set(ref(db, `rooms/${roomId}/status`), "waiting");
      }
      navigate(`/team-battle?room=${roomId}`);
    } catch(e) {
      console.error(e);
      setRematchMsg(t("gc.error"));
      setTimeout(() => navigate("/team-battle"), 2000);
    }
  };

  const handleGoLobby = () => navigate("/team-battle");

  const calculateGrade = (s) => {
    if (s >= 90) return "A+"; if (s >= 80) return "A";
    if (s >= 70) return "B"; if (s >= 60) return "C"; return "D";
  };
  const grade = calculateGrade(score);
  const gradeColors = { "A+": "bg-green-500", "A": "bg-green-400", "B": "bg-blue-500", "C": "bg-yellow-500", "D": "bg-red-500" };
  const speakWord = (word) => { const u = new SpeechSynthesisUtterance(word); u.lang = "en-US"; u.rate = 0.8; applyVoiceToUtterance(u, "en-US"); speechSynthesis.speak(u); };
  const hasWrongWords = wrongWords && wrongWords.length > 0;

  /* 오답노트 — 정답을 빈칸 문장에 "완성된 형태"로 보여 준다.
     (예전에는 정답 단어만 따로 보여서, 그 단어가 문장 어디에 들어가는지 알 수 없었다) */
  const BLANK_RE = /_{2,}|\(\s*\)|\{\{.*?\}\}|\[\s*\]/;
  const completedSentenceOf = (item) => {
    const ans = String(item?.correct ?? "").trim();
    const fromExample = typeof item?.example === "string" ? item.example.replace(/^\s*correct\s*:\s*/i, "") : "";
    const sources = [item?.sentence, item?.explanation, fromExample, item?.ko];
    for (const raw of sources) {
      if (typeof raw !== "string") continue;
      const text = raw.trim();
      if (!text) continue;
      if (BLANK_RE.test(text) && ans) return text.replace(BLANK_RE, ans);
    }
    // 빈칸 표시가 없는 문제(단어·카드 등)는 완성 문장을 만들지 않는다
    return "";
  };
  const highlightAnswer = (sentence, answer) => {
    const text = String(sentence || "");
    const ans = String(answer || "").trim();
    if (!ans) return text;
    const at = text.toLowerCase().indexOf(ans.toLowerCase());
    if (at < 0) return text;
    return (
      <>
        {text.slice(0, at)}
        <span className="rounded bg-green-100 px-1 font-black text-green-700">{text.slice(at, at + ans.length)}</span>
        {text.slice(at + ans.length)}
      </>
    );
  };
  const medalColors = ["#FFD700", "#C0C0C0", "#CD7F32"];
  const medals = ["🥇", "🥈", "🥉"];

  // =============================================
  // 개인전 결과 화면
  // =============================================
  if (isSoloMode) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
        <div style={{ maxWidth: "480px", width: "100%", textAlign: "center" }}>
          {rematchMsg && (
            <div style={{ background: "rgba(239,68,68,0.2)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px", marginBottom: "16px", color: "#F87171", fontWeight: 700 }}>
              ⚠️ {rematchMsg}
            </div>
          )}

          {/* 내 순위 타이틀 */}
          <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", duration: 0.8 }} style={{ marginBottom: "24px" }}>
            <div style={{ fontSize: "72px", lineHeight: 1 }}>{myRank === 1 ? "🥇" : myRank === 2 ? "🥈" : myRank === 3 ? "🥉" : "🏃"}</div>
            <h1 style={{ color: myRank === 1 ? "#FFD700" : myRank <= 3 ? medalColors[myRank-1] : "white", fontSize: "42px", fontWeight: 900, margin: "12px 0 4px" }}>
              {t("gc.rankN", { n: myRank })}
            </h1>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "14px" }}>
              {myRank === 1 ? t("gc.soloWin") : myRank <= 3 ? t("gc.soloTop") : t("gc.soloTry")}
            </p>
          </motion.div>

          {/* 전체 순위표 */}
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "24px", padding: "20px", marginBottom: "20px" }}>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", fontWeight: 700, marginBottom: "14px", textAlign: "center" }}>🏆 {t("gc.overallRank")}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {soloRanked.map((p, i) => (
                <motion.div key={p.user_id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.06 }}
                  style={{
                    background: p.user_id === myId
                      ? "rgba(59,130,246,0.25)"
                      : i === 0 ? "linear-gradient(135deg, rgba(255,215,0,0.15), rgba(255,215,0,0.03))"
                      : i === 1 ? "linear-gradient(135deg, rgba(192,192,192,0.12), rgba(192,192,192,0.02))"
                      : i === 2 ? "linear-gradient(135deg, rgba(205,127,50,0.12), rgba(205,127,50,0.02))"
                      : "rgba(255,255,255,0.03)",
                    border: p.user_id === myId
                      ? "1px solid rgba(59,130,246,0.5)"
                      : i < 3 ? `1px solid ${medalColors[i]}33` : "1px solid rgba(255,255,255,0.06)",
                    borderRadius: "12px", padding: "10px 14px",
                    display: "flex", alignItems: "center", gap: "12px"
                  }}>
                  {/* 순위 */}
                  <div style={{ width: "28px", textAlign: "center", flexShrink: 0 }}>
                    {i < 3
                      ? <span style={{ fontSize: "20px" }}>{medals[i]}</span>
                      : <span style={{ color: "rgba(255,255,255,0.4)", fontWeight: 900, fontSize: "15px" }}>{i + 1}</span>
                    }
                  </div>
                  {/* 닉네임 */}
                  <div style={{ flex: 1, textAlign: "left" }}>
                    <p style={{ color: p.user_id === myId ? "#93C5FD" : "white", fontWeight: p.user_id === myId ? 900 : 700, fontSize: "14px", margin: 0 }}>
                      {p.user_name} {p.user_id === myId ? `👈 ${t("gc.me")}` : ""}
                    </p>
                    {p.time_seconds > 0 && (
                      <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: "2px 0 0" }}>⏱ {t("gh.seconds", { n: p.time_seconds })}</p>
                    )}
                  </div>
                  {/* 점수 */}
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <p style={{ color: i < 3 ? medalColors[i] : "rgba(255,255,255,0.7)", fontWeight: 900, fontSize: "18px", margin: 0 }}>{p.score || 0}</p>
                    <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "10px", margin: 0 }}>{t("gh.points")}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* 내 개인 기록 */}
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: "16px", paddingTop: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "10px", padding: "10px" }}>
                  <p style={{ color: "#10B981", fontSize: "18px", fontWeight: 900, margin: 0 }}>{correct}</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", margin: "2px 0 0" }}>✅ {t("gc.correct")}</p>
                </div>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "10px", padding: "10px" }}>
                  <p style={{ color: "#EF4444", fontSize: "18px", fontWeight: 900, margin: 0 }}>{total - correct}</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", margin: "2px 0 0" }}>❌ {t("gc.wrong")}</p>
                </div>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "10px", padding: "10px" }}>
                  <p style={{ color: "#F59E0B", fontSize: "18px", fontWeight: 900, margin: 0 }}>{accuracy}%</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", margin: "2px 0 0" }}>🎯 {t("gc.accuracy")}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* 버튼 */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
            style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button onClick={handleRematch}
              style={{ width: "100%", padding: "16px", borderRadius: "16px", background: "linear-gradient(135deg, #3B82F6, #8B5CF6)", color: "white", fontWeight: 900, fontSize: "16px", border: "none", cursor: "pointer" }}>
              🔄 {t("gc.rematch")}
            </button>
            <button onClick={handleGoLobby}
              style={{ width: "100%", padding: "14px", borderRadius: "16px", background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)", fontWeight: 700, fontSize: "15px", border: "1px solid rgba(255,255,255,0.15)", cursor: "pointer" }}>
              ⚔️ {t("gc.toLobby")}
            </button>
            <button onClick={() => navigate("/")}
              style={{ width: "100%", padding: "13px", borderRadius: "16px", background: "transparent", color: "rgba(255,255,255,0.4)", fontWeight: 700, fontSize: "14px", border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer" }}>
              🏠 {t("gc.home")}
            </button>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  // =============================================
  // 팀전 결과 화면 (1vs1 포함)
  // =============================================
  if (isTeamMode) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
        <div style={{ maxWidth: "480px", width: "100%", textAlign: "center" }}>

          {rematchMsg && (
            <div style={{ background: "rgba(239,68,68,0.2)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px", marginBottom: "16px", color: "#F87171", fontWeight: 700 }}>
              ⚠️ {rematchMsg}
            </div>
          )}

          {/* 승/패 타이틀 */}
          <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", duration: 0.8 }} style={{ marginBottom: "24px" }}>
            {isDraw ? (
              <><div style={{ fontSize: "80px", lineHeight: 1 }}>🤝</div>
              <h1 style={{ color: "#F59E0B", fontSize: "48px", fontWeight: 900, margin: "12px 0 4px" }}>{t("gc.draw")}</h1></>
            ) : isWin ? (
              <><div style={{ fontSize: "80px", lineHeight: 1 }}>🏆</div>
              <h1 style={{ color: "#FBBF24", fontSize: "48px", fontWeight: 900, margin: "12px 0 4px" }}>{t("gc.win")}</h1>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "14px" }}>{t("gc.myTeamWon")}</p></>
            ) : (
              <><div style={{ fontSize: "80px", lineHeight: 1 }}>💀</div>
              <h1 style={{ color: "#EF4444", fontSize: "48px", fontWeight: 900, margin: "12px 0 4px" }}>{t("gc.lose")}</h1>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "14px" }}>{t("gc.nextWin")}</p></>
            )}
          </motion.div>

          {/* 점수 카드 */}
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
            style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "24px", padding: "24px", marginBottom: "20px" }}>

            {/* A팀 vs B팀 점수 */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "12px", alignItems: "center", marginBottom: "20px" }}>
              <div style={{ background: myTeam === "A" ? "rgba(59,130,246,0.3)" : "rgba(59,130,246,0.1)", border: `2px solid ${myTeam === "A" ? "#3B82F6" : "rgba(59,130,246,0.3)"}`, borderRadius: "16px", padding: "16px" }}>
                <p style={{ color: "#60A5FA", fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>🔵 A팀 {myTeam === "A" ? "👑 내팀" : ""}</p>
                <p style={{ color: "white", fontSize: "28px", fontWeight: 900 }}>{teamAScore.toLocaleString()}</p>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px" }}>점</p>
                {teamAPlayers.map((p, i) => (
                  <p key={i} style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginTop: "4px" }}>
                    {p.user_name}: {p.score || 0}점
                  </p>
                ))}
              </div>
              <div style={{ color: "rgba(255,255,255,0.4)", fontSize: "20px", fontWeight: 900 }}>VS</div>
              <div style={{ background: myTeam === "B" ? "rgba(239,68,68,0.3)" : "rgba(239,68,68,0.1)", border: `2px solid ${myTeam === "B" ? "#EF4444" : "rgba(239,68,68,0.3)"}`, borderRadius: "16px", padding: "16px" }}>
                <p style={{ color: "#F87171", fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>🔴 B팀 {myTeam === "B" ? "👑 내팀" : ""}</p>
                <p style={{ color: "white", fontSize: "28px", fontWeight: 900 }}>{teamBScore.toLocaleString()}</p>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px" }}>점</p>
                {teamBPlayers.map((p, i) => (
                  <p key={i} style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginTop: "4px" }}>
                    {p.user_name}: {p.score || 0}점
                  </p>
                ))}
              </div>
            </div>

            {/* 내 개인 기록 */}
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "16px" }}>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", marginBottom: "12px" }}>{t("gc.myRecord")}</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "12px", padding: "10px" }}>
                  <p style={{ color: "#10B981", fontSize: "20px", fontWeight: 900 }}>{correct}</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px" }}>✅ 정답</p>
                </div>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "12px", padding: "10px" }}>
                  <p style={{ color: "#EF4444", fontSize: "20px", fontWeight: 900 }}>{total - correct}</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px" }}>❌ 오답</p>
                </div>
                <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: "12px", padding: "10px" }}>
                  <p style={{ color: "#F59E0B", fontSize: "20px", fontWeight: 900 }}>{accuracy}%</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px" }}>🎯 정확도</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* 버튼들 */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
            style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button onClick={handleRematch}
              style={{ width: "100%", padding: "16px", borderRadius: "16px", background: "linear-gradient(135deg, #3B82F6, #8B5CF6)", color: "white", fontWeight: 900, fontSize: "16px", border: "none", cursor: "pointer" }}>
              🔄 {t("gc.rematchWait")}
            </button>
            <button onClick={handleGoLobby}
              style={{ width: "100%", padding: "14px", borderRadius: "16px", background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)", fontWeight: 700, fontSize: "15px", border: "1px solid rgba(255,255,255,0.15)", cursor: "pointer" }}>
              ⚔️ {t("gc.toLobby")}
            </button>
            <button onClick={() => navigate("/")}
              style={{ width: "100%", padding: "13px", borderRadius: "16px", background: "transparent", color: "rgba(255,255,255,0.4)", fontWeight: 700, fontSize: "14px", border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer" }}>
              🏠 {t("gc.home")}
            </button>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  // =============================================
  // 일반 / 학교교재 게임 결과 화면 — 테마형 게임 종료 + 오답노트 요약
  // =============================================
  const normalizedWrong = (wrongWords || []).map((w) => normalizeWrongItem(w, gameType)).filter(Boolean);
  const wrongCount = normalizedWrong.length;
  return (
    <div className="gcomp-wrap" data-testid="game-complete">
      <div className="gcomp-frame">
        {/* 상단 히어로(테마 헤더) */}
        <div className="gcomp-hero">
          <div className="gcomp-hero-row">
            <div>
              <h2>🏆 {t("gc.complete")}</h2>
              <p>{gameType === "mock-exam" ? "모의고사 결과와 오답노트를 확인하세요" : "결과를 확인하고 틀린 문제만 다시 풀어 보세요"}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {deviceRecord ? (
                <span
                  className="inline-block px-3 py-1 rounded-full bg-amber-400 text-white font-black text-sm"
                  data-testid="game-device-record"
                >
                  {t("gc.deviceRecord")}
                </span>
              ) : null}
              <span className={`inline-block px-5 py-2 rounded-full ${gradeColors[grade] || "bg-blue-500"} text-white font-black text-xl`}>
                {t("gc.grade", { g: grade })}
              </span>
              <div className="gcomp-score" data-testid="game-complete-score">
                {score}<small>{t("gh.points")}</small>
              </div>
            </div>
          </div>

          <div className="gcomp-tiles">
            <div className="gcomp-tile"><div className="v ok" data-testid="complete-correct">{correct}</div><div className="k">✅ {t("gc.correct")}</div></div>
            <div className="gcomp-tile"><div className="v bad" data-testid="complete-wrong">{Math.max(0, total - correct)}</div><div className="k">❌ {t("gc.wrong")}</div></div>
            <div className="gcomp-tile"><div className="v acc" data-testid="complete-accuracy">{accuracy}%</div><div className="k">🎯 {t("gc.accuracy")}</div></div>
            <div className="gcomp-tile"><div className="v">{total}</div><div className="k">📚 전체 문항</div></div>
          </div>
        </div>

        {/* 오답노트 요약 */}
        <div className="gcomp-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
            <h3>📝 {t("gc.tabWrong")} 요약</h3>
            <span style={{ fontSize: 13, fontWeight: 800, color: "var(--g-sub)" }} data-testid="wrong-summary-count">
              {wrongCount > 0 ? `${wrongCount}문제 틀렸어요 · 틀린 문제만 다시 풀 수 있어요` : "틀린 문제 0개"}
            </span>
          </div>
          <p className="hint">내가 고른 답은 빨간 취소선, 정답은 초록색으로 표시돼요. 틀린 문항은 누적 오답노트에 자동 저장됩니다.</p>

          <WrongAnswerNotebook items={wrongWords} emptyText={t("gc.perfect")} showGameType={false} />

          <div className="gcomp-tools">
            {wrongCount > 0 && onRestartWrongOnly && (
              <GameStageButton
                variant="primary"
                size="lg"
                onClick={onRestartWrongOnly}
                data-testid="restart-wrong-only"
              >
                <BookOpen className="w-5 h-5" /> {t("gc.restartWrong", { n: wrongCount })}
              </GameStageButton>
            )}
            <GameStageButton onClick={onRestart} data-testid="restart-all">
              <RotateCcw className="w-4 h-4" /> {t("gc.restart")}
            </GameStageButton>
            <a href="#/wrong-notebook" className="gbtn" style={{ textDecoration: "none" }} data-testid="go-wrong-notebook">
              <BookOpen className="w-4 h-4" /> 누적 오답노트 복습
            </a>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
            <Link to="/games" className="gbtn" style={{ flex: "1 1 180px", textDecoration: "none" }}>
              <ArrowRight className="w-4 h-4" /> {t("gc.otherGame")}
            </Link>
            <Link to="/" className="gbtn" style={{ flex: "1 1 140px", textDecoration: "none" }}>
              🏠 {t("gc.home")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
