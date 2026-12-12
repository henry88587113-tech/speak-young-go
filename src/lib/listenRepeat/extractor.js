// YG-F1D: actual OCR line positions first; recheck only missing worksheet rows.
// Browser memory only. No uploads, database operations, or paid APIs.
import Tesseract from "tesseract.js";
import { cleanSentences } from "@/lib/listenRepeat/sentenceCleaner";
import { locatedLines, learningCandidate, selectCandidates, rowNumber } from "@/lib/listenRepeat/worksheetLines";
import missingRows from "@/lib/listenRepeat/missingRows";

// pdfjs-dist 워커 — Vite ?url import
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

const MAX_PDF_PAGES = 2;
const MAX_FILES = 2;

// Keep all vertical positions and number markers; exclude the right-hand illustrations.
const TEXT_REGION = { left: 0.02, right: 0.78, top: 0, bottom: 1 };

function cropRegion(source, region) {
  const left = Math.floor(source.width * region.left);
  const top = Math.floor(source.height * region.top);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.ceil(source.width * region.right) - left);
  out.height = Math.max(1, Math.ceil(source.height * region.bottom) - top);
  out.getContext("2d").drawImage(source, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return { canvas: out, region: { ...region, left: left / source.width, top: top / source.height } };
}

async function imageToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("IMAGE_LOAD_FAIL"));
      i.src = url;
    });
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function ocrCanvasWithFallback(canvas, onProgress) {
  onProgress?.("영어 문장의 실제 위치를 찾고 있어요...");
  const worker = await Tesseract.createWorker("eng");
  try {
    await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT });
    const primary = cropRegion(canvas, TEXT_REGION);
    const { data } = await worker.recognize(primary.canvas, {}, { text: true, blocks: true });
    const lines = locatedLines(data, primary.region, canvas.width, canvas.height);
    const initial = lines.map(learningCandidate).filter(Boolean);
    // A number may be a separate OCR line next to its English sentence.
    const markers = lines.filter(line => /^\s*[(\[]?\d{1,2}[)\].:]?\s*$/.test(line.text) && rowNumber(line.text));
    for (const candidate of initial) {
      if (candidate.number || candidate.centerY == null) continue;
      const marker = markers.find(line => line.centerY != null &&
        Math.abs(line.centerY - candidate.centerY) < Math.max(line.height || 0, candidate.height || 0) * 0.8);
      if (marker) candidate.number = rowNumber(marker.text);
    }
    const primaryStages = {};
    let selected = selectCandidates(initial, primaryStages);
    const finalStages = { ...primaryStages };
    const regions = missingRows(selected, lines);
    const rescued = [];
    const rawParts = [data.text || ""];
    if (regions.length) {
      onProgress?.(`놓친 문장 위치 ${regions.length}곳을 다시 확인하고 있어요...`);
      await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK });
      for (const region of regions) {
        const crop = cropRegion(canvas, { ...TEXT_REGION, ...region });
        const { data: rescue } = await worker.recognize(crop.canvas, {}, { text: true, blocks: true });
        rawParts.push(rescue.text || "");
        const found = locatedLines(rescue, crop.region, canvas.width, canvas.height)
          .map(learningCandidate).filter(Boolean)
          .filter(candidate => candidate.centerY != null &&
            Math.abs(candidate.centerY - region.centerY) < (region.bottom - region.top) * 0.35);
        for (const candidate of found) {
          if (!candidate.number && region.number) candidate.number = region.number;
          rescued.push(candidate);
        }
      }
      // Never discard valid primary lines when a rescue finds fewer sentences.
      selected = selectCandidates([...selected, ...rescued], finalStages);
    }
    const diagnostics = {
      rawLineCount: String(data.text || "").split(/\r?\n/).filter(line => line.trim()).length,
      locatedLineCount: lines.length,
      numberedLineCount: lines.filter(line => rowNumber(line.text)).length,
      legacyCleanerCount: cleanSentences(data.text || "").length,
      acceptedPrimaryCount: initial.length,
      rejectedPrimaryCount: lines.length - initial.length,
      primaryAfterFilter: primaryStages.afterFilter,
      primaryAfterDedupe: primaryStages.afterDedupe,
      primaryAfterLimit: primaryStages.afterLimit,
      rescueRegionCount: regions.length,
      acceptedRescueCount: rescued.length,
      finalAfterFilter: finalStages.afterFilter,
      finalAfterDedupe: finalStages.afterDedupe,
      finalCount: selected.length,
    };
    console.info("[YG-F1D] OCR stages", diagnostics);
    return { raw: rawParts.filter(Boolean).join("\n"), sentences: selected.map(line => line.sentence), diagnostics };
  } finally {
    await worker.terminate();
  }
}

async function ocrImageFile(file, onProgress) {
  const canvas = await imageToCanvas(file);
  return ocrCanvasWithFallback(canvas, onProgress);
}

async function extractPdf(file, onProgress) {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new Error("PDF_PAGE_LIMIT");
  }
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  let rawAll = "";
  let allSentences = [];
  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    // 1) 텍스트 레이어 시도
    const tc = await page.getTextContent();
    const textLayer = tc.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join("");
    const engLetters = (textLayer.match(/[a-zA-Z]/g) || []).length;
    if (engLetters > 40) {
      rawAll += (rawAll ? "\n" : "") + textLayer;
      allSentences = allSentences.concat(cleanSentences(textLayer));
    } else {
      // 2) 스캔 PDF → 렌더 후 OCR fallback (row-by-row 포함)
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const result = await ocrCanvasWithFallback(canvas, onProgress);
      rawAll += (rawAll ? "\n" : "") + result.raw;
      allSentences = allSentences.concat(result.sentences);
    }
  }
  // 페이지 간 중복 제거(순서 유지)
  const seen = new Set();
  const deduped = [];
  for (const s of allSentences) {
    const k = s.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(s);
    }
  }
  return { raw: rawAll, sentences: deduped };
}

// 단일 파일 처리 — 파일별 독립. 한 파일 실패해도 다른 파일에 영향 없음.
export async function extractFile(file, onProgress) {
  const type = file.type || "";
  const name = (file.name || "").toLowerCase();
  const isPdf = type === "application/pdf" || name.endsWith(".pdf");
  const isImage =
    type.startsWith("image/") || /\.(jpg|jpeg|png)$/.test(name);
  if (!isPdf && !isImage) throw new Error("UNSUPPORTED");
  if (isPdf) return extractPdf(file, onProgress);
  return ocrImageFile(file, onProgress);
}

// 여러 파일(최대 2개) 독립 처리 후 업로드 순서대로 병합
export async function extractFiles(files, onProgress) {
  const list = Array.from(files).slice(0, MAX_FILES);
  const perFile = [];
  let combinedRaw = "";
  let combinedSentences = [];
  const errors = [];
  for (const file of list) {
    try {
      const res = await extractFile(file, onProgress);
      perFile.push({ name: file.name, ok: true, count: res.sentences.length, diagnostics: res.diagnostics });
      combinedRaw += (combinedRaw ? "\n\n" : "") + `### ${file.name}\n` + res.raw;
      combinedSentences = combinedSentences.concat(res.sentences);
    } catch (e) {
      perFile.push({ name: file.name, ok: false, error: e.message });
      errors.push({ name: file.name, message: e.message });
    }
  }
  // 중복 제거(파일 간 겹침 방지, 순서 유지)
  const seen = new Set();
  const deduped = [];
  for (const s of combinedSentences) {
    const k = s.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(s);
    }
  }
  return { raw: combinedRaw, sentences: deduped, perFile, errors };
}