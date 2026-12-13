import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { RotateCcw, ArrowRight, BookOpen, Volume2, Lightbulb } from "lucide-react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { ref, onValue, off, set, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";

export default function GameComplete({ score, correct, total, wrongWords, gameType, onRestart, onRestartWrongOnly }) {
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

  useEffect(() => {
    if (isTeamMode) {
      if (isWin) confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 } });
      return;
    }
    if (isSoloMode) {
      if (myRank === 1) confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 } });
      return;
    }
    if (accuracy >= 70) confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
  }, [accuracy, isTeamMode, isSoloMode, isWin, myRank]);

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
  const speakWord = (word) => { const u = new SpeechSynthesisUtterance(word); u.lang = "en-US"; u.rate = 0.8; speechSynthesis.speak(u); };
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
  // 일반 / 학교교재 게임 결과 화면
  // =============================================
  return (
    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto px-4 py-10">
      <div ref={cardRef} className="bg-white rounded-3xl p-8 shadow-lg border border-border">
        <motion.img
          src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Mainsu2.png"
          alt={t("hero.charAlt")} className="block mx-auto w-40 h-auto md:w-52 drop-shadow-lg mb-2"
          animate={{ y: [0, -12, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }} />
        <h2 className="text-2xl font-black text-primary mb-2">🏆 {t("gc.complete")}</h2>
        <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-6">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="summary" className="text-base font-bold">📊 {t("gc.tabSummary")}</TabsTrigger>
            <TabsTrigger value="wrong" className="text-base font-bold">📝 {t("gc.tabWrong")}</TabsTrigger>
          </TabsList>
          <TabsContent value="summary" className="mt-0">
            <div className="text-6xl font-black text-secondary my-6">{score}<span className="text-lg text-muted-foreground">{t("gh.points")}</span></div>
            <div className={`inline-block px-6 py-2 rounded-full ${gradeColors[grade]} text-white font-black text-xl mb-6`}>{t("gc.grade", { g: grade })}</div>
            <div className="grid grid-cols-3 gap-3 mb-8">
              <Card><CardContent className="p-4 text-center"><div className="text-2xl font-black text-green-600">{correct}</div><div className="text-xs text-muted-foreground">✅ {t("gc.correct")}</div></CardContent></Card>
              <Card><CardContent className="p-4 text-center"><div className="text-2xl font-black text-red-600">{total - correct}</div><div className="text-xs text-muted-foreground">❌ {t("gc.wrong")}</div></CardContent></Card>
              <Card><CardContent className="p-4 text-center"><div className="text-2xl font-black text-primary">{accuracy}%</div><div className="text-xs text-muted-foreground">🎯 {t("gc.accuracy")}</div></CardContent></Card>
            </div>
            <div className="flex flex-col gap-3">
              <Button onClick={onRestart} className="w-full rounded-xl bg-primary hover:bg-primary/90 text-white"><RotateCcw className="w-4 h-4 mr-2" />{t("gc.restart")}</Button>
              {hasWrongWords && onRestartWrongOnly && (
                <Button onClick={onRestartWrongOnly} variant="outline" className="w-full rounded-xl border-red-300 text-red-600 hover:bg-red-50"><BookOpen className="w-4 h-4 mr-2" />{t("gc.restartWrong", { n: wrongWords.length })}</Button>
              )}
              <Button asChild variant="outline" className="w-full rounded-xl"><Link to="/games"><ArrowRight className="w-4 h-4 mr-2" />{t("gc.otherGame")}</Link></Button>
              <Button asChild variant="ghost" className="w-full rounded-xl"><Link to="/">{t("gc.home")}</Link></Button>
            </div>
          </TabsContent>
          <TabsContent value="wrong" className="mt-0">
            {hasWrongWords ? (
              <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                {wrongWords.map((item, idx) => (
                  <Card key={idx} className="border-red-200 bg-red-50">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="text-3xl">{item.emoji}</div>
                        <Button size="icon" variant="outline" className="rounded-full w-10 h-10" onClick={() => speakWord(item.correct)}><Volume2 className="w-5 h-5 text-primary" /></Button>
                      </div>
                      <div className="space-y-2">
                        <div><div className="text-sm text-muted-foreground">❌ {t("gc.myAnswer")}</div><div className="text-lg font-bold text-red-600 line-through">{item.userAnswer}</div></div>
                        <div><div className="text-sm text-muted-foreground">✅ {t("gc.answer")}</div><div className="text-lg font-bold text-green-600">{item.correct}</div></div>
                        {completedSentenceOf(item) && (
                          <div className="mt-1 rounded-xl border border-green-200 bg-white p-3" data-testid="wrong-completed-sentence">
                            <div className="mb-1 text-xs font-bold text-green-700">📝 {t("gc.completedSentence")}</div>
                            <div className="text-[15px] font-semibold leading-relaxed text-primary">
                              {highlightAnswer(completedSentenceOf(item), item.correct)}
                            </div>
                          </div>
                        )}
                        {item.explanation && (<div className="flex items-start gap-2 mt-3 p-3 bg-white rounded-xl"><Lightbulb className="w-5 h-5 text-yellow-500 mt-0.5" /><div className="text-sm text-muted-foreground">{item.explanation}</div></div>)}
                        {item.example && (<div className="mt-2 p-3 bg-white rounded-xl border border-border"><div className="text-xs text-muted-foreground mb-1">📖 {t("gc.example")}</div><div className="text-sm text-primary italic">{item.example}</div></div>)}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12"><div className="text-6xl mb-4">🎉</div><p className="text-lg font-bold text-primary">{t("gc.perfect")}</p><p className="text-muted-foreground">{t("gc.perfectSub")}</p></div>
            )}
            {hasWrongWords && onRestartWrongOnly && (
              <div className="mt-4"><Button onClick={onRestartWrongOnly} className="w-full rounded-xl bg-red-500 hover:bg-red-600 text-white"><BookOpen className="w-4 h-4 mr-2" />{t("gc.retryWrongN", { n: wrongWords.length })}</Button></div>
            )}
            <div className="flex flex-col gap-3 mt-4">
              <Button onClick={onRestart} className="w-full rounded-xl bg-primary hover:bg-primary/90 text-white"><RotateCcw className="w-4 h-4 mr-2" />{t("gc.restart")}</Button>
              <Button asChild variant="outline" className="w-full rounded-xl"><Link to="/games"><ArrowRight className="w-4 h-4 mr-2" />{t("gc.otherGame")}</Link></Button>
              <Button asChild variant="ghost" className="w-full rounded-xl"><Link to="/">{t("gc.home")}</Link></Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </motion.div>
  );
}