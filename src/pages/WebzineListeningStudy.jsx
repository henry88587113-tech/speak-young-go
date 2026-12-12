import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Loader2, ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { loadListeningAccess, usablePages } from "@/lib/webzineListening/access";
import { stopSpeech } from "@/lib/webzineListening/speech";
import ListeningAccessBlocked from "@/components/webzine-listening/ListeningAccessBlocked";
import BookCoverHero from "@/components/listening-textbook/BookCoverHero";
import WebzineEmbed from "@/components/listening-textbook/WebzineEmbed";
import PageSelectionPanel from "@/components/listening-textbook/PageSelectionPanel";
import PageStudyCards from "@/components/listening-textbook/PageStudyCards";

// 일반 교재 듣기 학습 — ① 표지·교재 정보 ② 교재 보기(Heyzine 그대로) ③ 페이지 선택
// ④ 선택 페이지/전체 페이지 학습 시작 ⑤ 페이지별 학습 카드
// 기존 공식 교재 상세 화면과 동일한 컴포넌트를 그대로 사용합니다.
export default function WebzineListeningStudy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoadingAuth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [webzine, setWebzine] = useState(null);
  const [listening, setListening] = useState(null);
  const [verdict, setVerdict] = useState({ allowed: false, reason: "" });
  const [selected, setSelected] = useState(new Set());

  useEffect(() => {
    if (isLoadingAuth) return;
    let alive = true;
    setLoading(true);
    loadListeningAccess(id)
      .then((res) => {
        if (!alive) return;
        setWebzine(res.webzine);
        setListening(res.listening);
        setVerdict(res.verdict);
        const pages = usablePages(res.listening);
        setSelected(pages.length ? new Set([pages[0].page_number]) : new Set());
      })
      .catch(() => {
        if (alive) {
          setWebzine(null);
          setListening(null);
          setVerdict({ allowed: false, reason: "" });
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, isLoadingAuth]);

  const pages = useMemo(() => usablePages(listening), [listening]);

  // 표지 컴포넌트(BookCoverHero)가 사용하는 교재 형태 — 페이지/문장 수는 듣기 등록 데이터 기준
  const textbook = useMemo(
    () => ({
      title: webzine?.title || listening?.webzine_title || "일반 교재",
      english_title: "",
      description: webzine?.description || "",
      thumbnail_url: webzine?.cover_image_url || "",
      webzine_url: "",
      page_count: pages.length,
      sentence_count: pages.reduce((sum, page) => sum + (page.sentences?.length || 0), 0),
    }),
    [webzine, listening, pages]
  );

  const togglePage = (pageNumber) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(pageNumber)) next.delete(pageNumber);
      else next.add(pageNumber);
      return next;
    });
  };

  // 학습 화면 이동 — 이동 전에 재생 중인 음성을 정지하고 새 페이지 데이터를 로딩합니다.
  const startPages = (numbers) => {
    const list = [...numbers]
      .filter((n) => pages.some((page) => page.page_number === n))
      .sort((a, b) => a - b);
    if (!list.length) return;
    stopSpeech();
    navigate(`/webzine-listening/${id}/study?pages=${list.join(",")}`);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin mb-3" />
        <p>듣기 교재를 불러오는 중...</p>
      </div>
    );
  }

  if (!verdict.allowed) {
    return <ListeningAccessBlocked reason={verdict.reason} />;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <Link
        to="/webzine"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> 웹교재실
      </Link>

      {/* ① 표지 · 교재명 · 페이지/문장 수 */}
      <BookCoverHero textbook={textbook} />

      {/* ② 교재 보기 — 기존 Heyzine 열람 방식 그대로 */}
      {(webzine?.full_url || webzine?.sample_url) && (
        <div className="mt-5">
          <WebzineEmbed
            textbook={{ webzine_url: webzine.full_url || webzine.sample_url, title: textbook.title }}
          />
        </div>
      )}

      {/* ③④ 원하는 페이지 선택 · 선택 페이지 학습 · 전체 페이지 학습 */}
      {pages.length > 0 && (
        <div className="mt-5">
          <PageSelectionPanel
            pages={pages}
            selected={selected}
            onToggle={togglePage}
            onStartSelected={() => startPages(selected)}
            onStartAll={() => startPages(pages.map((page) => page.page_number))}
          />
        </div>
      )}

      {/* ⑤ 페이지별 학습 카드 — 문장 수는 실제 등록 데이터 기준 */}
      {pages.length > 0 && (
        <div className="mt-8">
          <PageStudyCards pages={pages} onStartPage={(n) => startPages([n])} />
        </div>
      )}
    </div>
  );
}