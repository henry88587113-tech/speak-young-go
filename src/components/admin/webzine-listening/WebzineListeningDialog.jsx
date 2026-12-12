import React, { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { Info, Loader2, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import CsvImportSection from "@/components/admin/listening-textbook/CsvImportSection";
import ListeningSettingsPanel from "./ListeningSettingsPanel";
import PageTextInputPanel from "./PageTextInputPanel";
import ListeningPreview from "./ListeningPreview";
import WebzinePageEditCard from "./WebzinePageEditCard";
import { parsePageText, pagesToPageText } from "@/lib/webzineListening/pageTextParser";
import { loadWebzineListening } from "@/lib/webzineListening/loader";
import { stopSpeech } from "@/lib/webzineListening/speech";
import { assemblePagesForSave, csvPageNumbers } from "@/lib/webzineListening/pageNumbers";

// 일반 교재(웹교재) 듣기 관리 — 직접 입력 · CSV 업로드 · 페이지 편집 · 전체 저장
// 저장 위치는 WebzineListening 이며 기존 듣고 따라 말하기 데이터와 분리됩니다.
export default function WebzineListeningDialog({ open, webzine, user, onClose, onSaved }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recordId, setRecordId] = useState(null);
  const [isPublic, setIsPublic] = useState(true);
  const [speechLang, setSpeechLang] = useState("en-US");
  const [pages, setPages] = useState([]);
  const [text, setText] = useState("");
  const [textErrors, setTextErrors] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);
  const [csvName, setCsvName] = useState("");
  const [source, setSource] = useState("text");

  useEffect(() => {
    if (!open || !webzine) return;
    let alive = true;
    setLoading(true);
    setTextErrors([]);
    setCsvErrors([]);
    setCsvName("");
    setSource("text");
    loadWebzineListening(webzine.id)
      .then((record) => {
        if (!alive) return;
        const savedPages = [...(record?.pages || [])].sort((a, b) => a.page_number - b.page_number);
        setRecordId(record?.id || null);
        setIsPublic(record ? record.is_public !== false : true);
        setSpeechLang(record?.speech_lang || "en-US");
        setPages(savedPages);
        setText(savedPages.length ? pagesToPageText(savedPages) : "");
      })
      .catch(() => {
        if (alive) toast({ variant: "destructive", title: "듣기 데이터를 불러오지 못했어요" });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, webzine]);

  // 닫힐 때 재생 중인 미리 듣기 정지
  useEffect(() => {
    if (open) return;
    stopSpeech();
  }, [open]);

  const sentenceCount = useMemo(
    () => pages.reduce((sum, page) => sum + (page.sentences?.length || 0), 0),
    [pages]
  );
  const errors = [...textErrors, ...csvErrors];
  const canSave = !saving && !loading && errors.length === 0 && pages.length > 0;

  // 직접 입력 → 페이지 자동 분리
  const handleTextChange = (next) => {
    setText(next);
    const parsed = parsePageText(next);
    setTextErrors(parsed.errors);
    if (parsed.errors.length === 0) {
      setPages(parsed.pages);
      setSource("직접 입력");
      setCsvErrors([]);
      setCsvName("");
    }
  };

  // CSV 업로드 → 페이지 생성 (말문클릭 형식: 패턴번호·패턴명·문장번호·영어문장·한국어뜻)
  const handleCsvParsed = (csv) => {
    if (!csv) {
      setCsvErrors([]);
      setCsvName("");
      return;
    }
    setCsvName(csv.fileName || "");
    setCsvErrors(csv.errors || []);
    if ((csv.errors || []).length === 0) {
      setPages(csv.pages || []);
      setTextErrors([]);
      setText("");
      setSource("CSV 업로드");
    }
  };

  const updatePage = (index, next) =>
    setPages((prev) => prev.map((page, i) => (i === index ? next : page)));
  const removePage = (index) => setPages((prev) => prev.filter((_, i) => i !== index));

  const handleSave = async () => {
    if (!canSave) return;
    // 입력한 실제 PAGE 번호를 그대로 저장한다 (1..N 재부여 금지 · 빈 페이지는 제외)
    const { pages: normalized, duplicateNumbers } = assemblePagesForSave(pages);

    if (duplicateNumbers.length > 0) {
      toast({
        variant: "destructive",
        title: "PAGE 번호가 중복되었습니다",
        description: `PAGE ${duplicateNumbers.join(", ")} — 페이지마다 다른 번호를 사용해 주세요.`,
      });
      return;
    }

    if (normalized.length === 0) {
      toast({ variant: "destructive", title: "저장할 문장이 없습니다" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        webzine_id: webzine.id,
        webzine_title: webzine.title || "",
        is_public: isPublic,
        speech_lang: speechLang,
        pages: normalized,
        page_count: normalized.length,
        sentence_count: normalized.reduce((sum, page) => sum + page.sentences.length, 0),
        source_csv_name: csvName || "",
      };
      if (recordId) await base44.entities.WebzineListening.update(recordId, payload);
      else
        await base44.entities.WebzineListening.create({
          ...payload,
          created_by: user?.id || "",
        });
      stopSpeech();
      toast({
        title: "듣기 전체 저장 완료",
        description: `${payload.page_count}페이지 · ${payload.sentence_count}문장이 등록되었습니다.`,
      });
      if (onSaved) onSaved();
      onClose();
    } catch (e) {
      const status = e?.status || e?.response?.status;
      toast({
        variant: "destructive",
        title: "저장 실패",
        description: status ? `[${status}] 잠시 후 다시 시도해주세요.` : "잠시 후 다시 시도해주세요.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>듣기 관리 — {webzine?.title}</DialogTitle>
        </DialogHeader>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-700">
            이 교재 전용 페이지별 듣기 데이터입니다. 직접 입력하거나 CSV를 올린 뒤 문장을 다듬고{" "}
            <strong>전체 저장</strong>을 누르면 학생 듣기 화면에 반영됩니다.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" /> 듣기 데이터를 불러오는 중...
          </div>
        ) : (
          <>
            <ListeningSettingsPanel
              isPublic={isPublic}
              setIsPublic={setIsPublic}
              speechLang={speechLang}
              setSpeechLang={setSpeechLang}
            />

            <PageTextInputPanel text={text} onChange={handleTextChange} />

            <CsvImportSection onParsed={handleCsvParsed} mapPages={csvPageNumbers} />

            <ListeningPreview pages={pages} errors={errors} sourceLabel={pages.length ? source : ""} />

            {pages.length > 0 && (
              <div>
                <p className="text-sm font-bold text-primary mb-2">
                  페이지 편집 — {pages.length}페이지 · {sentenceCount}문장
                </p>
                <div className="space-y-2.5">
                  {pages.map((page, index) => (
                    <WebzinePageEditCard
                      key={index}
                      page={page}
                      speechLang={speechLang}
                      onChange={(next) => updatePage(index, next)}
                      onRemove={() => removePage(index)}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button className="rounded-xl gap-2" onClick={handleSave} disabled={!canSave}>
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
            ) : (
              <><Save className="w-4 h-4" /> 전체 저장 ({pages.length}페이지 · {sentenceCount}문장)</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}