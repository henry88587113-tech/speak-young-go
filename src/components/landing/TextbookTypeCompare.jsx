import React, { useEffect, useState } from "react";
import { BookOpen, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { resolveWebzineCover } from "@/lib/textbookCover";
import {
  loadPublicListeningTextbooks,
  resolveTextbookCover,
  countPages,
  countSentences,
} from "@/lib/listeningTextbook/textbookLoader";
import TextbookTypeCard from "./TextbookTypeCard";
import { useI18n } from "@/lib/i18n";

const toArray = (res) => (Array.isArray(res) ? res : res?.items || []);

// 두 학습 유형(일반 영어 교재 / 듣고 따라 말하기 교재) 구분 카드
// 공개된 실제 교재 1권의 표지·정보만 사용하며, 등록 교재가 없으면 기본 표지만 표시합니다.
export default function TextbookTypeCompare() {
  const { t, tk } = useI18n();
  const [webzine, setWebzine] = useState(null);
  const [listening, setListening] = useState(null);
  const [coverErrors, setCoverErrors] = useState({});

  useEffect(() => {
    let alive = true;
    base44.entities.Webzine.list("sort_order", 100).then((res) => {
      if (!alive) return;
      const published = toArray(res).filter((w) => w.is_published === true && w.is_deleted !== true);
      setWebzine(published[0] || null);
    });
    // 랜딩 대표 카드는 서버 교재만 사용 — 구버전 이식 11권 JSON(251KB)은 듣기교재 목록에서만 지연 로딩
    loadPublicListeningTextbooks({ includeLegacy: false }).then((books) => {
      if (alive) setListening(books[0] || null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const webzineMeta = [
    [webzine?.level, webzine?.sublevel].filter(Boolean).join(" · "),
    webzine?.total_pages ? t("type.pages", { n: webzine.total_pages }) : "",
  ].filter(Boolean);

  const listeningMeta = [
    listening ? t("type.pages", { n: countPages(listening) }) : "",
    countSentences(listening) > 0 ? t("type.sentences", { n: countSentences(listening) }) : "",
  ].filter(Boolean);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 mb-12">
      <TextbookTypeCard
        to="/webzine"
        typeLabel={t("type.webzineLabel")}
        title={tk(webzine?.title) || t("type.webzineFallbackTitle")}
        description={t("type.webzineDesc")}
        coverSrc={coverErrors.webzine ? null : resolveWebzineCover(webzine)}
        meta={webzineMeta}
        buttonLabel={t("type.webzineBtn")}
        icon={BookOpen}
        onCoverError={() => setCoverErrors((prev) => ({ ...prev, webzine: true }))}
      />
      <TextbookTypeCard
        to="/listening-textbooks"
        typeLabel={t("type.listenLabel")}
        title={tk(listening?.title) || t("type.listenFallbackTitle")}
        description={t("type.listenDesc")}
        coverSrc={coverErrors.listening ? null : resolveTextbookCover(listening)}
        meta={listeningMeta}
        buttonLabel={t("type.listenBtn")}
        icon={Headphones}
        onCoverError={() => setCoverErrors((prev) => ({ ...prev, listening: true }))}
      />
    </div>
  );
}