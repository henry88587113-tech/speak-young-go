import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Headphones, Upload, Loader2, AlertCircle, RotateCcw } from "lucide-react";
import TextbookCard from "@/components/listening-textbook/TextbookCard";
import { loadPublicListeningTextbooks } from "@/lib/listeningTextbook/textbookLoader";

// 학생용 — YoungGo 공식 듣고 따라 말하기 교재 목록
// 개인 이미지/PDF 업로드(/listen-and-repeat)와 분리된 독립 진입점입니다.
export default function ListeningTextbooks() {
  const [textbooks, setTextbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = () => {
    setLoading(true);
    setError(false);
    loadPublicListeningTextbooks()
      .then(setTextbooks)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* 헤더 */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg flex-shrink-0">
          <Headphones className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">🎧 듣고 따라 말하기 교재</h1>
          <p className="text-sm text-muted-foreground">
            단계별로 영어 문장을 반복해서 들으며 따라 말하는 공식 교재 영역입니다.
          </p>
        </div>
      </div>

      {/* 공식 교재 목록 */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin mb-3" />
          <p>교재를 불러오는 중...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">교재를 불러오지 못했어요</p>
          <button
            onClick={load}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-bold hover:bg-muted transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> 다시 시도
          </button>
        </div>
      ) : textbooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Headphones className="w-16 h-16 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">아직 공식 듣기교재가 없습니다</p>
          <p className="text-sm text-muted-foreground">곧 새로운 듣기교재가 추가될 예정이에요.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {textbooks.map((textbook) => (
            <TextbookCard key={textbook.id} textbook={textbook} />
          ))}
        </div>
      )}

      {/* 개인 업로드 CTA — 별도 진입점 */}
      <div className="mt-12 rounded-2xl border-2 border-dashed border-border bg-card p-6 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6 text-primary" />
        </div>
        <h3 className="text-lg font-black text-primary mb-1">내 교재로 연습하고 싶나요?</h3>
        <p className="text-sm text-muted-foreground mb-5">
          사진이나 PDF를 올리면 영어 문장을 찾아 반복해서 들으며 따라 말할 수 있어요.
        </p>
        <Link
          to="/listen-and-repeat"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-secondary text-white text-sm font-bold hover:bg-secondary/90 transition-colors"
        >
          <Upload className="w-4 h-4" /> 내 이미지/PDF 업로드
        </Link>
      </div>
    </div>
  );
}