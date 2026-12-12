import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink } from "lucide-react";
import { parseHeyzineUrl } from "@/lib/heyzineValidator";

/**
 * 공개 샘플 교재 내부 뷰어 다이얼로그.
 * 검증된 Heyzine flipbook URL만 iframe으로 임베드.
 * oEmbed 공식 iframe 정책(allowfullscreen, allow="clipboard-write")만 사용.
 * @param {{ webzine: object, open: boolean, onOpenChange: (open: boolean) => void }} props
 */
export default function SampleViewerDialog({ webzine, open, onOpenChange }) {
  if (!webzine) return null;

  const parsed = parseHeyzineUrl(webzine.sample_url);
  if (!parsed) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[95vw] p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-4 border-b border-border shrink-0">
          <DialogTitle className="text-primary text-base sm:text-lg pr-8">
            {webzine.title || "샘플 교재"}
          </DialogTitle>
        </DialogHeader>
        <div
          className="relative w-full bg-muted/10"
          style={{ height: "70vh", minHeight: "400px" }}
        >
          <iframe
            src={parsed.flipbookUrl}
            title={webzine.title || "샘플 교재"}
            className="w-full h-full border-0"
            allowFullScreen
            allow="clipboard-write"
          />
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