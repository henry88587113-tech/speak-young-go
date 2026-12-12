import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, CheckCircle2, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function SettingsPage() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["my-profile", user?.id],
    queryFn: async () => {
      const profiles = await base44.entities.UserProfile.filter({ user_id: user?.id });
      return profiles[0] || null;
    },
    enabled: !!user?.id,
  });

  const [nickname, setNickname] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [schoolType, setSchoolType] = useState("");
  const [rankingPublic, setRankingPublic] = useState(true);

  useEffect(() => {
    if (profile) {
      setNickname(profile.nickname || "");
      setSchoolName(profile.school_name || "");
      setSchoolType(profile.school_type || "");
      setRankingPublic(profile.ranking_public !== false);
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: () => base44.entities.UserProfile.update(profile.id, {
      nickname: nickname.trim() || null,
      school_name: schoolName.trim() || null,
      school_type: schoolType || null,
      ranking_public: rankingPublic,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-profile", user?.id] });
      toast({ title: "저장 완료!", description: "프로필 설정이 업데이트되었습니다." });
    },
  });

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Settings className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">설정</h1>
          <p className="text-sm text-muted-foreground">프로필 및 랭킹 설정</p>
        </div>
      </div>

      <Card className="rounded-2xl p-6 space-y-6">
        <div>
          <h2 className="text-base font-bold text-primary mb-4">🏅 랭킹 프로필</h2>
          <div className="space-y-4">

            {/* 닉네임 */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">랭킹 닉네임</label>
              <Input
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                placeholder="다른 학생들에게 보여질 이름"
                className="rounded-xl"
              />
              <p className="text-xs text-muted-foreground">비워두면 실명이 사용됩니다</p>
            </div>

            {/* 학교명 */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">학교명</label>
              <Input
                value={schoolName}
                onChange={e => setSchoolName(e.target.value)}
                placeholder="예: 영고중학교"
                className="rounded-xl"
              />
            </div>

            {/* 학교 종류 */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">학교 종류</label>
              <Select value={schoolType} onValueChange={setSchoolType}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="학교 종류 선택" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="초등">초등</SelectItem>
                  <SelectItem value="중학">중학</SelectItem>
                  <SelectItem value="고등">고등</SelectItem>
                  <SelectItem value="대학">대학</SelectItem>
                  <SelectItem value="성인">성인</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 랭킹 공개 여부 */}
            <div className="flex items-center justify-between p-4 bg-muted rounded-2xl">
              <div>
                <p className="text-sm font-semibold text-foreground">랭킹 공개</p>
                <p className="text-xs text-muted-foreground mt-0.5">다른 학생들에게 내 순위를 공개합니다</p>
              </div>
              <Switch checked={rankingPublic} onCheckedChange={setRankingPublic} />
            </div>

            <p className="text-xs text-muted-foreground text-center">
              🔒 랭킹에는 닉네임과 학교명 앞글자만 공개됩니다
            </p>
          </div>
        </div>

        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending || !profile}
          className="w-full rounded-2xl h-11 font-bold bg-primary hover:bg-primary/90 text-white gap-2"
        >
          {saveMutation.isPending
            ? <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
            : <><CheckCircle2 className="w-4 h-4" /> 저장하기</>
          }
        </Button>
      </Card>
    </div>
  );
}