import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import BookCoverHero from "@/components/listening-textbook/BookCoverHero";
import WebzineEmbed from "@/components/listening-textbook/WebzineEmbed";
import SetQuickStart from "@/components/listening-textbook/SetQuickStart";
import PageSelectionPanel from "@/components/listening-textbook/PageSelectionPanel";
import PageStudyCards from "@/components/listening-textbook/PageStudyCards";
import { loadListeningTextbook } from "@/lib/listeningTextbook/textbookLoader";
import { useI18n } from "@/lib/i18n";

// 공식 교재 상세 — ① 목록으로 ② 표지 ③ 교재명 ④ 영문제목/설명 ⑤ 교재 보기
// ⑥ 빠른 세트 학습 ⑦ 원하는 페이지 선택 ⑧ 선택 페이지 학습 ⑨ 전체 페이지 학습 ⑩ PAGE별 카드
export default function ListeningTextbookDetail() {
  const { t } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [textbook, setTextbook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [activeSet, setActiveSet] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    loadListeningTextbook(id)
      .then((data) => {
        if (!alive) return;
        setTextbook(data);
        const first = [...(data?.pages || [])].sort((a, b) => a.page_number - b.page_number)[0];
        setSelected(first ? new Set([first.page_number]) : new Set());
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
  }, [id]);

  const pages = useMemo(
    () => [...(textbook?.pages || [])].sort((a, b) => a.page_number - b.page_number),
    [textbook]
  );
  const sets = useMemo(
    () => [...(textbook?.sets || [])].sort((a, b) => a.set_number - b.set_number),
    [textbook]
  );

  const togglePage = (pageNumber) => {
    setActiveSet(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(pageNumber)) next.delete(pageNumber);
      else next.add(pageNumber);
      return next;
    });
  };

  // 공식 mode 학습 화면으로 이동 (DB 문장 직접 로딩 · OCR 미사용)
  const startPages = (numbers, setNumbers) => {
    const list = [...numbers].sort((a, b) => a - b);
    if (!list.length) return;
    const setsParam = setNumbers && setNumbers.length ? `&sets=${setNumbers.join(",")}` : "";
    navigate(
      `/listen-and-repeat?mode=official&bookId=${id}&pages=${list.join(",")}${setsParam}`
    );
  };

  const handleSelectSet = (set) => {
    const nums = pages
      .filter((p) => p.page_number >= set.from_page && p.page_number <= set.to_page)
      .map((p) => p.page_number);
    setActiveSet(set.set_number);
    setSelected(new Set(nums));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin mb-3" />
        <p>{t("lt.loading")}</p>
      </div>
    );
  }

  if (failed || !textbook) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <AlertCircle className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
        <h2 className="text-2xl font-black text-primary mb-2">{t("lt.notFound")}</h2>
        <p className="text-muted-foreground mb-6">{t("lt.notFoundBody")}</p>
        <Link
          to="/listening-textbooks"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> {t("lt.backList")}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* ① 목록으로 돌아가기 */}
      <Link
        to="/listening-textbooks"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> {t("lt.backListShort")}
      </Link>

      {/* ②③④ 표지 · 교재명 · 영문 제목/설명 */}
      <BookCoverHero textbook={textbook} />

      {/* ⑤ 교재 보기 (Webzine) */}
      {textbook.webzine_url && (
        <div className="mt-5">
          <WebzineEmbed textbook={textbook} />
        </div>
      )}

      {/* ⑥ 빠른 세트 학습 */}
      {sets.length > 0 && (
        <div className="mt-5">
          <SetQuickStart sets={sets} activeSet={activeSet} onSelect={handleSelectSet} />
        </div>
      )}

      {/* ⑦⑧⑨ 원하는 페이지 선택 · 선택 학습 · 전체 학습 */}
      {pages.length > 0 && (
        <div className="mt-5">
          <PageSelectionPanel
            pages={pages}
            selected={selected}
            onToggle={togglePage}
            onStartSelected={() => startPages(selected, activeSet ? [activeSet] : [])}
            onStartAll={() => startPages(pages.map((p) => p.page_number), [])}
          />
        </div>
      )}

      {/* ⑩ PAGE별 개별 학습 카드 */}
      {pages.length > 0 && (
        <div className="mt-8">
          <PageStudyCards pages={pages} onStartPage={(n) => startPages([n])} />
        </div>
      )}
    </div>
  );
}