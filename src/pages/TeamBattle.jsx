import React, { useState, useEffect, useRef } from "react";
import { getRouteQuery } from '@/lib/routeQuery';
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ref, set, remove, onValue, off, push, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { base44 } from "@/api/base44Client";
import { trackLiveActivity } from "@/lib/liveActivityTracker";

const GAME_TYPES = [
  { id: "typing", name: "타이핑 배틀", emoji: "⌨️", color: "#3B82F6" },
  { id: "spelling", name: "스펠링 배틀", emoji: "🔡", color: "#8B5CF6" },
  { id: "fill-blank", name: "빈칸 채우기", emoji: "📝", color: "#10B981" },
  { id: "vocab-match", name: "어휘 속전속결", emoji: "🧩", color: "#F59E0B" },
  { id: "context-vocab", name: "문맥 어휘", emoji: "📖", color: "#EF4444" },
];

const TEAM_SIZES = [
  { value: 0, label: "개인전", total: 10, isSolo: true },
  { value: 1, label: "1vs1", total: 2 },
  { value: 2, label: "2vs2", total: 4 },
  { value: 3, label: "3vs3", total: 6 },
  { value: 5, label: "5vs5", total: 10 },
];

const CURRICULUM_OPTIONS = [
  { id: "elem34", label: "초등 3~4", emoji: "🌱", color: "#10B981" },
  { id: "elem56", label: "초등 5~6", emoji: "📗", color: "#059669" },
  { id: "mid1", label: "중 1", emoji: "📘", color: "#3B82F6" },
  { id: "mid2", label: "중 2", emoji: "📙", color: "#F59E0B" },
  { id: "mid3", label: "중 3", emoji: "📕", color: "#EF4444" },
  { id: "high", label: "고등/수능", emoji: "🎓", color: "#8B5CF6" },
  { id: "toeic", label: "토익", emoji: "💼", color: "#6B7280" },
];

const LEVEL_LABELS = {
  elem34: "입문", elem56: "초급", mid1: "중하", mid2: "중급", mid3: "중상", high: "고급", toeic: "전문"
};

const STATUS_LABELS = {
  waiting: { label: "대기중", color: "#10B981", bg: "rgba(16,185,129,0.2)" },
  playing: { label: "게임중", color: "#F59E0B", bg: "rgba(245,158,11,0.2)" },
  finished: { label: "종료", color: "#6B7280", bg: "rgba(107,114,128,0.2)" },
};

// ✅ 공통 드롭다운 컴포넌트 (베이스44 Select 대신 직접 구현)
function Dropdown({ label, value, options, onChange, getLabel, getKey }) {
  const [open, setOpen] = useState(false);
  const ref_ = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref_.current && !ref_.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const selected = options.find(o => getKey(o) === value);
  return (
    <div ref={ref_} style={{ position: "relative" }}>
      <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: 700, display: "block", marginBottom: "8px" }}>{label}</label>
      <button onClick={() => setOpen(v => !v)}
        style={{ width: "100%", background: "rgba(255,255,255,0.08)", border: "2px solid rgba(255,255,255,0.15)", borderRadius: "14px", padding: "13px 16px", color: "white", fontSize: "14px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", outline: "none", boxSizing: "border-box" }}>
        <span>{selected ? getLabel(selected) : "선택하세요"}</span>
        <span style={{ fontSize: "12px", opacity: 0.5 }}>{open ? "▲" : "▼"}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, background: "#1a1a3e", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "14px", overflow: "hidden", zIndex: 100, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
            {options.map(o => (
              <button key={getKey(o)} onClick={() => { onChange(getKey(o)); setOpen(false); }}
                style={{ width: "100%", padding: "12px 16px", textAlign: "left", background: getKey(o) === value ? "rgba(59,130,246,0.2)" : "transparent", color: getKey(o) === value ? "#60A5FA" : "rgba(255,255,255,0.8)", fontWeight: getKey(o) === value ? 700 : 500, fontSize: "14px", border: "none", cursor: "pointer", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                {getLabel(o)}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ✅ 개인전 순위 결과 화면 컴포넌트
function SoloRankingResult({ players, onRematch, onLeave, isHost }) {
  const ranked = [...players].sort((a, b) => {
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return (a.time_seconds || 999) - (b.time_seconds || 999);
  });
  const medalColors = ["#FFD700", "#C0C0C0", "#CD7F32"];
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ maxWidth: "480px", width: "100%", padding: "32px 16px" }}>
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <div style={{ fontSize: "52px", marginBottom: "8px" }}>🏆</div>
          <h1 style={{ color: "white", fontSize: "26px", fontWeight: 900, margin: 0 }}>개인전 결과</h1>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "14px", marginTop: "6px" }}>점수 + 속도로 순위 결정!</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "24px" }}>
          {ranked.map((p, i) => (
            <motion.div key={p.user_id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
              style={{ background: i === 0 ? "linear-gradient(135deg, rgba(255,215,0,0.2), rgba(255,215,0,0.05))" : i === 1 ? "linear-gradient(135deg, rgba(192,192,192,0.15), rgba(192,192,192,0.03))" : i === 2 ? "linear-gradient(135deg, rgba(205,127,50,0.15), rgba(205,127,50,0.03))" : "rgba(255,255,255,0.04)", border: i < 3 ? `1px solid ${medalColors[i]}44` : "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", padding: "14px 18px", display: "flex", alignItems: "center", gap: "14px" }}>
              <div style={{ width: "36px", textAlign: "center", flexShrink: 0 }}>
                {i < 3 ? <span style={{ fontSize: "24px" }}>{medals[i]}</span> : <span style={{ color: "rgba(255,255,255,0.4)", fontWeight: 900, fontSize: "18px" }}>{i + 1}</span>}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ color: "white", fontWeight: 900, fontSize: "15px", margin: 0 }}>{p.user_name}</p>
                {p.time_seconds > 0 && <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: "2px 0 0" }}>⏱ {p.time_seconds}초</p>}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <p style={{ color: i < 3 ? medalColors[i] : "rgba(255,255,255,0.7)", fontWeight: 900, fontSize: "20px", margin: 0 }}>{p.score || 0}</p>
                <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "11px", margin: 0 }}>점</p>
              </div>
            </motion.div>
          ))}
        </div>
        {isHost && (
          <motion.button whileTap={{ scale: 0.97 }} onClick={onRematch}
            style={{ width: "100%", padding: "16px", borderRadius: "16px", background: "linear-gradient(135deg, #F59E0B, #D97706)", color: "white", fontWeight: 900, fontSize: "17px", border: "none", cursor: "pointer", marginBottom: "10px" }}>
            🔄 한판 더!
          </motion.button>
        )}
        <button onClick={onLeave}
          style={{ width: "100%", padding: "13px", borderRadius: "16px", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)", fontWeight: 700, border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer" }}>
          나가기
        </button>
      </div>
    </div>
  );
}

