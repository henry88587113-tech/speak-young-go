import React, { useState, useEffect, useMemo, useRef } from "react";
import { getRouteQuery } from '@/lib/routeQuery';
import { useParams, Link } from "react-router-dom";
import { Loader2, ArrowLeft, Headphones } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { loadListeningAccess, usablePages } from "@/lib/webzineListening/access";
import { buildGroups } from "@/lib/listeningTextbook/textbookLoader";
import { useWebzineListeningTTS } from "@/hooks/useWebzineListeningTTS";
import { createWebzineListeningTracker } from "@/lib/webzineListening/tracker";
import { createTextbookTracker, CONTENT_TYPES } from "@/lib/textbookTracking";
import ListeningAccessBlocked from "@/components/webzine-listening/ListeningAccessBlocked";
import ListeningPlaylist from "@/components/webzine-listening/ListeningPlaylist";

// 일반 교재 듣기 학습 화면 — 선택한 페이지(또는 전체 페이지)를 순서대로 연속 재생
// 문장별 듣기 · 반복 · 속도 · 쉬는 시간 · 일시정지/정지 · 교재별 음성 언어(en-US/ko-KR)
export default function WebzineListeningPlayer() {
  const { id } = useParams();
  const { isLoadingAuth, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [webzine, setWebzine] = useState(null);
  const [listening, setListening] = useState(null);
  const [verdict, setVerdict] = useState({ allowed: false, reason: "" });

  const [repeat, setRepeat] = useState(3);
  const [rate, setRate] = useState(1);
  const [gap, setGap] = useState(3000);
  const [infinite, setInfinite] = useState(false);

  // 3단계 학습이력 — 실제 재생 시작/정지와 재생 완료(onend)만 tracker로 전달한다
  const trackerRef = useRef(null);
  const studyRef = useRef(null);
  const tts = useWebzineListeningTTS("en-US", {
    onSentenceComplete: (ref) => {
      trackerRef.current?.onSentenceComplete(ref);
      // 교재 공부 이력 — 들은 문장의 쪽을 기록한다
      const page = Number(String(ref).split(":")[0]);
      if (Number.isFinite(page) && page > 0) studyRef.current?.openPage(page);
    },
    onPlaybackStart: () => {
      trackerRef.current?.onPlaybackStart();
      studyRef.current?.resume();
    },
    onPlaybackStop: () => {
      trackerRef.current?.onPlaybackStop();
      studyRef.current?.pause();
    },
  });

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
        // 교재별 음성 언어 설정 적용 (관리자 지정값)
        if (res.listening) tts.setLang(res.listening.speech_lang || "en-US");
        // 학습이력 세션 준비 — 관리자 '권한 필요 미리보기' 재생은 저장하지 않는다
        trackerRef.current = createWebzineListeningTracker({
          webzineId: id,
          webzineTitle: res.webzine?.title || res.listening?.webzine_title || "",
          adminPreview: res.adminPreview === true,
        });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isLoadingAuth]);

  // 화면 이탈 시 마지막 체크포인트까지 저장 (30초 주기 저장은 tracker 담당)
  useEffect(() => {
    return () => {
      if (trackerRef.current) trackerRef.current.end();
      if (studyRef.current) studyRef.current.finish();
    };
  }, []);

  const pages = useMemo(() => usablePages(listening), [listening]);

  // 교재 공부 이력 — 교재 듣기에서 들은 쪽과 시간을 기록한다.
  useEffect(() => {
    if (!webzine || !user?.id) return;
    studyRef.current = createTextbookTracker({
      userId: user.id,
      userName: user.full_name || user.display_name || "",
      contentType: CONTENT_TYPES.webzineListening,
      contentId: id,
      title: webzine.title || "",
      level: webzine.level || "",
      totalPages: pages.length,
    });
    return () => {
      if (studyRef.current) studyRef.current.finish();
      studyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webzine?.id, user?.id, pages.length]);

  // URL의 페이지 목록 → 실제 등록된 페이지만 사용, 없으면 전체 페이지
  const selectedNumbers = useMemo(() => {
    const raw = getRouteQuery().get("pages") || "";
    const picked = raw
      .split(",")
      .map((v) => Number(v.trim()))
      .filter((n) => Number.isInteger(n) && pages.some((page) => page.page_number === n));
    return picked.length ? picked : pages.map((page) => page.page_number);
  }, [pages]);

  const { groups, playlist } = useMemo(
    () => buildGroups(pages, selectedNumbers),
    [pages, selectedNumbers]
  );

  // 재생 목록 index → PAGE:문장번호 ref (완료 문장 기록용 · 영어문장 원문은 전송하지 않음)
  const sentenceRefs = useMemo(() => {
    const list = [];
    groups.forEach((group) => {
      group.sentences.forEach((sentence) => {
        list[sentence.flatIndex] = `${group.page.page_number}:${sentence.order}`;
      });
    });
    return list;
  }, [groups]);

  const handlePlayAll = () => {
    if (!playlist.length) return;
    if (trackerRef.current) {
      trackerRef.current.setSettings({ repeat, rate, gap: Math.round(gap / 1000) });
      trackerRef.current.setSourceCount(playlist.length);
    }
    tts.play(playlist, { repeat, rate, gap, infinite }, sentenceRefs);
  };

  const handleListenOne = (sentence, ref) => {
    tts.playSingle(sentence, rate, ref);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin mb-3" />
        <p>교재 문장을 불러오는 중...</p>
      </div>
    );
  }

  if (!verdict.allowed) {
    return <ListeningAccessBlocked reason={verdict.reason} />;
  }

  const pageLabel = selectedNumbers.join(", ");

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* 페이지 이동 시 기존 음성 정지 */}
      <Link
        to={`/webzine-listening/${id}`}
        onClick={() => {
          tts.stop();
          if (trackerRef.current) trackerRef.current.end();
        }}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> 교재 페이지 선택
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg flex-shrink-0">
          <Headphones className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-black text-primary break-words">
            {webzine?.title || listening?.webzine_title || "일반 교재"}
          </h1>
          <p className="text-sm text-muted-foreground">
            선택한 {selectedNumbers.length}개 페이지({pageLabel}) · {playlist.length}문장을 들으며 따라 말해요.
          </p>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">학습할 문장이 없습니다.</p>
      ) : (
        <ListeningPlaylist
          groups={groups}
          playlist={playlist}
          lang={tts.lang}
          repeat={repeat}
          setRepeat={setRepeat}
          rate={rate}
          setRate={setRate}
          gap={gap}
          setGap={setGap}
          infinite={infinite}
          setInfinite={setInfinite}
          tts={tts}
          onPlayAll={handlePlayAll}
          onPause={tts.pause}
          onResume={tts.resume}
          onStop={tts.stop}
          onListenOne={handleListenOne}
        />
      )}

      {!tts.isSupported && (
        <p className="mt-6 text-sm text-muted-foreground text-center">
          이 브라우저에서는 음성 재생을 지원하지 않을 수 있어요.
        </p>
      )}
    </div>
  );
}