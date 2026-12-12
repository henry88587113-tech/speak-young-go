// pages/ParentDashboard.jsx (업데이트 버전)
// 자녀 이름 검색 → LearnerReport를 parent 모드로 렌더링
import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Heart, User, AlertCircle } from "lucide-react";
import LearnerReport from "./LearnerReport";

export default function ParentDashboard() {
  const { user } = useOutletContext();
  const [inputName, setInputName] = useState("");
  const [childUserId, setChildUserId] = useState(null);
  const [childName, setChildName] = useState("");
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);

  async function searchChild() {
    if (!inputName.trim()) return;
    setSearching(true);
    setNotFound(false);
    setChildUserId(null);
    try {
      const profiles = await base44.entities.UserProfile.filter({
        display_name: inputName.trim(),
        primary_role: "learner",
      });
      if (profiles.length === 0) {
        setNotFound(true);
      } else {
        setChildUserId(profiles[0].user_id);
        setChildName(profiles[0].display_name);
      }
    } catch {
      setNotFound(true);
    }
    setSearching(false);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 flex items-center justify-center">
          <Heart className="w-7 h-7 text-rose-500" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">
            {user?.full_name || "학부모"}님, 안녕하세요! 💐
          </h1>
          <p className="text-muted-foreground text-sm">자녀의 영어 학습 현황을 확인하세요</p>
        </div>
      </div>

      {/* 자녀 검색 */}
      <Card className="rounded-2xl p-6 mb-6">
        <h2 className="font-bold text-primary mb-1 flex items-center gap-2">
          <Search className="w-5 h-5" /> 자녀 학습 현황 조회
        </h2>
        <p className="text-xs text-muted-foreground mb-4">
          영고에 등록된 자녀의 이름을 입력하시면 학습 현황을 확인할 수 있습니다.
        </p>
        <div className="flex gap-3">
          <Input
            placeholder="자녀 이름 입력..."
            value={inputName}
            onChange={e => setInputName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && searchChild()}
            className="rounded-xl flex-1"
          />
          <Button
            onClick={searchChild}
            disabled={searching || !inputName.trim()}
            className="rounded-xl bg-primary hover:bg-primary/90 text-white px-6"
          >
            {searching ? "검색 중..." : "조회하기"}
          </Button>
        </div>
        {notFound && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-red-600">학생을 찾을 수 없습니다</p>
              <p className="text-xs text-red-500 mt-0.5">이름을 다시 확인해 주세요.</p>
            </div>
          </div>
        )}
      </Card>

      {/* 검색 전 안내 */}
      {!childUserId && !notFound && !searching && (
        <div className="text-center py-16 text-muted-foreground">
          <div className="w-20 h-20 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-4">
            <User className="w-10 h-10 text-rose-300" />
          </div>
          <p className="text-base font-semibold text-primary mb-2">자녀 이름을 검색해 주세요</p>
          <p className="text-sm">학습 현황, 성적표, 숙제, 출석 기록을 확인할 수 있습니다.</p>
        </div>
      )}

      {/* 성적표 - 학부모 모드 */}
      {childUserId && (
        <LearnerReport targetUserId={childUserId} viewMode="parent" />
      )}
    </div>
  );
}