export default function TeamBattle() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("lobby");
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [countdown, setCountdown] = useState(null);
  const [myId, setMyId] = useState(null);
  const myIdRef = useRef(null);
  const [systemMsg, setSystemMsg] = useState("");
  const [showSoloResult, setShowSoloResult] = useState(false);
  // 👥 관제탑 「실제 사람 실시간 활동」 — 개인전 순위 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
  useEffect(() => {
    if (showSoloResult) { try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ } }
  }, [showSoloResult]);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [showChat, setShowChat] = useState(true);
  const chatContainerRef = useRef(null);

  const [roomName, setRoomName] = useState("");
  const [gameType, setGameType] = useState("typing");
  const [curriculum, setCurriculum] = useState("mid1");
  const [teamSize, setTeamSize] = useState(3);
  const [startMode, setStartMode] = useState("auto");
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState("");

  const isSoloMode = teamSize === 0;

  useEffect(() => {
    const params = getRouteQuery();
    const roomIdFromUrl = params.get('room');
    if (roomIdFromUrl && mode === 'lobby') {
      const roomRef = ref(db, `rooms/${roomIdFromUrl}`);
      get(roomRef).then((snap) => {
        if (snap.exists()) {
          const roomData = snap.val();
          setRoom(roomData);
          setMode('waiting');
        }
      });
    }
  }, [mode]);

  useEffect(() => {
    base44.auth.me().then(u => {
      setUser(u);
      const id = u?.id || "guest_" + Date.now();
      setMyId(id);
      myIdRef.current = id;
    }).catch(() => {
      const id = "guest_" + Date.now();
      setMyId(id);
      myIdRef.current = id;
    });
  }, []);

  const getMyTeam = (hostId, currentMyId) => (currentMyId === hostId) ? "A" : "B";

  useEffect(() => {
    if (mode !== "lobby") return;
    const roomsRef = ref(db, "rooms");
    onValue(roomsRef, async (snap) => {
      const data = snap.val();
      if (!data) { setRooms([]); return; }
      const list = Object.values(data).filter(r => {
        if (r.status === "deleted") return false;
        if (r.status === "finished") return false;
        const playerCount = r.players ? Object.values(r.players).length : 0;
        if (playerCount === 0) { remove(ref(db, `rooms/${r.room_id}`)); remove(ref(db, `chats/${r.room_id}`)); return false; }
        const twoHours = 2 * 60 * 60 * 1000;
        if (Date.now() - r.created_at > twoHours) { remove(ref(db, `rooms/${r.room_id}`)); remove(ref(db, `chats/${r.room_id}`)); return false; }
        return true;
      });
      setRooms(list.sort((a, b) => b.created_at - a.created_at));
    });
    return () => off(ref(db, "rooms"));
  }, [mode]);

  useEffect(() => {
    if (!room?.room_id) return;
    const rRef = ref(db, `rooms/${room.room_id}`);
    const chatRef = ref(db, `chats/${room.room_id}`);

    onValue(rRef, (snap) => {
      const data = snap.val();
      if (!data) {
        setSystemMsg("방장이 방을 삭제했습니다.");
        setTimeout(() => { setRoom(null); setPlayers([]); setMessages([]); setSystemMsg(""); setMode("lobby"); }, 2000);
        return;
      }
      const prevPlayers = players;
      const newPlayers = data.players ? Object.values(data.players) : [];
      if (prevPlayers.length > newPlayers.length) {
        const leftPlayer = prevPlayers.find(p => !newPlayers.find(np => np.user_id === p.user_id));
        if (leftPlayer && leftPlayer.user_id !== myId) {
          setSystemMsg(`${leftPlayer.user_name}님이 나가셨습니다.`);
          setTimeout(() => setSystemMsg(""), 3000);
        }
      }
      setRoom(prev => ({ ...prev, ...data }));
      setPlayers(newPlayers);
      if (data.status === "finished" && data.is_solo) { setShowSoloResult(true); return; }
      if (data.status === "countdown") {
        let count = 3;
        setCountdown(count);
        const currentMyId = myIdRef.current;
        if (data.is_solo) {
          const iv = setInterval(() => {
            count--;
            if (count <= 0) { clearInterval(iv); setCountdown(null); set(ref(db, `rooms/${data.room_id}/status`), "playing"); navigate(`/game/${data.game_type}?mode=solo&room=${data.room_id}&curriculum=${data.curriculum}&myId=${currentMyId}`); }
            else setCountdown(count);
          }, 1000);
        } else {
          const myTeamFinal = getMyTeam(data.host_id, currentMyId);
          const iv = setInterval(() => {
            count--;
            if (count <= 0) { clearInterval(iv); setCountdown(null); set(ref(db, `rooms/${data.room_id}/status`), "playing"); navigate(`/game/${data.game_type}?mode=team&room=${data.room_id}&team=${myTeamFinal}&curriculum=${data.curriculum}&host=${data.host_id}&myId=${currentMyId}`); }
            else setCountdown(count);
          }, 1000);
        }
      }
    });

    onValue(chatRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      const msgs = Object.values(data).sort((a, b) => a.timestamp - b.timestamp);
      setMessages(msgs);
      setTimeout(() => { if (chatContainerRef.current) chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight; }, 100);
    });

    return () => { off(rRef); off(chatRef); };
  }, [room?.room_id, myId]);

  const handleCreateRoom = async () => {
    if (!roomName.trim() || !myId) return;
    const roomId = Date.now().toString();
    const maxPlayers = isSoloMode ? 10 : teamSize * 2;
    const roomData = {
      room_id: roomId, room_name: roomName, host_id: myId, host_name: user?.full_name || "방장",
      game_type: gameType, curriculum, max_players: maxPlayers, team_size: teamSize,
      is_solo: isSoloMode, status: "waiting", start_mode: startMode,
      is_private: isPrivate, password: isPrivate ? password : "", created_at: Date.now(),
      players: { [myId]: { user_id: myId, user_name: user?.full_name || "방장", score: 0, time_seconds: 0 } }
    };
    await set(ref(db, `rooms/${roomId}`), roomData);
    setRoom(roomData);
    setMode("waiting");
  };

  const handleJoinRoom = (r) => {
    if (r.is_private) { setSelectedRoom(r); setShowPasswordModal(true); setPasswordInput(""); setPasswordError(""); }
    else enterRoom(r);
  };

  const handleSpectate = (r) => { setRoom(r); setMode("spectate"); };

  const handlePasswordSubmit = () => {
    if (passwordInput !== selectedRoom.password) { setPasswordError("비밀번호가 틀렸어요! 🔒"); return; }
    setShowPasswordModal(false); enterRoom(selectedRoom);
  };

  const enterRoom = async (r) => {
    const snap = await get(ref(db, `rooms/${r.room_id}/players`));
    const latestPlayers = snap.exists() ? Object.values(snap.val()) : [];
    if (latestPlayers.length >= r.max_players) { alert("방이 꽉 찼어요!"); return; }
    await set(ref(db, `rooms/${r.room_id}/players/${myId}`), { user_id: myId, user_name: user?.full_name || "게스트", score: 0, time_seconds: 0 });
    setRoom(r); setMode("waiting");
  };

  const handleStartGame = async () => { if (!room?.room_id) return; await set(ref(db, `rooms/${room.room_id}/status`), "countdown"); };

  const handleHostLeave = async () => {
    if (!window.confirm("방을 나가면 방이 삭제되고 모든 참가자가 퇴장됩니다. 나가시겠어요?")) return;
    try { await remove(ref(db, `rooms/${room.room_id}`)); await remove(ref(db, `chats/${room.room_id}`)); } catch(e) { console.error(e); }
    setRoom(null); setPlayers([]); setMessages([]); setMode("lobby");
  };

  const handleGuestLeave = async () => {
    try { await remove(ref(db, `rooms/${room.room_id}/players/${myId}`)); } catch(e) { console.error(e); }
    setRoom(null); setPlayers([]); setMessages([]); navigate("/team-battle");
  };

  const handleRematch = async () => {
    if (!room?.room_id) return;
    setShowSoloResult(false);
    await set(ref(db, `rooms/${room.room_id}/status`), "waiting");
    for (const p of players) {
      await set(ref(db, `rooms/${room.room_id}/players/${p.user_id}/score`), 0);
      await set(ref(db, `rooms/${room.room_id}/players/${p.user_id}/time_seconds`), 0);
    }
  };

  const sendChat = async () => {
    if (!chatInput.trim() || !room?.room_id) return;
    const myTeamForChat = room.is_solo ? "solo" : getMyTeam(room.host_id, myId);
    await push(ref(db, `chats/${room.room_id}`), { user_id: myId, user_name: user?.full_name || "게스트", team: myTeamForChat, message: chatInput.trim(), timestamp: Date.now() });
    setChatInput("");
  };

  const isHost = room?.host_id === myId;
  const currentIsSolo = room?.is_solo || false;
  const totalSlots = currentIsSolo ? 10 : (room?.team_size || 0) * 2;
  const isFull = players.length >= totalSlots;
  const teamA = players.filter(p => p.user_id === room?.host_id);
  const teamB = players.filter(p => p.user_id !== room?.host_id);
  const myTeam = getMyTeam(room?.host_id, myId);

  useEffect(() => {
    if (room?.start_mode === "auto" && isFull && room?.status === "waiting" && isHost) handleStartGame();
  }, [isFull, room?.status]);

  useEffect(() => {
    const handleBeforeUnload = async () => {
      if (isHost && room?.room_id) { await remove(ref(db, `rooms/${room.room_id}`)); await remove(ref(db, `chats/${room.room_id}`)); }
      else if (room?.room_id && myId) await remove(ref(db, `rooms/${room.room_id}/players/${myId}`));
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isHost, room?.room_id, myId]);

  if (countdown !== null) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <motion.p key={countdown} initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            style={{ fontSize: "150px", fontWeight: 900, color: countdown === 1 ? "#EF4444" : countdown === 2 ? "#F59E0B" : "#10B981", lineHeight: 1 }}>
            {countdown}
          </motion.p>
          <p style={{ color: "white", fontSize: "24px", fontWeight: 700, marginTop: "16px" }}>{currentIsSolo ? "🏃 개인전 시작!" : "⚔️ 전투 시작!"}</p>
        </div>
      </div>
    );
  }

  if (showSoloResult && room) {
    return (
      <SoloRankingResult players={players} isHost={isHost} onRematch={handleRematch}
        onLeave={() => { setShowSoloResult(false); if (isHost) handleHostLeave(); else handleGuestLeave(); }} />
    );
  }

  if (mode === "spectate" && room) {
    const specPlayers = room.players ? Object.values(room.players) : [];
    const specTeamA = specPlayers.filter(p => p.user_id === room.host_id);
    const specTeamB = specPlayers.filter(p => p.user_id !== room.host_id);
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)" }}>
        <div style={{ maxWidth: "520px", margin: "0 auto", padding: "32px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
            <span style={{ background: "rgba(245,158,11,0.2)", color: "#F59E0B", border: "1px solid rgba(245,158,11,0.4)", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>👀 관전중</span>
            <h1 style={{ color: "white", fontSize: "20px", fontWeight: 900, margin: 0 }}>{room.room_name}</h1>
          </div>
          {room.is_solo ? (
            <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "20px", padding: "16px", marginBottom: "16px" }}>
              <p style={{ color: "rgba(255,255,255,0.6)", fontWeight: 900, marginBottom: "12px", textAlign: "center" }}>🏃 개인전 참가자 ({specPlayers.length}/10)</p>
              {specPlayers.map((p, i) => (
                <div key={i} style={{ background: "rgba(255,255,255,0.08)", borderRadius: "12px", padding: "10px", marginBottom: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "white", fontWeight: 700, fontSize: "13px" }}>👤 {p.user_name}</span>
                  <span style={{ color: "#F59E0B", fontWeight: 900 }}>{p.score || 0}점</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
              <div style={{ background: "rgba(59,130,246,0.15)", border: "2px solid rgba(59,130,246,0.4)", borderRadius: "20px", padding: "16px" }}>
                <p style={{ color: "#60A5FA", fontWeight: 900, marginBottom: "12px", textAlign: "center" }}>🔵 A 팀</p>
                {specTeamA.map((p, i) => (<div key={i} style={{ background: "rgba(59,130,246,0.4)", borderRadius: "12px", padding: "10px", marginBottom: "8px", textAlign: "center", color: "white", fontWeight: 700, fontSize: "13px" }}>👤 {p.user_name}<br /><span style={{ color: "#93C5FD", fontSize: "12px" }}>{p.score || 0}점</span></div>))}
              </div>
              <div style={{ background: "rgba(239,68,68,0.15)", border: "2px solid rgba(239,68,68,0.4)", borderRadius: "20px", padding: "16px" }}>
                <p style={{ color: "#F87171", fontWeight: 900, marginBottom: "12px", textAlign: "center" }}>🔴 B 팀</p>
                {specTeamB.map((p, i) => (<div key={i} style={{ background: "rgba(239,68,68,0.4)", borderRadius: "12px", padding: "10px", marginBottom: "8px", textAlign: "center", color: "white", fontWeight: 700, fontSize: "13px" }}>👤 {p.user_name}<br /><span style={{ color: "#FCA5A5", fontSize: "12px" }}>{p.score || 0}점</span></div>))}
              </div>
            </div>
          )}
          <button onClick={() => { setRoom(null); setMode("lobby"); }}
            style={{ width: "100%", padding: "14px", borderRadius: "16px", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", fontWeight: 700, border: "1px solid rgba(255,255,255,0.1)", cursor: "pointer" }}>나가기</button>
        </div>
      </div>
    );
  }

  if (mode === "waiting" && room) {
    const game = GAME_TYPES.find(g => g.id === room.game_type);
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 100%)" }}>
        <div style={{ maxWidth: "520px", margin: "0 auto", padding: "24px 16px" }}>
          <AnimatePresence>
            {systemMsg && (
              <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                style={{ background: "rgba(239,68,68,0.2)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "10px 16px", marginBottom: "12px", textAlign: "center", color: "#F87171", fontSize: "13px", fontWeight: 700 }}>
                ⚠️ {systemMsg}
              </motion.div>
            )}
          </AnimatePresence>
          <div style={{ textAlign: "center", marginBottom: "20px" }}>
            <div style={{ display: "inline-block", background: "rgba(255,255,255,0.1)", borderRadius: "16px", padding: "6px 16px", marginBottom: "10px" }}>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px" }}>대기 중 · {players.length}/{totalSlots}명</span>
            </div>
            <h1 style={{ color: "white", fontSize: "22px", fontWeight: 900, margin: "0 0 8px" }}>{currentIsSolo ? "🏃" : "⚔️"} {room.room_name}</h1>
            <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
              <span style={{ background: (game?.color || "#666") + "33", color: game?.color, border: `1px solid ${game?.color}66`, borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>{game?.emoji} {game?.name}</span>
              <span style={{ background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 600 }}>{currentIsSolo ? "🏃 개인전" : `${room.team_size}vs${room.team_size}`}</span>
              {isHost && <span style={{ background: "rgba(250,204,21,0.2)", color: "#FBBF24", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>👑 방장</span>}
            </div>
          </div>

          {currentIsSolo ? (
            <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "20px", padding: "16px", marginBottom: "16px" }}>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", fontWeight: 700, marginBottom: "12px", textAlign: "center" }}>참가자 ({players.length}/10) · 최대 10명</p>
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} style={{ background: players[i] ? (players[i].user_id === myId ? "rgba(59,130,246,0.4)" : "rgba(255,255,255,0.08)") : "rgba(255,255,255,0.02)", border: players[i] ? "none" : "2px dashed rgba(255,255,255,0.08)", borderRadius: "12px", padding: "10px 14px", marginBottom: "7px", display: "flex", alignItems: "center", justifyContent: "space-between", color: players[i] ? "white" : "rgba(255,255,255,0.2)", fontWeight: 700, fontSize: "13px" }}>
                  <span>{players[i] ? `👤 ${players[i].user_name}` : `${i + 1}번 자리 대기 중...`}</span>
                  {players[i]?.user_id === myId && <span style={{ fontSize: "11px", background: "#3B82F6", color: "white", borderRadius: "99px", padding: "2px 8px" }}>나</span>}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
              <div style={{ background: "rgba(59,130,246,0.15)", border: `2px solid ${myTeam === "A" ? "#3B82F6" : "rgba(59,130,246,0.3)"}`, borderRadius: "20px", padding: "14px" }}>
                <p style={{ color: "#60A5FA", fontWeight: 900, marginBottom: "10px", textAlign: "center", fontSize: "14px" }}>🔵 A 팀 {teamA.length}/{room.team_size}{myTeam === "A" && <span style={{ fontSize: "11px", background: "#3B82F6", color: "white", borderRadius: "99px", padding: "2px 6px", marginLeft: "6px" }}>나</span>}</p>
                {Array.from({ length: room.team_size }).map((_, i) => (<div key={i} style={{ background: teamA[i] ? (teamA[i].user_id === myId ? "#1D4ED8" : "rgba(59,130,246,0.5)") : "rgba(255,255,255,0.04)", border: teamA[i] ? "none" : "2px dashed rgba(59,130,246,0.2)", borderRadius: "12px", padding: "9px", marginBottom: "7px", textAlign: "center", fontSize: "13px", fontWeight: 700, color: teamA[i] ? "white" : "rgba(96,165,250,0.3)" }}>{teamA[i] ? `👤 ${teamA[i].user_name}` : "대기 중..."}</div>))}
              </div>
              <div style={{ background: "rgba(239,68,68,0.15)", border: `2px solid ${myTeam === "B" ? "#EF4444" : "rgba(239,68,68,0.3)"}`, borderRadius: "20px", padding: "14px" }}>
                <p style={{ color: "#F87171", fontWeight: 900, marginBottom: "10px", textAlign: "center", fontSize: "14px" }}>🔴 B 팀 {teamB.length}/{room.team_size}{myTeam === "B" && <span style={{ fontSize: "11px", background: "#EF4444", color: "white", borderRadius: "99px", padding: "2px 6px", marginLeft: "6px" }}>나</span>}</p>
                {Array.from({ length: room.team_size }).map((_, i) => (<div key={i} style={{ background: teamB[i] ? (teamB[i].user_id === myId ? "#B91C1C" : "rgba(239,68,68,0.5)") : "rgba(255,255,255,0.04)", border: teamB[i] ? "none" : "2px dashed rgba(239,68,68,0.2)", borderRadius: "12px", padding: "9px", marginBottom: "7px", textAlign: "center", fontSize: "13px", fontWeight: 700, color: teamB[i] ? "white" : "rgba(248,113,113,0.3)" }}>{teamB[i] ? `👤 ${teamB[i].user_name}` : "대기 중..."}</div>))}
              </div>
            </div>
          )}

          <div style={{ marginBottom: "12px" }}>
            <button onClick={() => setShowChat(!showChat)}
              style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", padding: "8px 16px", color: "rgba(255,255,255,0.7)", fontSize: "13px", fontWeight: 700, cursor: "pointer", width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>💬 채팅 {messages.length > 0 ? `(${messages.length})` : ""}</span>
              <span>{showChat ? "▲" : "▼"}</span>
            </button>
            <AnimatePresence>
              {showChat && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
                  <div style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "0 0 12px 12px", padding: "10px" }}>
                    <div ref={chatContainerRef} style={{ height: "140px", overflowY: "auto", marginBottom: "8px" }}>
                      {messages.length === 0 ? (
                        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "12px", textAlign: "center", marginTop: "40px" }}>대화를 시작해보세요! 💬</p>
                      ) : messages.map((m, i) => (
                        <div key={i} style={{ marginBottom: "6px", display: "flex", gap: "6px", alignItems: "flex-start" }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, color: m.team === "A" ? "#60A5FA" : m.team === "B" ? "#F87171" : "#A78BFA", whiteSpace: "nowrap" }}>{m.team === "A" ? "🔵" : m.team === "B" ? "🔴" : "👤"} {m.user_name}</span>
                          <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.8)" }}>{m.message}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: "6px" }} onKeyDown={e => e.stopPropagation()}>
                      <input value={chatInput} onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); sendChat(); } }}
                        placeholder="메시지 입력..."
                        style={{ flex: 1, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 10px", color: "white", fontSize: "13px", outline: "none" }} />
                      <button onClick={sendChat} onKeyDown={e => e.stopPropagation()}
                        style={{ background: "#3B82F6", color: "white", border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: 700, cursor: "pointer", fontSize: "13px" }}>전송</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!isFull && <p style={{ textAlign: "center", color: "rgba(255,255,255,0.4)", fontSize: "13px", marginBottom: "12px" }}>{room.start_mode === "auto" ? "⚡ 인원이 차면 자동 시작!" : "👆 방장이 시작 버튼을 누르면 시작!"}</p>}

          {isHost && (
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleStartGame}
              style={{ width: "100%", padding: "16px", borderRadius: "16px", background: "linear-gradient(135deg, #10B981, #059669)", color: "white", fontWeight: 900, fontSize: "17px", border: "none", cursor: "pointer", marginBottom: "10px" }}>
              🚀 게임 시작!
            </motion.button>
          )}
          {room.status === "finished" && isHost && (
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleRematch}
              style={{ width: "100%", padding: "16px", borderRadius: "16px", background: "linear-gradient(135deg, #F59E0B, #D97706)", color: "white", fontWeight: 900, fontSize: "17px", border: "none", cursor: "pointer", marginBottom: "10px" }}>
              🔄 재도전!
            </motion.button>
          )}
          {isHost ? (
            <button onClick={handleHostLeave}
              style={{ width: "100%", padding: "13px", borderRadius: "16px", background: "rgba(239,68,68,0.1)", color: "rgba(248,113,113,0.7)", fontWeight: 700, border: "1px solid rgba(239,68,68,0.2)", cursor: "pointer", fontSize: "13px" }}>
              🚪 방 나가기 (방 삭제됨)
            </button>
          ) : (
            <button onClick={handleGuestLeave}
              style={{ width: "100%", padding: "13px", borderRadius: "16px", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)", fontWeight: 700, border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer" }}>
              나가기
            </button>
          )}
        </div>
      </div>
    );
  }

  // ─── 로비 + 방 만들기 ─────────────────────────────────────────────────────
  const selectedGame = GAME_TYPES.find(g => g.id === gameType);
  const selectedCurriculum = CURRICULUM_OPTIONS.find(c => c.id === curriculum);
  const selectedTeam = TEAM_SIZES.find(t => t.value === teamSize);

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a3e 50%, #0f0f1a 100%)" }}>
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: "16px" }}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }}
              style={{ background: "#1a1a3e", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "24px", padding: "28px", width: "100%", maxWidth: "360px" }}>
              <p style={{ color: "white", fontSize: "20px", fontWeight: 900, marginBottom: "4px" }}>🔒 비공개 방</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "14px", marginBottom: "16px" }}>{selectedRoom?.room_name}</p>
              <input value={passwordInput} onChange={e => setPasswordInput(e.target.value)} placeholder="비밀번호 입력" type="password"
                style={{ width: "100%", background: "rgba(255,255,255,0.08)", border: "2px solid rgba(255,255,255,0.15)", borderRadius: "12px", padding: "12px", color: "white", fontSize: "16px", textAlign: "center", outline: "none", boxSizing: "border-box", marginBottom: "8px" }} />
              {passwordError && <p style={{ color: "#EF4444", fontSize: "13px", textAlign: "center", marginBottom: "8px" }}>{passwordError}</p>}
              <div style={{ display: "flex", gap: "8px" }}>
                <button onClick={() => setShowPasswordModal(false)} style={{ flex: 1, padding: "12px", borderRadius: "12px", background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)", fontWeight: 700, border: "none", cursor: "pointer" }}>취소</button>
                <button onClick={handlePasswordSubmit} style={{ flex: 1, padding: "12px", borderRadius: "12px", background: "#3B82F6", color: "white", fontWeight: 700, border: "none", cursor: "pointer" }}>입장하기</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div style={{ maxWidth: "680px", margin: "0 auto", padding: "32px 16px" }}>
        <AnimatePresence mode="wait">
          {mode === "lobby" && (
            <motion.div key="lobby" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "28px" }}>
                <div>
                  <h1 style={{ color: "white", fontSize: "28px", fontWeight: 900, margin: 0 }}>⚔️ 팀전 배틀</h1>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "14px", margin: "4px 0 0" }}>방을 만들거나 입장해서 영어 대결!</p>
                </div>
                <motion.button whileTap={{ scale: 0.97 }} onClick={() => setMode("create")}
                  style={{ background: "linear-gradient(135deg, #3B82F6, #8B5CF6)", color: "white", padding: "12px 20px", borderRadius: "14px", fontWeight: 900, fontSize: "15px", border: "none", cursor: "pointer" }}>
                  + 방 만들기
                </motion.button>
              </div>
              {rooms.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0" }}>
                  <p style={{ fontSize: "48px", marginBottom: "12px" }}>🎮</p>
                  <p style={{ color: "white", fontWeight: 900, fontSize: "18px", marginBottom: "8px" }}>열린 방이 없어요!</p>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "14px" }}>방을 만들어서 친구를 불러요!</p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {rooms.map((r, i) => {
                    const game = GAME_TYPES.find(g => g.id === r.game_type);
                    const curr = CURRICULUM_OPTIONS.find(c => c.id === r.curriculum);
                    const playerCount = r.players ? Object.values(r.players).length : 0;
                    const full = playerCount >= r.max_players;
                    const statusInfo = STATUS_LABELS[r.status] || STATUS_LABELS.waiting;
                    const isPlaying = r.status === "playing" || r.status === "countdown";
                    return (
                      <motion.div key={r.room_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "20px", padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                            {r.is_private && <span style={{ fontSize: "12px" }}>🔒</span>}
                            <span style={{ color: "white", fontWeight: 900, fontSize: "16px" }}>{r.room_name}</span>
                            <span style={{ background: statusInfo.bg, color: statusInfo.color, border: `1px solid ${statusInfo.color}55`, borderRadius: "99px", padding: "2px 8px", fontSize: "11px", fontWeight: 700 }}>{statusInfo.label}</span>
                          </div>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <span style={{ background: (game?.color || "#666") + "33", color: game?.color, border: `1px solid ${game?.color}44`, borderRadius: "99px", padding: "3px 10px", fontSize: "11px", fontWeight: 700 }}>{game?.emoji} {game?.name}</span>
                            <span style={{ background: (curr?.color || "#666") + "33", color: curr?.color, border: `1px solid ${curr?.color}44`, borderRadius: "99px", padding: "3px 10px", fontSize: "11px", fontWeight: 700 }}>{curr?.emoji} {LEVEL_LABELS[r.curriculum]}</span>
                            <span style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)", borderRadius: "99px", padding: "3px 10px", fontSize: "11px" }}>{r.is_solo ? "🏃 개인전" : `${r.team_size}vs${r.team_size}`} · 👥 {playerCount}/{r.max_players}</span>
                          </div>
                          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "11px", marginTop: "6px" }}>방장: {r.host_name}</p>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginLeft: "12px" }}>
                          {!isPlaying && !full && (
                            <motion.button whileTap={{ scale: 0.95 }} onClick={() => handleJoinRoom(r)}
                              style={{ padding: "9px 16px", borderRadius: "10px", background: "linear-gradient(135deg, #3B82F6, #8B5CF6)", color: "white", fontWeight: 900, fontSize: "13px", border: "none", cursor: "pointer" }}>
                              {r.is_private ? "🔒 입장" : "입장"}
                            </motion.button>
                          )}
                          {(isPlaying || full) && (
                            <motion.button whileTap={{ scale: 0.95 }} onClick={() => handleSpectate(r)}
                              style={{ padding: "9px 16px", borderRadius: "10px", background: "rgba(245,158,11,0.2)", color: "#F59E0B", border: "1px solid rgba(245,158,11,0.4)", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>
                              👀 관전
                            </motion.button>
                          )}
                          {full && !isPlaying && <span style={{ textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: "12px" }}>마감</span>}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {mode === "create" && (
            <motion.div key="create" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <h2 style={{ color: "white", fontSize: "22px", fontWeight: 900, marginBottom: "24px" }}>🏠 방 만들기</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

                {/* 방 제목 */}
                <div>
                  <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: 700, display: "block", marginBottom: "8px" }}>방 제목 (자유롭게!)</label>
                  <input value={roomName} onChange={e => setRoomName(e.target.value)}
                    placeholder='예: 고수만 오세요 💪 / 초보 환영 🌱'
                    style={{ width: "100%", background: "rgba(255,255,255,0.08)", border: "2px solid rgba(255,255,255,0.15)", borderRadius: "14px", padding: "14px 16px", color: "white", fontSize: "15px", outline: "none", boxSizing: "border-box" }} />
                </div>

                {/* ✅ 게임 종류 드롭다운 */}
                <Dropdown
                  label="게임 종류"
                  value={gameType}
                  options={GAME_TYPES}
                  onChange={setGameType}
                  getKey={o => o.id}
                  getLabel={o => `${o.emoji} ${o.name}`}
                />

                {/* ✅ 학년/레벨 드롭다운 */}
                <Dropdown
                  label="학년/레벨"
                  value={curriculum}
                  options={CURRICULUM_OPTIONS}
                  onChange={setCurriculum}
                  getKey={o => o.id}
                  getLabel={o => `${o.emoji} ${o.label}`}
                />

                {/* ✅ 팀 구성 드롭다운 */}
                <Dropdown
                  label="팀 구성"
                  value={teamSize}
                  options={TEAM_SIZES}
                  onChange={v => setTeamSize(Number(v))}
                  getKey={o => o.value}
                  getLabel={o => o.isSolo ? `🏃 ${o.label} (최대 10명)` : `⚔️ ${o.label}`}
                />
                {isSoloMode && (
                  <p style={{ color: "#10B981", fontSize: "12px", marginTop: "-8px", textAlign: "center" }}>
                    🏃 개인전: 게임 후 닉네임/점수/순위 표시
                  </p>
                )}

                {/* 시작 방식 */}
                <div>
                  <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: 700, display: "block", marginBottom: "8px" }}>시작 방식</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    {[{ v: "auto", label: "⚡ 자동 시작", sub: "인원 차면 바로!", color: "#10B981" }, { v: "manual", label: "👆 수동 시작", sub: "방장이 시작!", color: "#F59E0B" }].map(s => (
                      <button key={s.v} onClick={() => setStartMode(s.v)}
                        style={{ padding: "14px 12px", borderRadius: "12px", fontWeight: 700, fontSize: "13px", cursor: "pointer", border: startMode === s.v ? `2px solid ${s.color}` : "2px solid rgba(255,255,255,0.08)", background: startMode === s.v ? s.color + "22" : "rgba(255,255,255,0.05)", color: startMode === s.v ? s.color : "rgba(255,255,255,0.7)" }}>
                        {s.label}<br /><span style={{ fontSize: "11px", opacity: 0.7 }}>{s.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 공개 설정 */}
                <div>
                  <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", fontWeight: 700, display: "block", marginBottom: "8px" }}>공개 설정</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    {[{ v: false, label: "🌍 공개방", sub: "누구나 입장!", color: "#3B82F6" }, { v: true, label: "🔒 비공개방", sub: "비밀번호 필요", color: "#8B5CF6" }].map(p => (
                      <button key={String(p.v)} onClick={() => setIsPrivate(p.v)}
                        style={{ padding: "14px 12px", borderRadius: "12px", fontWeight: 700, fontSize: "13px", cursor: "pointer", border: isPrivate === p.v ? `2px solid ${p.color}` : "2px solid rgba(255,255,255,0.08)", background: isPrivate === p.v ? p.color + "22" : "rgba(255,255,255,0.05)", color: isPrivate === p.v ? p.color : "rgba(255,255,255,0.7)" }}>
                        {p.label}<br /><span style={{ fontSize: "11px", opacity: 0.7 }}>{p.sub}</span>
                      </button>
                    ))}
                  </div>
                  {isPrivate && (
                    <input value={password} onChange={e => setPassword(e.target.value)} placeholder="비밀번호 입력"
                      style={{ width: "100%", marginTop: "8px", background: "rgba(255,255,255,0.08)", border: "2px solid rgba(139,92,246,0.4)", borderRadius: "12px", padding: "12px 16px", color: "white", fontSize: "15px", outline: "none", boxSizing: "border-box" }} />
                  )}
                </div>

                <motion.button whileTap={{ scale: 0.97 }} onClick={handleCreateRoom} disabled={!roomName.trim()}
                  style={{ width: "100%", padding: "16px", borderRadius: "16px", background: roomName.trim() ? "linear-gradient(135deg, #3B82F6, #8B5CF6)" : "rgba(255,255,255,0.08)", color: "white", fontWeight: 900, fontSize: "17px", border: "none", cursor: roomName.trim() ? "pointer" : "not-allowed", opacity: roomName.trim() ? 1 : 0.4 }}>
                  🚀 방 만들기
                </motion.button>
                <button onClick={() => setMode("lobby")}
                  style={{ width: "100%", padding: "14px", borderRadius: "16px", background: "transparent", color: "rgba(255,255,255,0.4)", fontWeight: 700, border: "1px solid rgba(255,255,255,0.1)", cursor: "pointer" }}>
                  뒤로가기
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}