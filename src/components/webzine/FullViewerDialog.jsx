import React, { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink, BookOpen, Headphones } from "lucide-react";
import { parseHeyzineUrl } from "@/lib/heyzineValidator";
import { base44 } from "@/api/base44Client";
import { loadListeningModule } from "@/lib/webzineListening/access";
import WebzineListeningPanel from "./WebzineListeningPanel";
import { useAuth } from "@/lib/AuthContext";
import { createTextbookTracker, CONTENT_TYPES } from "@/lib/textbookTracking";

// 좁은 화면(모바일) 기준 — 좌우 분할 대신 탭 전환 사용
const NARROW_QUERY = "(max-width: 1023px)";

/**
 * 무료 전체 교재 내부 뷰어 다이얼로그.
 * - 검증된 Heyzine flipbook URL만 iframe으로 임베드 (페이지 넘기기·확대·전체화면은 Heyzine 그대로)
 * - '듣고 따라 말하기' 모듈 영역은 음성 등록 여부와 무관하게 항상 붙입니다.
 *   (열람 권한 판정은 서버 getWebzineListening 'module' 액션이 담당 — 권한 없으면 모듈 미표시)
 *   음성 미등록/비공개면 모듈은 대기 상태로 표시되고 재생·학습 시작 버튼만 비활성화됩니다.
 * - 음성 데이터가 등록·공개되면 서버 판정이 active로 바뀌어 같은 화면에서 자동 활성화됩니다.
 * - 다이얼로그가 열릴 때 서버를 통해 조회수를 1회 증가 (재렌더링·재시도 중복 방지)
 */
export default function FullViewerDialog({ webzine, open, onOpenChange }) {
  const incrementedRef = useRef(false);
  const trackerRef = useRef(null);
  const { user } = useAuth();
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia(NARROW_QUERY).matches
  );
  const [view, setView] = useState("book");
  const [moduleInfo, setModuleInfo] = useState(null);

  // 좁은 화면 여부 — 레이아웃(분할/탭)과 정지 동작을 같은 기준으로 판단
  useEffect(() => {
    const mql = window.matchMedia(NARROW_QUERY);
    const onChange = () => setIsNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);

  // 다이얼로그가 열릴 때 조회수 1회 증가 (기존 동작 유지)
  useEffect(() => {
    if (!open) {
      incrementedRef.current = false;
      return;
    }
    if (open && !incrementedRef.current && webzine?.id) {
      incrementedRef.current = true;
      base44.functions.invoke('incrementWebzineViewCount', { webzineId: webzine.id })
        .catch(() => {
          incrementedRef.current = false;
        });
    }
  }, [open, webzine?.id]);

  // 듣기 모듈 상태 — 서버가 열람 권한을 검증하고 준비/대기/비공개 상태를 내려줍니다.
  // (음성 미등록·비공개면 문장 데이터는 내려오지 않습니다)
  useEffect(() => {
    if (!open || !webzine?.id) {
      setModuleInfo(null);
      return;
    }
    let alive = true;
    loadListeningModule(webzine.id).then((res) => {
      if (alive) setModuleInfo(res);
    });
    return () => {
      alive = false;
    };
  }, [open, webzine?.id]);

  // 팝업이 닫히거나 교재가 바뀌면 탭을 교재 보기로 초기화 (음성은 패널 정리 시 정지)
  useEffect(() => {
    setView("book");
  }, [open, webzine?.id]);

  // 교재 공부 이력 — Heyzine 플립북 안의 쪽은 알 수 없어 '연 시간'과 '열었다'만 기록한다.
  useEffect(() => {
    if (!open || !webzine?.id || !user?.id) return;
    trackerRef.current = createTextbookTracker({
      userId: user.id,
      userName: user.full_name || user.display_name || "",
      contentType: CONTENT_TYPES.webzine,
      contentId: webzine.id,
      title: webzine.title,
      level: webzine.level || "",
      totalPages: Number(webzine.total_pages) || 0,
    });
    trackerRef.current.openPage(1);
    const onVis = () => {
      if (document.hidden) trackerRef.current?.pause();
      else trackerRef.current?.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      trackerRef.current?.finish();
      trackerRef.current = null;
    };
  }, [open, webzine?.id, webzine?.title, webzine?.level, webzine?.total_pages, user?.id]);

  if (!webzine) return null;

  const parsed = parseHeyzineUrl(webzine.full_url);
  if (!parsed) return null;

  const showModule = moduleInfo?.visible === true;
  const split = showModule && !isNarrow;
  const bookHiddenOnMobile = showModule && isNarrow && view === "listen";

  const bodyClass = isNarrow ? "overflow-y-auto" : showModule ? "flex" : "block";
  const bodyStyle = isNarrow ? { maxHeight: "calc(92vh - 150px)" } : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[1500px] w-[96vw] p-0 gap-0 overflow-hidden max-h-[92vh]">
        <DialogHeader className="p-4 border-b border-border shrink-0">
          <DialogTitle className="text-primary text-base sm:text-lg pr-8">
            {webzine.title || "교재"}
          </DialogTitle>
        </DialogHeader>

        {/* 모바일 전용 탭 — 모듈 영역이 열려 있으면 항상 표시 */}
        {showModule && isNarrow && (
          <div className="flex border-b border-border shrink-0">
            <button
              onClick={() => setView("book")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-3 text-sm font-bold transition-colors ${
                view === "book" ? "bg-primary text-white" : "bg-muted/40 text-muted-foreground"
              }`}
            >
              <BookOpen className="w-4 h-4" /> 교재 보기
            </button>
            <button
              onClick={() => setView("listen")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-3 text-sm font-bold transition-colors ${
                view === "listen" ? "bg-secondary text-white" : "bg-muted/40 text-muted-foreground"
              }`}
            >
              <Headphones className="w-4 h-4" /> 듣고 따라 말하기
            </button>
          </div>
        )}

        <div className={bodyClass} style={bodyStyle}>
          {/* 교재 영역 — 기존 iframe 그대로 (페이지 넘기기·확대·전체화면 유지) */}
          <div
            className={`relative w-full bg-muted/10 ${
              bookHiddenOnMobile ? "hidden" : split ? "flex-1 min-w-0" : ""
            }`}
          >
            <div
              className="w-full"
              style={{ height: isNarrow ? "58vh" : "70vh", minHeight: "360px" }}
            >
              <iframe
                src={parsed.flipbookUrl}
                title={webzine.title || "교재"}
                className="w-full h-full border-0"
                allowFullScreen
                allow="clipboard-write"
              />
            </div>
          </div>

          {/* 듣고 따라 말하기 모듈 — 데스크톱은 오른쪽 분할, 모바일은 탭으로 전환 */}
          {showModule && (
            <div
              className={
                split
                  ? "w-[400px] shrink-0 border-l border-border max-h-[70vh] overflow-y-auto"
                  : view === "listen"
                  ? "block"
                  : "hidden"
              }
            >
              <WebzineListeningPanel
                webzineId={webzine.id}
                webzineTitle={webzine.title}
                listening={moduleInfo.listening}
                state={moduleInfo.state}
                adminPreview={moduleInfo.adminPreview}
                active={!isNarrow || view === "listen"}
              />
            </div>
          )}
        </div>

        <div className="p-3 border-t border-border flex justify-end shrink-0">
          <a
            href={parsed.flipbookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
          >
            <ExternalLink className="w-4 h-4" />
            새 탭에서 열기
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}