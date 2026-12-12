import React, { useState, useEffect } from "react";
import { ref, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, RefreshCw } from "lucide-react";

export default function TeamBattleAdmin() {
  const [rooms, setRooms] = useState([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const roomsRef = ref(db, "rooms");
    const unsub = onValue(roomsRef, (snap) => {
      const data = snap.val();
      if (!data) { setRooms([]); return; }
      setRooms(Object.values(data).sort((a, b) => b.created_at - a.created_at));
    });
    return () => off(roomsRef);
  }, []);

  const handleDeleteAll = async () => {
    if (!window.confirm("Firebase의 모든 팀전 방 데이터를 삭제할까요?")) return;
    setDeleting(true);
    await remove(ref(db, "rooms"));
    await remove(ref(db, "chats"));
    setDeleting(false);
  };

  const handleDeleteRoom = async (roomId) => {
    await remove(ref(db, `rooms/${roomId}`));
    await remove(ref(db, `chats/${roomId}`));
  };

  const STATUS_COLORS = {
    waiting: "bg-green-100 text-green-700",
    countdown: "bg-yellow-100 text-yellow-700",
    playing: "bg-blue-100 text-blue-700",
    finished: "bg-gray-100 text-gray-600",
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-black text-primary">⚔️ 팀전 방 관리</h3>
          <p className="text-sm text-muted-foreground mt-0.5">Firebase Realtime Database · 현재 {rooms.length}개 방</p>
        </div>
        <Button
          onClick={handleDeleteAll}
          disabled={deleting || rooms.length === 0}
          className="rounded-xl bg-red-500 hover:bg-red-600 text-white gap-2"
        >
          {deleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          전체 삭제
        </Button>
      </div>

      {rooms.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">🎮</p>
          <p className="font-bold">생성된 방이 없습니다</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rooms.map((r) => {
            const playerCount = r.players ? Object.values(r.players).length : 0;
            return (
              <Card key={r.room_id} className="rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-bold text-primary truncate">{r.room_name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[r.status] || STATUS_COLORS.waiting}`}>
                      {r.status}
                    </span>
                    {r.is_private && <span className="text-xs">🔒</span>}
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground flex-wrap">
                    <span>방장: {r.host_name}</span>
                    <span>게임: {r.game_type}</span>
                    <span>인원: {playerCount}/{r.max_players}</span>
                    <span>{r.team_size}vs{r.team_size}</span>
                    <span>{new Date(r.created_at).toLocaleString("ko-KR")}</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDeleteRoom(r.room_id)}
                  className="rounded-xl border-red-200 text-red-500 hover:bg-red-50 flex-shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}