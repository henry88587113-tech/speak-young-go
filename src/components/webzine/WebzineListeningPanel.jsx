import React, { useEffect, useMemo, useRef, useState } from "react";
import { Headphones, Info, Languages } from "lucide-react";
import { usablePages } from "@/lib/webzineListening/access";
import { buildGroups } from "@/lib/listeningTextbook/textbookLoader";
import { buildSentenceRefs } from "@/lib/webzineListening/refs";
import { useWebzineListeningTTS } from "@/hooks/useWebzineListeningTTS";
import { createWebzineListeningTracker } from "@/lib/webzineListening/tracker";
import PageSelectionPanel from "@/components/listening-textbook/PageSelectionPanel";
import PlaybackControls from "@/components/listen-repeat/PlaybackControls";
import OfficialPlaylistGroupedList from "@/components/listen-repeat/OfficialPlaylistGroupedList";
import WebzineListeningWaiting from "@/components/webzine-listening/WebzineListeningWaiting";

// 웹진 팝업 전용 '듣고 따라 말하기' 패널.
// - 별도 듣기 학습 화면과 동일한 훅·컴포넌트·학습이력 저장 경로를 그대로 사용합니다.
// - 교재(Heyzine) 페이지와 학습 페이지는 자동 연동되지 않습니다 → 학생이 직접 페이지를 선택합니다.
// - 반복 · 속도 · 쉬는 시간 설정값은 화면에서 조절하며 재생 시작 시점에 학습이력에 기록됩니다.
export default function WebzineListeningPanel({
  webzineId,
  webzineTitle = "",
  listening,
  // active: 음성 준비 완료 / empty: 음성 등록 대기 / private: 음성 비공개 (서버 판정값)
  state = "active",
  adminPreview = false,
  active = true,
}) {
  const [selected, setSelected] = useState(new Set());
  const [repeat, setRepeat] = useState(3);
  const [rate, setRate] = useState(1);
  const [gap, setGap] = useState(3000);
  const [infinite, setInfinite] = useState(false);

  const trackerRef = useRef(null);
  const tts = useWebzineListeningTTS("en-US", {
    onSentenceComplete: (ref) => trackerRef.current?.onSentenceComplete(ref),
    onPlaybackStart: () => trackerRef.current?.onPlaybackStart(),
    onPlaybackStop: () => trackerRef.current?.onPlaybackStop(),
  });

  const pages = useMemo(() => usablePages(listening), [listening]);

  // 교재별 음성 언어 적용 + 학습이력 세션 준비 (관리자 권한 필요 미리보기는 저장 제외)
  useEffect(() => {
    if (listening) tts.setLang(listening.speech_lang || "en-US");
    // 학습이력 tracker는 음성이 준비된 상태에서만 만든다 (대기·비공개 상태에서는 저장 경로 없음)
    trackerRef.current =
      state === "active"
        ? createWebzineListeningTracker({ webzineId, webzineTitle, adminPreview })
        : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webzineId, webzineTitle, adminPreview, listening, state]);

  // 기본 선택 — 첫 번째 학습 가능 페이지
  useEffect(() => {
    setSelected(pages.length ? new Set([pages[0].page_number]) : new Set());
  }, [pages]);

  // 팝업 종료 · 교재 변경 시 재생 정지 + 학습이력 마감 저장
  useEffect(() => {
    return () => {
      tts.stop();
      if (trackerRef.current) trackerRef.current.end();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 모바일 탭 전환 등 패널이 화면에서 벗어나면 재생 정지
  useEffect(() => {
    if (!active) tts.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const allNumbers = useMemo(() => pages.map((page) => page.page_number), [pages]);

  const selectedNumbers = useMemo(
    () => [...selected].filter((n) => allNumbers.includes(n)).sort((a, b) => a - b),
    [selected, allNumbers]
  );

  // PageSelectionPanel 버튼이 선택 전에도 동작하도록 기본은 전체 페이지
  const selection = selectedNumbers.length ? selectedNumbers : allNumbers;

  const { groups, playlist } = useMemo(() => buildGroups(pages, selection), [pages, selection]);
  const sentenceRefs = useMemo(() => buildSentenceRefs(groups), [groups]);

  const togglePage = (pageNumber) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(pageNumber)) next.delete(pageNumber);
      else next.add(pageNumber);
      return next;
    });
  };

  // 페이지 목록 재생 — 선택 상태 갱신 후 즉시 재생 (전체 페이지 연속 학습 포함)
  const playPages = (numbers) => {
    const list = numbers.filter((n) => allNumbers.includes(n)).sort((a, b) => a - b);
    if (!list.length) return;
    const built = buildGroups(pages, list);
    if (!built.playlist.length) return;
    setSelected(new Set(list));
    if (trackerRef.current) {
      trackerRef.current.setSettings({ repeat, rate, gap: Math.round(gap / 1000) });
      trackerRef.current.setSourceCount(built.playlist.length);
    }
    tts.play(built.playlist, { repeat, rate, gap, infinite }, buildSentenceRefs(built.groups));
  };

  // 음성 미등록 · 비공개 — 모듈 영역은 그대로 표시하고 재생·학습 시작만 비활성화합니다.
  if (state !== "active") return <WebzineListeningWaiting state={state} />;
  if (!pages.length) return null;

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Headphones className="w-4 h-4 text-secondary" />
        <h2 className="font-black text-primary">듣고 따라 말하기</h2>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-primary text-white text-xs font-bold">
          <Languages className="w-3 h-3" /> {tts.lang === "ko-KR" ? "한국어" : "영어"}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">
          {pages.length}페이지 · {playlistAllCount(pages)}문장
        </span>
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground rounded-xl bg-muted/60 p-3">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        교재 페이지와 학습 페이지는 자동으로 연동되지 않습니다. 교재를 보며 아래에서 학습할 페이지를 직접 선택해 주세요.
      </p>

      <PageSelectionPanel
        pages={pages}
        selected={selected}
        onToggle={togglePage}
        onStartSelected={() => playPages(selection)}
        onStartAll={() => playPages(allNumbers)}
      />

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
        onPlayAll={() => playPages(selection)}
        onPause={tts.pause}
        onResume={tts.resume}
        onStop={tts.stop}
        disabled={playlist.length === 0}
      />

      <div>
        <OfficialPlaylistGroupedList
          groups={groups}
          isPlaying={tts.status !== "idle"}
          currentIndex={tts.currentIndex}
          onListen={(english, ref) => tts.playSingle(english, rate, ref)}
        />
      </div>

      {!tts.isSupported && (
        <p className="text-xs text-muted-foreground text-center">
          이 브라우저에서는 음성 재생을 지원하지 않을 수 있어요.
        </p>
      )}
    </div>
  );
}

// 교재 전체 문장 수 (헤더 표시용)
function playlistAllCount(pages) {
  return (pages || []).reduce((sum, page) => sum + (page.sentences?.length || 0), 0);
}