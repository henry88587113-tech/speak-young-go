import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileText, Brain, AlertCircle, CheckCircle2, Loader2, Eye } from "lucide-react";
import GameTestPanel from "@/components/admin/ai-content/GameTestPanel";

const GAME_TYPES = [
  { id: "typing", label: "⌨️ 타이핑 연습" },
  { id: "spelling", label: "🔤 스펠링 맞추기" },
  { id: "card-flip", label: "🃏 카드 뒤집기" },
  { id: "timed-quiz", label: "⏱️ 시간제한 퀴즈" },
  { id: "fill-blank", label: "📝 빈칸 채우기" },
  { id: "sentence-order", label: "📖 문장 순서" },
  { id: "pattern", label: "🔄 패턴 변환" },
  { id: "pattern-expansion", label: "📈 문장 확장" },
  { id: "image-click", label: "🖼️ 이미지 클릭" },
  { id: "shadowing", label: "🎤 따라 말하기" },
];

const LEVELS = [
  { id: "beginner", label: "초급" },
  { id: "intermediate", label: "중급" },
  { id: "advanced", label: "고급" },
];

const GRADES = [
  { id: "adult", label: "성인/일반" },
  { id: "elem34", label: "초등 3~4" },
  { id: "elem56", label: "초등 5~6" },
  { id: "middle1", label: "중학교 1" },
  { id: "middle2", label: "중학교 2" },
  { id: "middle3", label: "중학교 3" },
  { id: "high", label: "고등/수능" },
  { id: "toeic", label: "토익" },
];

