import React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft } from "lucide-react";

// 듣기 학습 접근 차단 안내 — 사유만 표시하고 음성 데이터는 렌더링하지 않습니다.
export default function ListeningAccessBlocked({ reason }) {
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center">
      <AlertCircle className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
      <h2 className="text-2xl font-black text-primary mb-2">듣기 학습을 열 수 없어요</h2>
      <p className="text-muted-foreground mb-6">
        {reason || "이 교재의 듣기 학습에 접근할 수 없어요."}
      </p>
      <Link
        to="/webzine"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> 웹교재실로
      </Link>
    </div>
  );
}