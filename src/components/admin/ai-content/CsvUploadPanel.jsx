import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Download, FileText, CheckCircle2, AlertCircle, Loader2, ChevronDown } from "lucide-react";
import {
  GAME_CSV_LABELS, GAME_CSV_FORMATS, SUPPORTED_GAME_TYPES, UNSUPPORTED_GAMES,
  parseCsvToObjects, validateRow, getDedupeKey, generateCsvTemplate, downloadCsv, rowToDraft,
} from "@/lib/csvGameFormats";

export default function CsvUploadPanel({ onUploaded }) {
  const [parsedData, setParsedData] = useState(null);
  const [validationResults, setValidationResults] = useState(null);
  const [fileName, setFileName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [showUnsupported, setShowUnsupported] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setUploadResult(null);

    const text = await file.text();
    const { headers, objects } = parseCsvToObjects(text);

    if (objects.length === 0) {
      setParsedData({ headers, objects: [] });
      setValidationResults({ total: 0, valid: 0, errors: 0, duplicates: 0, rows: [] });
      return;
    }

    // 행별 검증
    const rowResults = objects.map(row => {
      const { errors } = validateRow(row);
      return { row, errors, dedupeKey: getDedupeKey(row) };
    });

    // 중복 검사
    const seenKeys = new Set();
    for (const r of rowResults) {
      if (r.errors.length === 0) {
        if (seenKeys.has(r.dedupeKey)) {
          r.errors.push("중복 문제 (같은 game_type + question + answer)");
        } else {
          seenKeys.add(r.dedupeKey);
        }
      }
    }

    const validCount = rowResults.filter(r => r.errors.length === 0).length;
    const errorCount = rowResults.filter(r => r.errors.length > 0).length;
    const dupCount = rowResults.filter(r => r.errors.some(e => e.includes("중복"))).length;

    setParsedData({ headers, objects });
    setValidationResults({ total: objects.length, valid: validCount, errors: errorCount, duplicates: dupCount, rows: rowResults });
  };

  const handleCreateDrafts = async () => {
    if (!validationResults || validationResults.valid === 0) return;

    setIsUploading(true);
    setUploadResult(null);

    try {
      const user = await base44.auth.me();
      const batchId = `csv_${Date.now()}`;
      const validRows = validationResults.rows.filter(r => r.errors.length === 0).map(r => r.row);
      const drafts = validRows.map(row => rowToDraft(row, batchId, fileName, user?.id));

      // 50개씩 배치 저장
      let createdCount = 0;
      const batchSize = 50;
      for (let i = 0; i < drafts.length; i += batchSize) {
        const batch = drafts.slice(i, i + batchSize);
        await base44.entities.AIContentDraft.bulkCreate(batch);
        createdCount += batch.length;
      }

      setUploadResult({ success: true, batchId, createdCount });
      if (onUploaded) onUploaded({ batch_id: batchId, createdCount });
    } catch (err) {
      setUploadResult({ success: false, error: err?.message || String(err) });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadTemplate = (gameType) => {
    const csv = generateCsvTemplate(gameType);
    if (csv) downloadCsv(`younggo_${gameType}_template.csv`, csv);
  };

  const handleReset = () => {
    setParsedData(null);
    setValidationResults(null);
    setFileName("");
    setUploadResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-6">
      {/* 게임별 CSV 템플릿 다운로드 */}
      <Card className="p-5">
        <h3 className="font-bold text-primary mb-1">게임별 CSV 양식 다운로드</h3>
        <p className="text-xs text-muted-foreground mb-4">각 게임에 맞는 CSV 양식을 다운로드하여 ChatGPT에서 작성하세요.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {SUPPORTED_GAME_TYPES.map(gt => (
            <Button
              key={gt}
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => handleDownloadTemplate(gt)}
            >
              <Download className="w-3.5 h-3.5 mr-1.5 shrink-0" />
              <span className="truncate">{GAME_CSV_LABELS[gt]}</span>
            </Button>
          ))}
        </div>
        <button
          onClick={() => setShowUnsupported(!showUnsupported)}
          className="mt-3 text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
        >
          <ChevronDown className={`w-3 h-3 transition-transform ${showUnsupported ? 'rotate-180' : ''}`} />
          지원되지 않는 게임 ({UNSUPPORTED_GAMES.length}종)
        </button>
        {showUnsupported && (
          <div className="mt-2 space-y-1.5 p-3 bg-muted/50 rounded-lg">
            {UNSUPPORTED_GAMES.map(g => (
              <div key={g.id} className="text-xs">
                <span className="font-semibold text-muted-foreground">{g.name}</span>
                <span className="text-muted-foreground/70 ml-2">— {g.reason}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* CSV 파일 업로드 */}
      <Card className="p-5">
        <h3 className="font-bold text-primary mb-1">CSV 파일 업로드</h3>
        <p className="text-xs text-muted-foreground mb-4">UTF-8 인코딩 CSV 파일을 선택하세요. 한글 지원됩니다.</p>

        <div className="flex items-center gap-3 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileSelect}
            className="hidden"
            id="csv-file-input"
          />
          <label htmlFor="csv-file-input">
            <Button variant="default" size="sm" asChild>
              <span><Upload className="w-4 h-4 mr-2" />파일 선택</span>
            </Button>
          </label>
          {fileName && (
            <span className="text-sm text-muted-foreground flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              {fileName}
            </span>
          )}
          {parsedData && (
            <Button variant="ghost" size="sm" onClick={handleReset}>
              초기화
            </Button>
          )}
        </div>
      </Card>

      {/* 검증 결과 요약 */}
      {validationResults && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-primary">검증 결과</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <p className="text-2xl font-black text-primary">{validationResults.total}</p>
              <p className="text-xs text-muted-foreground">전체</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <p className="text-2xl font-black text-green-600">{validationResults.valid}</p>
              <p className="text-xs text-muted-foreground">유효</p>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-lg">
              <p className="text-2xl font-black text-red-600">{validationResults.errors}</p>
              <p className="text-xs text-muted-foreground">오류</p>
            </div>
            <div className="text-center p-3 bg-amber-50 rounded-lg">
              <p className="text-2xl font-black text-amber-600">{validationResults.duplicates}</p>
              <p className="text-xs text-muted-foreground">중복</p>
            </div>
          </div>

          {validationResults.valid > 0 && !uploadResult && (
            <Button
              className="w-full mt-4"
              onClick={handleCreateDrafts}
              disabled={isUploading}
            >
              {isUploading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />초안 생성 중...</>
              ) : (
                <><CheckCircle2 className="w-4 h-4 mr-2" />검수 대기 초안 {validationResults.valid}개 생성</>
              )}
            </Button>
          )}

          {uploadResult?.success && (
            <div className="mt-4 p-3 bg-green-50 rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
              <p className="text-sm text-green-700">
                초안 {uploadResult.createdCount}개 생성 완료. 검수 탭에서 확인하세요.
              </p>
            </div>
          )}

          {uploadResult && !uploadResult.success && (
            <div className="mt-4 p-3 bg-red-50 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <p className="text-sm text-red-700">오류: {uploadResult.error}</p>
            </div>
          )}
        </Card>
      )}

      {/* 미리보기 테이블 */}
      {parsedData && validationResults && (
        <Card className="p-5">
          <h3 className="font-bold text-primary mb-3">문제 미리보기 (최대 20행)</h3>
          {validationResults.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">데이터가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 font-semibold text-muted-foreground">#</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">게임</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">문제</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">정답</th>
                    <th className="text-left p-2 font-semibold text-muted-foreground">상태</th>
                  </tr>
                </thead>
                <tbody>
                  {validationResults.rows.slice(0, 20).map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="p-2 text-muted-foreground">{r.row._rowIndex}</td>
                      <td className="p-2">
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold whitespace-nowrap">
                          {GAME_CSV_LABELS[r.row.game_type] || r.row.game_type || 'N/A'}
                        </span>
                      </td>
                      <td className="p-2 max-w-32 truncate">
                        {r.row.game_type === 'pattern-expansion'
                          ? `${r.row.step1_ko || ''} → ${r.row.step5_ko || ''}`
                          : r.row.question || r.row.step1_ko || '-'}
                      </td>
                      <td className="p-2 max-w-32 truncate">
                        {r.row.game_type === 'pattern-expansion'
                          ? `${r.row.step1_en || ''} → ${r.row.step5_en || ''}`
                          : r.row.answer || r.row.step1_en || '-'}
                      </td>
                      <td className="p-2">
                        {r.errors.length === 0 ? (
                          <span className="text-green-600 font-semibold">✓</span>
                        ) : (
                          <span className="text-red-600" title={r.errors.join(', ')}>
                            ✗ {r.errors[0]}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {validationResults.rows.length > 20 && (
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  외 {validationResults.rows.length - 20}행 더 있음
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}