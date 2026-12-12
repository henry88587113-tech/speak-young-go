import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Gamepad2, ExternalLink, FlaskConical, ShieldCheck, Layers } from "lucide-react";
import { LEVEL_LABELS } from "@/lib/wordLevelMap";

const TEST_GAMES = [
  { id: "typing", label: "타이핑 연습", emoji: "⌨️", color: "bg-blue-500 hover:bg-blue-600" },
  { id: "spelling", label: "스펠링 맞추기", emoji: "🔤", color: "bg-green-500 hover:bg-green-600" },
  { id: "card-flip", label: "카드 뒤집기", emoji: "🃏", color: "bg-purple-500 hover:bg-purple-600" },
  { id: "timed-quiz", label: "시간제한 퀴즈", emoji: "⏱️", color: "bg-orange-500 hover:bg-orange-600" },
];

const LEVEL_OPTIONS = [
  { value: "", label: "전체 레벨" },
  { value: "1", label: LEVEL_LABELS[1] },
  { value: "2", label: LEVEL_LABELS[2] },
  { value: "3", label: LEVEL_LABELS[3] },
  { value: "4", label: LEVEL_LABELS[4] },
  { value: "5", label: LEVEL_LABELS[5] },
];

export default function GameTestPanel() {
  const [selectedLevel, setSelectedLevel] = useState("");

  const openTest = (gameId) => {
    const levelParam = selectedLevel ? `&test_level=${selectedLevel}` : "";
    window.open(`/game/${gameId}?test_data=1${levelParam}`, "_blank");
  };

  return (
    <Card className="p-6 border-2 border-dashed border-primary/30 bg-primary/5">
      {/* 헤더 */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Gamepad2 className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="font-bold text-primary flex items-center gap-2">
            게임 직접 테스트
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary text-white font-bold">관리자 전용</span>
          </h3>
          <p className="text-xs text-muted-foreground">AIContentDraft 초안 문제로 게임을 직접 플레이합니다</p>
        </div>
      </div>

      {/* 테스트 모드 안내 */}
      <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 mb-4">
        <FlaskConical className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
        <div className="text-xs text-amber-700 space-y-1">
          <p className="font-bold">테스트 모드 안내</p>
          <ul className="list-disc list-inside space-y-0.5 text-amber-600">
            <li>새 탭에서 게임 화면이 열립니다</li>
            <li>점수·오답노트·세션·학습기록·랭킹이 저장되지 않습니다</li>
            <li>기존 1,528개 초안 및 1,037개 GameContent 영향 없음</li>
            <li>레벨 선택 시 해당 레벨 문제만 출제됩니다 (부족하면 안내 표시)</li>
          </ul>
        </div>
      </div>

      {/* 레벨 선택 */}
      <div className="flex items-center gap-2 mb-4 p-3 rounded-lg bg-white border border-border">
        <Layers className="w-4 h-4 text-primary flex-shrink-0" />
        <span className="text-sm font-bold text-primary whitespace-nowrap">난이도 레벨</span>
        <select
          value={selectedLevel}
          onChange={(e) => setSelectedLevel(e.target.value)}
          className="flex-1 text-sm rounded-lg border border-border px-3 py-1.5 font-medium text-primary bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          {LEVEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* 테스트 버튼 4개 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {TEST_GAMES.map((g) => (
          <button
            key={g.id}
            onClick={() => openTest(g.id)}
            className={`${g.color} text-white rounded-xl p-4 flex flex-col items-center gap-2 transition-all shadow-sm hover:shadow-md`}
          >
            <span className="text-3xl">{g.emoji}</span>
            <span className="font-bold text-sm">{g.label}</span>
            <span className="text-xs opacity-90 flex items-center gap-1">
              테스트 시작 <ExternalLink className="w-3 h-3" />
            </span>
          </button>
        ))}
      </div>

      {/* 보안 안내 */}
      <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>일반 학생은 이 버튼을 볼 수 없으며, test_data 파라미터로도 테스트 데이터에 접근할 수 없습니다 (관리자 권한 검증)</span>
      </div>
    </Card>
  );
}