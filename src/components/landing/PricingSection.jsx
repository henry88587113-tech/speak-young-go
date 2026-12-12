import React from "react";
import { Button } from "@/components/ui/button";
import { Check, X } from "lucide-react";
import { Link } from "react-router-dom";

export default function PricingSection() {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-3">요금 안내</h2>
          <p className="text-muted-foreground text-lg">지금은 모든 기능을 무료로 체험할 수 있어요!</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          <div className="bg-white rounded-2xl p-8 border border-border shadow-sm">
            <div className="text-sm font-bold text-secondary mb-2">무료</div>
            <div className="text-3xl font-black text-primary mb-6">₩0 <span className="text-base font-normal text-muted-foreground">/ 영원히</span></div>
            <ul className="space-y-3 mb-8">
              {["샘플 게임 3개", "Lv.1~3 학습", "일기 월 5회", "기본 대시보드"].map(item => (
                <li key={item} className="flex items-center gap-3 text-sm">
                  <Check className="w-4 h-4 text-secondary flex-shrink-0" /> {item}
                </li>
              ))}
              {["전체 게임 8종", "토익 예상점수", "학습결과지 PDF"].map(item => (
                <li key={item} className="flex items-center gap-3 text-sm text-muted-foreground">
                  <X className="w-4 h-4 flex-shrink-0" /> {item}
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" className="w-full rounded-xl">
              <Link to="/games">무료로 시작</Link>
            </Button>
          </div>

          <div className="bg-primary rounded-2xl p-8 text-white relative overflow-hidden">
            <div className="absolute top-4 right-4 bg-accent text-white text-xs font-bold px-3 py-1 rounded-full">
              준비중
            </div>
            <div className="text-sm font-bold text-secondary mb-2">프리미엄</div>
            <div className="text-3xl font-black mb-6">곧 출시 <span className="text-base font-normal text-white/60">예정</span></div>
            <ul className="space-y-3 mb-8">
              {["전체 게임 8종", "Lv.1~10 전체", "일기 무제한 + AI검수", "토익 예상점수", "상세 학습결과지 PDF", "강사 연동", "말하기 배틀"].map(item => (
                <li key={item} className="flex items-center gap-3 text-sm text-white/90">
                  <Check className="w-4 h-4 text-secondary flex-shrink-0" /> {item}
                </li>
              ))}
            </ul>
            <Button disabled className="w-full rounded-xl bg-white/20 text-white">
              출시 알림 받기
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}