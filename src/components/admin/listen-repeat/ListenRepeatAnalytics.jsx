import React, { useEffect, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import OverviewCards from "@/components/admin/listen-repeat/OverviewCards";
import MemberTable from "@/components/admin/listen-repeat/MemberTable";
import MemberDetailDialog from "@/components/admin/listen-repeat/MemberDetailDialog";

// 🎧 관리자 — 듣기 학습 분석 (전체 현황 · 회원별 목록 · 회원 상세)
export default function ListenRepeatAnalytics() {
  const [period, setPeriod] = useState("7d");
  const [overview, setOverview] = useState(null);
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    base44.functions
      .invoke("getListenRepeatAnalytics", { action: "overview", period })
      .then((res) => {
        if (alive) setOverview(res?.data?.overview || null);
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
  }, [period]);

  useEffect(() => {
    let alive = true;
    base44.functions
      .invoke("getListenRepeatAnalytics", { action: "members", search, sort })
      .then((res) => {
        if (alive) setMembers(res?.data?.members || []);
      })
      .catch(() => {
        if (alive) setMembers([]);
      });
    return () => {
      alive = false;
    };
  }, [search, sort]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-black text-primary flex items-center gap-2">🎧 듣기 학습 분석</h2>
        <p className="text-sm text-muted-foreground">
          듣고 따라 말하기 학습이력을 기간별·회원별로 확인합니다.
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="w-7 h-7 animate-spin mb-3" />
          <p className="text-sm">분석 데이터를 불러오는 중...</p>
        </div>
      ) : failed ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <AlertCircle className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">분석 데이터를 불러오지 못했어요.</p>
        </div>
      ) : (
        <>
          <OverviewCards overview={overview} period={period} onPeriod={setPeriod} />
          <MemberTable
            members={members}
            search={search}
            onSearch={setSearch}
            sort={sort}
            onSort={setSort}
            onSelect={setSelectedUserId}
          />
        </>
      )}

      <MemberDetailDialog
        open={!!selectedUserId}
        onClose={() => setSelectedUserId(null)}
        userId={selectedUserId}
      />
    </div>
  );
}