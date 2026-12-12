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

const toArray = (res) => (Array.isArray(res) ? res : res?.items || []);

// 두 학습 유형(일반 영어 교재 / 듣고 따라 말하기 교재) 구분 카드
// 공개된 실제 교재 1권의 표지·정보만 사용하며, 등록 교재가 없으면 기본 표지만 표시합니다.
export default function TextbookTypeCompare() {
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
    loadPublicListeningTextbooks().then((books) => {
      if (alive) setListening(books[0] || null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const webzineMeta = [
    [webzine?.level, webzine?.sublevel].filter(Boolean).join(" · "),
    webzine?.total_pages ? `${webzine.total_pages}페이지` : "",
  ].filter(Boolean);

  const listeningMeta = [
    listening ? `${countPages(listening)}페이지` : "",
    countSentences(listening) > 0 ? `${countSentences(listening)}문장` : "",
  ].filter(Boolean);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 mb-12">
      <TextbookTypeCard
        to="/webzine"
        typeLabel="일반 영어 교재"
        title={webzine?.title || "일반 영어 웹진 교재"}
        description="PDF·Heyzine 교재를 열어 페이지를 넘기며 영어를 학습합니다."
        coverSrc={coverErrors.webzine ? null : resolveWebzineCover(webzine)}
        meta={webzineMeta}
        buttonLabel="일반 영어 교재 보기"
        icon={BookOpen}
        onCoverError={() => setCoverErrors((prev) => ({ ...prev, webzine: true }))}
      />
      <TextbookTypeCard
        to="/listening-textbooks"
        typeLabel="듣고 따라 말하기"
        title={listening?.title || "듣고 따라 말하기 교재"}
        description="페이지별 영어 문장을 듣고 반복해서 따라 말합니다."
        coverSrc={coverErrors.listening ? null : resolveTextbookCover(listening)}
        meta={listeningMeta}
        buttonLabel="듣고 따라 말하기 교재 보기"
        icon={Headphones}
        onCoverError={() => setCoverErrors((prev) => ({ ...prev, listening: true }))}
      />
    </div>
  );
}