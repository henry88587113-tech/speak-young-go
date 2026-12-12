import React, { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { getRouteQuery } from '@/lib/routeQuery';
import { Link } from "react-router-dom";
import { Headphones, Plus, AlertCircle, ListChecks, Loader2, ArrowLeft } from "lucide-react";
import FileUploader from "@/components/listen-repeat/FileUploader";
import OfficialPlaylistGroupedList from "@/components/listen-repeat/OfficialPlaylistGroupedList";
import { loadListeningTextbook, buildGroups } from "@/lib/listeningTextbook/textbookLoader";
import SentenceCard from "@/components/listen-repeat/SentenceCard";
import PlaybackControls from "@/components/listen-repeat/PlaybackControls";
import RawOcrPanel from "@/components/listen-repeat/RawOcrPanel";
import { useListenRepeatTTS } from "@/hooks/useListenRepeatTTS";
import { extractFiles } from "@/lib/listenRepeat/extractor";
import { cleanSentences } from "@/lib/listenRepeat/sentenceCleaner";
import { createListenRepeatTracker } from "@/lib/listenRepeat/tracker";
import { useAuth } from "@/lib/AuthContext";
import { createTextbookTracker, CONTENT_TYPES } from "@/lib/textbookTracking";

// 🎧 듣고 따라 말하기 — 브라우저 전용, 서버 저장/DB/유료 API 사용 없음
// 영고 기존 게임·TTS·학습로직과 완전히 독립된 단일 페이지
export default function ListenAndRepeat() {
  const [sentences, setSentences] = useState([]);
  const [rawOcr, setRawOcr] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [repeat, setRepeat] = useState(3);
  const [rate, setRate] = useState(1);
  const [gap, setGap] = useState(3000);
  const [infinite, setInfinite] = useState(false);

  const trackerRef = useRef(null);
  const bookTrackerRef = useRef(null);
  const { user } = useAuth();
  // 학습이력 tracker hook 연결 — 재생 lifecycle에만 최소 연결 (TTS core 미변경)
  const tts = useListenRepeatTTS({
    onPlayingChange: (isPlaying, reason) => {
      if (isPlaying) trackerRef.current?.startPlayback();
      else trackerRef.current?.stopPlayback(reason);
    },
    onSentencePlayed: (_index, ref) => {
      trackerRef.current?.addSentencePlay(ref);
      // 공식 교재는 어느 쪽 문장을 들었는지 함께 남긴다 (교재 공부 이력)
      if (isOfficial && ref != null) {
        const page = Number(String(ref).split(":")[0]);
        if (Number.isFinite(page) && page > 0) bookTrackerRef.current?.openPage(page);
      }
    },
  });

  // 공식 교재 mode (?mode=official&bookId=...&pages=1,2,3)
  // DB에 저장된 문장을 그대로 사용하며 OCR을 호출하지 않습니다.
  const urlParams = getRouteQuery();
  const bookId = urlParams.get("bookId");
  const pagesParam = urlParams.get("pages") || "";
  const isOfficial = urlParams.get("mode") === "official" && !!bookId;

  const [book, setBook] = useState(null);
  const [officialLoading, setOfficialLoading] = useState(isOfficial);
  const [officialError, setOfficialError] = useState(false);

  useEffect(() => {
    if (!isOfficial) return;
    let alive = true;
    setOfficialLoading(true);
    setOfficialError(false);
    loadListeningTextbook(bookId)
      .then((data) => {
        if (alive) setBook(data);
      })
      .catch(() => {
        if (alive) setOfficialError(true);
      })
      .finally(() => {
        if (alive) setOfficialLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isOfficial, bookId]);

  const officialPages = useMemo(
    () => [...(book?.pages || [])].sort((a, b) => a.page_number - b.page_number),
    [book]
  );

  const officialPageNumbers = useMemo(() => {
    const raw = pagesParam.split(",").map((v) => Number(v.trim()));
    const picked = raw.filter(
      (n) => Number.isInteger(n) && officialPages.some((p) => p.page_number === n)
    );
    return picked.length ? picked : officialPages.map((p) => p.page_number);
  }, [officialPages, pagesParam]);

  const { groups, playlist } = useMemo(
    () => buildGroups(officialPages, officialPageNumbers),
    [officialPages, officialPageNumbers]
  );

  // SET 빠른 학습으로 시작한 경우 (?sets=1,2)
  const setParam = urlParams.get("sets") || "";
  const setNumbers = useMemo(
    () =>
      setParam
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
    [setParam]
  );

  // 고유 문장 ref — 영어문장 문자열이 아니라 PAGE/Sentence ID(예: 1:3) 사용
  const playlistRefs = useMemo(
    () => groups.flatMap((g) => g.sentences.map((s) => `${g.page.page_number}:${s.order}`)),
    [groups]
  );

  // 첫 실제 TTS 재생 시 Session 시작 · 30초 checkpoint · pause/stop/종료 시 저장
  useEffect(() => {
    if (isOfficial && !book) return;
    trackerRef.current = createListenRepeatTracker({
      sourceType: isOfficial ? "official_book" : "personal_upload",
      bookId: isOfficial ? bookId : "",
      bookTitle: isOfficial ? book?.title || "" : "",
      pageNumbers: isOfficial ? officialPageNumbers : [],
      setNumbers: isOfficial ? setNumbers : [],
      repeat,
      rate,
      sourceCount: isOfficial ? playlist.length : sentences.length,
    });
    return () => {
      trackerRef.current?.end();
      trackerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOfficial, book, bookId, officialPageNumbers, setNumbers, playlist.length]);

  // 교재 공부 이력 — 공식 듣기교재를 연 동안의 쪽·시간을 기록한다.
  useEffect(() => {
    if (!isOfficial || !book || !user?.id) return;
    const pages = Array.isArray(book.pages) ? book.pages : [];
    bookTrackerRef.current = createTextbookTracker({
      userId: user.id,
      userName: user.full_name || user.display_name || "",
      contentType: CONTENT_TYPES.listening,
      contentId: bookId,
      title: book.title || book.book_title || bookId,
      level: book.level || "",
      totalPages: pages.length,
    });
    const onVis = () => {
      if (document.hidden) bookTrackerRef.current?.pause();
      else bookTrackerRef.current?.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      bookTrackerRef.current?.finish();
      bookTrackerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOfficial, book, bookId, user?.id]);

  // 반복 횟수 / 재생 속도는 세션 중 변경도 반영
  useEffect(() => {
    trackerRef.current?.setSettings({ repeat, rate });
  }, [repeat, rate]);

  // 개인 업로드는 추출 문장 수만 통계로 반영 (원문·파일명 전송 없음)
  useEffect(() => {
    if (!isOfficial) trackerRef.current?.setSourceCount(sentences.length);
  }, [isOfficial, sentences.length]);

  // 탭 종료/이동 시 마지막 저장
  useEffect(() => {
    const handleHide = () => {
      trackerRef.current?.end();
    };
    window.addEventListener("pagehide", handleHide);
    return () => window.removeEventListener("pagehide", handleHide);
  }, []);

  const handleError = (code) => {
    const map = {
      UNSUPPORTED: "지원하지 않는 파일 형식이에요.",
      PDF_PAGE_LIMIT: "PDF는 파일당 최대 2페이지까지 사용할 수 있어요.",
      IMAGE_LOAD_FAIL: "문장을 읽는 중 문제가 발생했어요. 다른 이미지로 다시 시도해 주세요.",
    };
    setError(map[code] || "문장을 읽는 중 문제가 발생했어요. 다른 이미지로 다시 시도해 주세요.");
  };

  const handleFiles = useCallback(async (files) => {
    if (!files || !files.length) return;
    setProcessing(true);
    setError("");
    setNotice("");
    try {
      const { raw, sentences: cleaned, errors } = await extractFiles(files, (msg) =>
        setNotice(msg)
      );
      setRawOcr(raw);
      setSentences(cleaned);
      if (errors.length === files.length && cleaned.length === 0) {
        handleError(errors[0]?.message);
      } else if (cleaned.length === 0) {
        setError("이 페이지에서 영어 학습 문장을 찾지 못했어요.");
      } else {
        setNotice(`영어 학습 문장 ${cleaned.length}개를 찾았어요.`);
      }
    } catch (e) {
      handleError(e.message);
    } finally {
      setProcessing(false);
    }
  }, []);

  const handlePlayAll = () => {
    if (!sentences.length) return;
    // 개인 업로드 — index 기반 ref만 전송 (영어문장 원문 key 사용 안 함)
    tts.play(
      sentences,
      { repeat, rate, gap, infinite },
      sentences.map((_, i) => `p${i + 1}`)
    );
  };

  const handleListenOne = (sentence, ref) => {
    tts.playSingle(sentence, rate, ref);
  };

  const handleEdit = (idx, next) => {
    setSentences((prev) => prev.map((s, i) => (i === idx ? next : s)));
  };

  const handleDelete = (idx) => {
    setSentences((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      // 재생 중이던 문장이 삭제되면 정지하여 꼬임 방지
      if (tts.currentIndex === idx) tts.stop();
      else if (tts.currentIndex > idx && tts.status !== "idle") {
        // 인덱스 밀림 방지용: 간단히 정지
        tts.stop();
      }
      return next;
    });
  };

  const handleAdd = () => {
    setSentences((prev) => [...prev, ""]);
  };

  const handleSaveNew = (idx, value) => {
    const trimmed = value.trim();
    if (!trimmed) {
      // 빈 문장 저장 금지 — 추가된 빈 줄은 제거
      setSentences((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    setSentences((prev) => prev.map((s, i) => (i === idx ? trimmed : s)));
  };

  const handleOfficialPlayAll = () => {
    if (playlist.length) tts.play(playlist, { repeat, rate, gap, infinite }, playlistRefs);
  };

  const handleRemake = (rawText) => {
    const cleaned = cleanSentences(rawText);
    setSentences(cleaned);
    setNotice(
      cleaned.length
        ? `영어 학습 문장 ${cleaned.length}개를 찾았어요.`
        : "이 페이지에서 영어 학습 문장을 찾지 못했어요."
    );
    tts.stop();
  };

  // 공식 교재 학습 화면 — 개인 업로드(FilePicker/OCR) 미표시, DB 문장 직접 로딩
  if (isOfficial) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Link
          to={`/listening-textbook/${bookId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> 교재 상세
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg flex-shrink-0">
            <Headphones className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-black text-primary break-words">
              {book?.title || "공식 교재"}
            </h1>
            <p className="text-sm text-muted-foreground">
              선택한 {officialPageNumbers.length}개 페이지 · {playlist.length}문장을 들으며 따라 말해요.
            </p>
          </div>
        </div>

        {officialLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mb-3" />
            <p>교재 문장을 불러오는 중...</p>
          </div>
        ) : officialError || !book ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
            <p className="text-lg font-semibold text-primary mb-2">교재 문장을 불러오지 못했어요</p>
            <Link
              to="/listening-textbooks"
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-bold hover:bg-muted transition-colors"
            >
              교재 목록으로
            </Link>
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">학습할 문장이 없습니다.</p>
        ) : (
          <>
            <PlaybackControls
              status={tts.status}
              repeat={repeat}
              setRepeat={setRepeat}
              rate={rate}
              setRate={setRate}
              gap={gap}
              setGap={setGap}
              infinite={infinite}
              setInfinite={setInfinite}
              onPlayAll={handleOfficialPlayAll}
              onPause={tts.pause}
              onResume={tts.resume}
              onStop={tts.stop}
              disabled={playlist.length === 0}
            />

            <div className="mt-6">
              <OfficialPlaylistGroupedList
                groups={groups}
                isPlaying={tts.status !== "idle"}
                currentIndex={tts.currentIndex}
                onListen={handleListenOne}
              />
            </div>
          </>
        )}

        {!tts.isSupported && (
          <p className="mt-6 text-sm text-muted-foreground text-center">
            이 브라우저에서는 음성 재생을 지원하지 않을 수 있어요.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* 헤더 */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg">
          <Headphones className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">🎧 듣고 따라 말하기</h1>
          <p className="text-sm text-muted-foreground">
            사진이나 PDF를 올리고, 영어 문장을 반복해서 들으며 따라 말해 보세요.
          </p>
        </div>
      </div>

      {/* 업로드 */}
      <FileUploader onFiles={handleFiles} processing={processing} />

      {/* 에러 */}
      {error && (
        <div className="mt-4 flex items-start gap-2 p-4 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* 처리 중 진행 상태 */}
      {processing && notice && (
        <p className="mt-4 flex items-center gap-2 text-sm font-bold text-primary">
          <Loader2 className="w-4 h-4 animate-spin" /> {notice}
        </p>
      )}

      {/* 처리 중 / 빈 상태 이후 본문 */}
      {sentences.length > 0 && (
        <>
          {notice && (
            <p className="mt-6 flex items-center gap-2 text-sm font-bold text-secondary">
              <ListChecks className="w-4 h-4" /> {notice}
            </p>
          )}

          {/* 재생 컨트롤 */}
          <div className="mt-4">
            <PlaybackControls
              status={tts.status}
              repeat={repeat}
              setRepeat={setRepeat}
              rate={rate}
              setRate={setRate}
              gap={gap}
              setGap={setGap}
              infinite={infinite}
              setInfinite={setInfinite}
              onPlayAll={handlePlayAll}
              onPause={tts.pause}
              onResume={tts.resume}
              onStop={tts.stop}
              disabled={sentences.length === 0}
            />
          </div>

          {/* 문장 목록 */}
          <div className="mt-5 space-y-3">
            {sentences.map((s, i) => (
              <SentenceCard
                key={i}
                index={i}
                sentence={s}
                isActive={tts.status !== "idle" && tts.currentIndex === i}
                onListen={(text) => handleListenOne(text, `p${i + 1}`)}
                onEdit={(next) => (s === "" ? handleSaveNew(i, next) : handleEdit(i, next))}
                onDelete={() => handleDelete(i)}
              />
            ))}
          </div>

          {/* 문장 추가 */}
          <button
            onClick={handleAdd}
            className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-2xl border-2 border-dashed border-border text-muted-foreground font-bold hover:border-primary/40 hover:text-primary transition-colors"
          >
            <Plus className="w-4 h-4" /> 문장 추가
          </button>

          {/* 원문 OCR (접기) */}
          <div className="mt-6">
            <RawOcrPanel rawOcr={rawOcr} onRemake={handleRemake} />
          </div>
        </>
      )}

      {/* TTS 미지원 안내 */}
      {!tts.isSupported && (
        <p className="mt-4 text-sm text-muted-foreground text-center">
          이 브라우저에서는 음성 재생을 지원하지 않을 수 있어요.
        </p>
      )}
    </div>
  );
}