export default function GeneratePanel({ onGenerated }) {
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [progressStep, setProgressStep] = useState("");
  const fileInputRef = useRef(null);

  const [settings, setSettings] = useState({
    category: "english",
    level: "beginner",
    grade: "adult",
    game_types: ["typing", "spelling", "card-flip"],
    tenses: ["present"],
    content_type: "word",
    allow_supplements: false,
    max_problems_per_game: 20,
    max_words: 20,
    extraction_test_mode: false,
    pdf_total_pages: 49,
    preview_mode: false,
  });

  const handleFileSelect = (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setFileUrl("");
      setResult(null);
      setError("");
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      // 비공개 저장소에 업로드 후 서명된 URL 생성 (AI 분석용, 1시간 유효)
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 3600 });
      setFileUrl(signed_url);
    } catch (e) {
      setError("업로드 실패: " + (e?.message || e));
    } finally {
      setUploading(false);
    }
  };

  const handleGenerate = async () => {
    if (!fileUrl) {
      setError("먼저 PDF를 업로드해주세요");
      return;
    }
    setGenerating(true);
    setError("");
    setResult(null);
    setProgressStep("PDF 분석 중...");
    try {
      const res = await base44.functions.invoke("generateAIContent", {
        file_url: fileUrl,
        pdf_name: file?.name || "",
        settings,
      });
      const data = res.data;
      if (data?.error) {
        setError("생성 실패: " + data.error);
        setProgressStep("");
      } else {
        setResult(data);
        setProgressStep("");
        if (data?.batch_id && !data.extraction_test_mode) {
          onGenerated?.(data);
        }
      }
    } catch (e) {
      const msg = e?.response?.data?.error || e?.message || String(e);
      setError("생성 실패: " + msg);
      setProgressStep("");
    } finally {
      setGenerating(false);
    }
  };

  const handlePreview = async () => {
    if (!fileUrl) {
      setError("먼저 PDF를 업로드해주세요");
      return;
    }
    setGenerating(true);
    setError("");
    setResult(null);
    setProgressStep("PDF 추출 + 문제 생성 미리보기 중...");
    try {
      const res = await base44.functions.invoke("generateAIContent", {
        file_url: fileUrl,
        pdf_name: file?.name || "",
        settings: { ...settings, preview_mode: true },
      });
      const data = res.data;
      if (data?.error) {
        setError("미리보기 실패: " + data.error);
        setProgressStep("");
      } else {
        setResult(data);
        setProgressStep("");
      }
    } catch (e) {
      const msg = e?.response?.data?.error || e?.message || String(e);
      setError("미리보기 실패: " + msg);
      setProgressStep("");
    } finally {
      setGenerating(false);
    }
  };

  const toggleGameType = (id) => {
    setSettings(s => ({
      ...s,
      game_types: s.game_types.includes(id)
        ? s.game_types.filter(g => g !== id)
        : [...s.game_types, id],
    }));
  };

  const toggleTense = (id) => {
    setSettings(s => ({
      ...s,
      tenses: s.tenses.includes(id)
        ? s.tenses.filter(t => t !== id)
        : [...s.tenses, id],
    }));
  };

  return (
    <div className="space-y-6">
      {/* 게임 직접 테스트 (관리자 전용) */}
      <GameTestPanel />

      {/* PDF 업로드 */}
      <Card className="p-6">
        <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5" /> 1단계: PDF 교재 업로드
        </h3>
        <div className="space-y-3">
          <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={handleFileSelect} />
          <div className="flex gap-3 items-center flex-wrap">
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading || generating} className="rounded-xl gap-2">
              <Upload className="w-4 h-4" /> PDF 선택
            </Button>
            {file && <span className="text-sm text-muted-foreground truncate max-w-xs">{file.name}</span>}
            {file && !fileUrl && (
              <Button onClick={handleUpload} disabled={uploading} className="rounded-xl gap-2">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "업로드 중..." : "업로드"}
              </Button>
            )}
          </div>
          {fileUrl && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="w-4 h-4" /> 업로드 완료 — AI 분석 준비됨
            </div>
          )}
        </div>
      </Card>

      {/* 설정 */}
      <Card className="p-6">
        <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
          <Brain className="w-5 h-5" /> 2단계: 문제 생성 설정
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">카테고리</label>
              <Select value={settings.category} onValueChange={v => setSettings(s => ({ ...s, category: v }))}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">🌍 영어교재 (일반)</SelectItem>
                  <SelectItem value="school">🏫 학교교재</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">난이도</label>
              <Select value={settings.level} onValueChange={v => setSettings(s => ({ ...s, level: v }))}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LEVELS.map(l => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">학년</label>
              <Select value={settings.grade} onValueChange={v => setSettings(s => ({ ...s, grade: v }))}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {GRADES.map(g => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">콘텐츠 유형</label>
              <Select value={settings.content_type} onValueChange={v => setSettings(s => ({ ...s, content_type: v }))}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="word">단어 중심</SelectItem>
                  <SelectItem value="sentence">문장 중심</SelectItem>
                  <SelectItem value="both">단어+문장</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-2 block">적용할 게임 다중 선택</label>
            <div className="flex flex-wrap gap-2">
              {GAME_TYPES.map(g => (
                <button
                  key={g.id}
                  onClick={() => toggleGameType(g.id)}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                    settings.game_types.includes(g.id)
                      ? "bg-primary text-white border-primary"
                      : "border-border text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-2 block">시제 선택</label>
            <div className="flex gap-2">
              {[
                { id: "present", label: "현재형" },
                { id: "past", label: "과거형" },
                { id: "future", label: "미래 표현" },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => toggleTense(t.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                    settings.tenses.includes(t.id)
                      ? "bg-primary text-white border-primary"
                      : "border-border text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">게임당 최대 문제 수</label>
              <Input
                type="number"
                value={settings.max_problems_per_game}
                onChange={e => setSettings(s => ({ ...s, max_problems_per_game: parseInt(e.target.value) || 20 }))}
                className="rounded-xl"
                min="1"
                max="50"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">최대 추출 단어 수</label>
              <Input
                type="number"
                value={settings.max_words}
                onChange={e => setSettings(s => ({ ...s, max_words: parseInt(e.target.value) || 20 }))}
                className="rounded-xl"
                min="1"
                max="100"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.allow_supplements}
                  onChange={e => setSettings(s => ({ ...s, allow_supplements: e.target.checked }))}
                  className="w-4 h-4"
                />
                보충 예문 생성 허용
              </label>
            </div>
          </div>

          {/* 추출 테스트 모드 (기본 OFF) */}
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 space-y-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-amber-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.extraction_test_mode}
                onChange={e => setSettings(s => ({ ...s, extraction_test_mode: e.target.checked }))}
                className="w-4 h-4"
              />
              🔬 추출 테스트 모드 (초안 저장 없음)
            </label>
            <p className="text-xs text-amber-600">
              ON: 신규 5배치 병렬 추출 모듈 사용, 추출 결과만 반환 (초안 생성·저장 안 함, 기존 데이터 영향 없음)<br/>
              OFF: 기존 단일 호출 추출 (현재 운영 모드)
            </p>
            {settings.extraction_test_mode && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">PDF 전체 페이지 수</label>
                <Input
                  type="number"
                  value={settings.pdf_total_pages}
                  onChange={e => setSettings(s => ({ ...s, pdf_total_pages: parseInt(e.target.value) || 49 }))}
                  className="rounded-xl"
                  min="1"
                  max="200"
                />
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 생성 버튼 */}
      <div className="flex items-center gap-4 flex-wrap">
        <Button
          onClick={handleGenerate}
          disabled={!fileUrl || generating}
          className="rounded-xl bg-primary text-white gap-2 px-8"
        >
          {generating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Brain className="w-5 h-5" />}
          {generating ? (progressStep || "AI 분석 중... (1-3분 소요)") : "AI 문제 생성"}
        </Button>
        <Button
          onClick={handlePreview}
          disabled={!fileUrl || generating}
          variant="outline"
          className="rounded-xl gap-2 px-8 border-blue-300 text-blue-700 hover:bg-blue-50"
        >
          {generating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Eye className="w-5 h-5" />}
          {generating ? (progressStep || "미리보기 생성 중...") : "문제 생성 미리보기"}
        </Button>
        {generating && (
          <div className="flex items-center gap-2 text-sm text-primary">
            <Loader2 className="w-4 h-4 animate-spin" /> {progressStep || "처리 중..."}
          </div>
        )}
        {error && (
          <div className="flex items-start gap-2 text-sm text-red-500 max-w-full">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> <span className="break-all">{error}</span>
          </div>
        )}
      </div>

      {/* 추출 테스트 모드 결과 */}
      {result?.extraction_test_mode && (
        <Card className="p-6 bg-amber-50 border-amber-200">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-amber-700">추출 테스트 완료 (초안 저장 없음)</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div><span className="text-muted-foreground">추출 항목:</span> <span className="font-bold text-primary">{result.extracted_words_count}개</span></div>
            <div><span className="text-muted-foreground">고유 동사:</span> <span className="font-bold text-primary">{result.unique_verbs_count}개</span></div>
            <div><span className="text-muted-foreground">학습 페이지:</span> <span className="font-bold text-primary">{result.pages_with_verbs_count}페이지</span></div>
            <div><span className="text-muted-foreground">중복 동사:</span> <span className="font-bold text-primary">{result.duplicate_count}개</span></div>
          </div>
          {result.stats && (
            <div className="mt-3 text-xs text-muted-foreground">
              소요: {(result.stats.elapsed_ms / 1000).toFixed(1)}초 · AI 호출: {result.stats.ai_calls}회 · 배치: {result.stats.batch_count}개
            </div>
          )}
          {result.per_page_counts && Object.keys(result.per_page_counts).length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-muted-foreground mb-1">페이지별 항목 수:</p>
              <div className="flex flex-wrap gap-1">
                {Object.entries(result.per_page_counts).map(([page, count]) => (
                  <span key={page} className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                    {page}: {count}개
                  </span>
                ))}
              </div>
            </div>
          )}
          {result.duplicates?.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-muted-foreground mb-1">재등장 동사 ({result.duplicates.length}개):</p>
              <div className="flex flex-wrap gap-1">
                {result.duplicates.slice(0, 10).map(d => (
                  <span key={d.verb} className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    {d.verb} ({d.pages.join(', ')})
                  </span>
                ))}
                {result.duplicates.length > 10 && <span className="text-xs text-muted-foreground">외 {result.duplicates.length - 10}개</span>}
              </div>
            </div>
          )}
          {result.failed_batch_ranges?.length > 0 && (
            <div className="mt-3 flex items-center gap-2 text-sm text-red-600">
              <AlertCircle className="w-4 h-4" /> 실패한 배치: {result.failed_batch_ranges.join(', ')}
            </div>
          )}
          {result.unreadable_pages?.length > 0 && (
            <div className="mt-3 flex items-center gap-2 text-sm text-amber-600">
              <AlertCircle className="w-4 h-4" /> 판독 불가 페이지: {result.unreadable_pages.map(p => p.page).join(', ')}
            </div>
          )}
          <p className="mt-3 text-sm text-amber-700 font-semibold">→ 초안 저장 없음, 기존 1,528개 초안 영향 없음</p>
        </Card>
      )}

      {/* 문제 생성 미리보기 결과 */}
      {result?.preview_mode && (
        <Card className="p-6 bg-blue-50 border-blue-200">
          <div className="flex items-center gap-2 mb-3">
            <Eye className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-blue-700">문제 생성 미리보기 (저장 없음)</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm mb-4">
            <div><span className="text-muted-foreground">추출 항목:</span> <span className="font-bold text-primary">{result.extracted_words_count}개</span></div>
            <div><span className="text-muted-foreground">고유 동사:</span> <span className="font-bold text-primary">{result.unique_verbs_count}개</span></div>
            <div><span className="text-muted-foreground">기존 중복:</span> <span className="font-bold text-red-600">{result.duplicates_against_existing}개</span></div>
            <div><span className="text-muted-foreground">검사된 기존 초안:</span> <span className="font-bold text-primary">{result.existing_drafts_checked}개</span></div>
          </div>
          {result.summary && Object.keys(result.summary).length > 0 && (
            <div className="space-y-2 mb-4">
              <p className="text-xs text-muted-foreground mb-1">게임별 생성 요약 (검수 분류: A=통과 B=수정권장 C=정답오류 D=보기부족 E=동의어대조):</p>
              {Object.entries(result.summary).map(([gt, s]) => (
                <div key={gt} className="flex items-center gap-2 text-sm flex-wrap">
                  <span className="font-semibold min-w-[100px]">{GAME_TYPES.find(g => g.id === gt)?.label || gt}</span>
                  <span className="px-2 py-0.5 rounded-full bg-muted text-xs">전체 {s.total}</span>
                  <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs">통과 {s.passed}</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs">보류 {s.pending}</span>
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs">제외 {s.excluded}</span>
                  {s.byCategory && (
                    <span className="text-xs text-muted-foreground ml-1">
                      (A:{s.byCategory.A} B:{s.byCategory.B} C:{s.byCategory.C} D:{s.byCategory.D} E:{s.byCategory.E})
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          {result.synonym_koreans && result.synonym_koreans.length > 0 && (
            <div className="mb-4 p-3 rounded-lg bg-purple-50 border border-purple-200">
              <p className="text-xs font-semibold text-purple-700 mb-1">동의어 충돌 감지 ({result.synonym_koreans.length}개):</p>
              <div className="flex flex-wrap gap-1">
                {result.synonym_koreans.map(ko => (
                  <span key={ko} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{ko}</span>
                ))}
              </div>
              <p className="text-xs text-purple-600 mt-1">→ 같은 한국어 뜻에 여러 영어 단어가 매핑됨. 원본 교재 대조 필요.</p>
            </div>
          )}
          {result.uncertain_readings && result.uncertain_readings.length > 0 && (
            <div className="mb-4 flex items-center gap-2 text-sm text-amber-600">
              <AlertCircle className="w-4 h-4" /> 불확실 판독: {result.uncertain_readings.length}건 — 해당 페이지 문제는 자동 보류
            </div>
          )}
          {result.per_game_errors && Object.keys(result.per_game_errors).length > 0 && (
            <div className="mb-4 text-sm text-red-600">
              <p className="font-semibold">실패한 게임:</p>
              {Object.entries(result.per_game_errors).map(([gt, err]) => (
                <div key={gt} className="text-xs">{GAME_TYPES.find(g => g.id === gt)?.label || gt}: {String(err).substring(0, 100)}</div>
              ))}
            </div>
          )}
          {result.problems && result.problems.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-muted-foreground mb-2">생성된 문제 ({result.problems.length}개):</p>
              <div className="max-h-96 overflow-y-auto space-y-2 pr-2">
                {result.problems.map((p, i) => (
                  <div key={i} className={`p-3 rounded-lg border ${p.duplicate_of_existing ? 'border-red-200 bg-red-50' : p.validation_passed ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary text-white whitespace-nowrap">
                          {GAME_TYPES.find(g => g.id === p.game_type)?.label || p.game_type}
                        </span>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">[{p.tense}]</span>
                        <span className="text-sm truncate">{p.question} → <strong>{p.answer}</strong></span>
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">p.{p.source_page}</div>
                    </div>
                    {p.duplicate_of_existing && <div className="text-xs text-red-600 mt-1">⚠ 기존 초안과 중복 (신규 등록 후보에서 제외)</div>}
                    {!p.validation_passed && p.validation_issues?.length > 0 && (
                      <div className="text-xs text-amber-600 mt-1">검수 이슈: {p.validation_issues.join(', ')}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="mt-3 text-sm text-blue-700 font-semibold">→ 초안 저장 없음, 기존 1,528개 초안 영향 없음</p>
        </Card>
      )}

      {/* 결과 */}
      {result && !result.extraction_test_mode && !result.preview_mode && (
        <Card className="p-6 bg-green-50 border-green-200">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
            <h3 className="font-bold text-green-700">문제 생성 완료</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div><span className="text-muted-foreground">생성된 문제:</span> <span className="font-bold text-primary">{result.total_generated}개</span></div>
            <div><span className="text-muted-foreground">추출 단어:</span> <span className="font-bold text-primary">{result.extracted_words_count}개</span></div>
            <div><span className="text-muted-foreground">배치 ID:</span> <span className="font-mono text-xs">{result.batch_id?.substring(0, 8)}...</span></div>
          </div>
          {result.per_game_counts && Object.keys(result.per_game_counts).length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-muted-foreground mb-1">게임별 생성 수:</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(result.per_game_counts).map(([gt, count]) => (
                  <span key={gt} className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700">
                    {GAME_TYPES.find(g => g.id === gt)?.label || gt}: {count}개
                  </span>
                ))}
              </div>
            </div>
          )}
          {result.unreadable_pages?.length > 0 && (
            <div className="mt-3 flex items-center gap-2 text-sm text-amber-600">
              <AlertCircle className="w-4 h-4" /> 판독 불가 페이지: {result.unreadable_pages.join(', ')}
            </div>
          )}
          {result.per_game_errors && Object.keys(result.per_game_errors).length > 0 && (
            <div className="mt-3 text-sm text-red-600">
              <p className="font-semibold">실패한 게임 ({Object.keys(result.per_game_errors).length}종):</p>
              <div className="text-xs mt-1 space-y-1">
                {Object.entries(result.per_game_errors).map(([gt, err]) => (
                  <div key={gt}>{GAME_TYPES.find(g => g.id === gt)?.label || gt}: {String(err).substring(0, 100)}</div>
                ))}
              </div>
            </div>
          )}
          {result.validation_issues?.length > 0 && (
            <div className="mt-3 text-sm text-amber-600">
              <p className="font-semibold">검증 이슈 ({result.validation_issues.length}건):</p>
              <p className="text-xs">{result.validation_issues.slice(0, 5).join(' · ')}</p>
            </div>
          )}
          <p className="mt-3 text-sm text-green-700 font-semibold">→ 검수 및 등록 탭으로 이동했습니다</p>
        </Card>
      )}
    </div>
  );
}