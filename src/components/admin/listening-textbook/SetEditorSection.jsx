import React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Zap } from "lucide-react";

// 빠른 세트 학습 구간 편집 — SET 번호 / 제목 / 시작~끝 페이지
// SET 값은 DB에 저장되는 관리자 지정값입니다 (하드코딩 금지)
export default function SetEditorSection({ sets = [], pageCount = 0, onChange }) {
  const update = (idx, field, value) => {
    onChange(sets.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const add = () => {
    const nextNumber = sets.length
      ? Math.max(...sets.map((s) => Number(s.set_number) || 0)) + 1
      : 1;
    onChange([
      ...sets,
      { set_number: nextNumber, title: "", from_page: 1, to_page: pageCount || 1 },
    ]);
  };

  const remove = (idx) => onChange(sets.filter((_, i) => i !== idx));

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
        <h3 className="flex items-center gap-2 font-bold text-primary text-sm">
          <Zap className="w-4 h-4 text-secondary" /> 빠른 세트 학습
        </h3>
        <Button type="button" variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={add}>
          <Plus className="w-3.5 h-3.5" /> 세트 추가
        </Button>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        학생 상세 화면에 SET 버튼으로 표시됩니다. 예: SET 1 = 1~2페이지
      </p>

      {sets.length === 0 ? (
        <p className="text-xs text-muted-foreground">지정된 세트가 없습니다.</p>
      ) : (
        <div className="space-y-2">
          {sets.map((set, idx) => (
            <div key={idx} className="flex items-end gap-2 flex-wrap rounded-lg bg-muted/40 p-2.5">
              <div className="w-24">
                <label className="block text-xs text-muted-foreground mb-1">SET 번호</label>
                <Input
                  type="number"
                  min={1}
                  value={set.set_number}
                  onChange={(e) => update(idx, "set_number", parseInt(e.target.value) || 1)}
                  className="rounded-lg h-9"
                />
              </div>
              <div className="w-24">
                <label className="block text-xs text-muted-foreground mb-1">시작 페이지</label>
                <Input
                  type="number"
                  min={1}
                  value={set.from_page}
                  onChange={(e) => update(idx, "from_page", parseInt(e.target.value) || 1)}
                  className="rounded-lg h-9"
                />
              </div>
              <div className="w-24">
                <label className="block text-xs text-muted-foreground mb-1">끝 페이지</label>
                <Input
                  type="number"
                  min={1}
                  value={set.to_page}
                  onChange={(e) => update(idx, "to_page", parseInt(e.target.value) || 1)}
                  className="rounded-lg h-9"
                />
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs text-muted-foreground mb-1">세트 제목 (선택)</label>
                <Input
                  value={set.title || ""}
                  onChange={(e) => update(idx, "title", e.target.value)}
                  placeholder="예: 기본 표현"
                  className="rounded-lg h-9"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-red-600 hover:text-red-700"
                onClick={() => remove(idx)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}