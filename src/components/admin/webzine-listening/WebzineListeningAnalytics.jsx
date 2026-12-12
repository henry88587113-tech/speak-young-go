import React, { useEffect, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WebzineMemberTable from "@/components/admin/webzine-listening/WebzineMemberTable";
import WebzineBookTable from "@/components/admin/webzine-listening/WebzineBookTable";
import WebzineMemberDetailDialog from "@/components/admin/webzine-listening/WebzineMemberDetailDialog";
import { formatSeconds } from "@/lib/listenRepeat/statsFormat";

const PERIODS = [
  ["today", "오늘"],
  ["7d", "7일"],
  ["30d", "30일"],
  ["all", "전체"],
];

// 📖 관리자 — 일반 교재 듣기 학습 분석 (전체 현황 · 학생별 · 교재별)
// 기존 듣고 따라 말하기 분석(getListenRepeatAnalytics)과 데이터를 분리해 조회합니다.
export default function WebzineListeningAnalytics() {
  const [period, setPeriod] = useState("7d");
  const [overview, setOverview] = useState(null);
  const [members, setMembers] = useState([]);
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    Promise.all([
      base44.functions.invoke("getWebzineListeningAnalytics", { action: "overview", period }),
      base44.functions.invoke("getWebzineListeningAnalytics", { action: "members", search, sort }),
      base44.functions.invoke("getWebzineListeningAnalytics", { action: "books" }),
    ])
      .then(([overviewRes, membersRes, booksRes]) => {
        if (!alive) return;
        setOverview(overviewRes?.data?.overview || null);
        setMembers(membersRes?.data?.members || []);
        setBooks(booksRes?.data?.books || []);
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [period, search, sort]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-7 h-7 animate-spin mb-3" />
        <p className="text-sm">분석 데이터를 불러오는 중...</p>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="w-10 h-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">분석 데이터를 불러오지 못했어요.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-black text-primary flex items-center gap-2">📖 교재 듣기 학습 분석</h2>
        <p className="text-sm text-muted-foreground">
          일반 교재(웹교재실) 듣기 학습이력을 기간별·학생별·교재별로 확인합니다.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap gap-2 mb-4">
          {PERIODS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => setPeriod(value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                period === value
                  ? "bg-primary text-white border-primary"
                  : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="학습 학생" value={`${overview?.member_count || 0}명`} />
          <Stat label="학습 기록" value={`${overview?.session_count || 0}회`} />
          <Stat label="누적 학습시간" value={formatSeconds(overview?.total_seconds || 0)} />
          <Stat label="문장 재생" value={`${overview?.total_plays || 0}회`} />
          <Stat label="완료 문장" value={`${overview?.completed_sentence_count || 0}문장`} />
          <Stat label="학습 교재" value={`${overview?.book_count || 0}권`} />
          <Stat label="7일 활동 학생" value={`${overview?.active_members_7d || 0}명`} />
        </div>
      </div>

      <Tabs defaultValue="members">
        <TabsList className="mb-4">
          <TabsTrigger value="members">학생별 현황</TabsTrigger>
          <TabsTrigger value="books">교재별 현황</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <WebzineMemberTable
            members={members}
            search={search}
            onSearch={setSearch}
            sort={sort}
            onSort={setSort}
            onSelect={setSelectedUserId}
          />
        </TabsContent>
        <TabsContent value="books">
          <WebzineBookTable books={books} />
        </TabsContent>
      </Tabs>

      <WebzineMemberDetailDialog
        open={!!selectedUserId}
        onClose={() => setSelectedUserId(null)}
        userId={selectedUserId}
      />
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="text-xs font-semibold text-muted-foreground mb-1">{label}</div>
      <div className="text-lg font-black text-primary">{value}</div>
    </div>
  );
}