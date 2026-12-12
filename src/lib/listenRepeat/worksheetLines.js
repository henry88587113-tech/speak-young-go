import { cleanLine, scoreSentence } from "@/lib/listenRepeat/sentenceCleaner";

const HANGUL = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;
const WHEN = /\bwhen\s*[i|](?=\s|[a-z]|$)/i;

export function rowNumber(text) {
  const match = String(text).match(/^\s*[(\[]?(10|[1-9])(?:[)\].:：-]|\s|$)/);
  return match ? Number(match[1]) : null;
}

// Preserve actual OCR line coordinates, including rejected lines for missing-row rescue.
export function locatedLines(data, region, width, height) {
  const blocks = data.blocks || [];
  const lines = data.lines?.length ? data.lines : blocks.flatMap(block =>
    block.paragraphs?.flatMap(paragraph => paragraph.lines || []) || block.lines || []
  );
  if (!lines.length) {
    return String(data.text || "").split(/\r?\n/).filter(text => text.trim())
      .map((text, order) => ({ text, order, confidence: data.confidence, centerY: null }));
  }
  return lines.map((line, order) => ({
    text: line.text || "",
    words: line.words || [],
    confidence: line.confidence,
    order,
    centerY: line.bbox ? region.top + (line.bbox.y0 + line.bbox.y1) / (2 * height) : null,
    height: line.bbox ? (line.bbox.y1 - line.bbox.y0) / height : 0,
    left: line.bbox ? region.left + line.bbox.x0 / width : 0,
  })).sort((a, b) => (a.centerY ?? a.order) - (b.centerY ?? b.order) || a.left - b.left);
}

function englishConfidence(line) {
  const confidences = [];
  for (const word of line.words || []) {
    if (/=/.test(word.text) || HANGUL.test(word.text)) break;
    if (/[a-z]/i.test(word.text) && Number.isFinite(word.confidence)) confidences.push(word.confidence);
  }
  return confidences.length ? confidences.reduce((sum, n) => sum + n, 0) / confidences.length
    : Number.isFinite(line.confidence) ? line.confidence : 100;
}

// Numbering and translation removal are extraction concerns; the shared cleaner stays unchanged.
export function learningCandidate(line) {
  const raw = String(line.text || "").trim();
  if (/\bwhen\s*i\s*(?:\.{2,}|…)/i.test(raw)) return null; // worksheet title, not a sentence
  const number = rowNumber(raw);
  let english = raw.split("=")[0].split(HANGUL)[0].trim();
  if (number) english = english.replace(/^\s*[(\[]?(?:10|[1-9])(?:[)\].:：-]|\s)\s*/, "");
  const when = english.match(WHEN);
  if (when?.index > 0) {
    const prefix = english.slice(0, when.index).trim();
    if (prefix.length <= 8 && (/[^a-z\s]/i.test(prefix) || /^[a-z]{1,2}$/i.test(prefix))) {
      english = english.slice(when.index);
    }
  }
  english = english.replace(/^when\s*[i|]\s*/i, match => `${match.slice(0, 4)} I `);
  // Separate OCR punctuation tokens for validation, then restore normal sentence spacing.
  // A comma/period attached to a word must not make that English word disappear from the quality count.
  const validated = cleanLine(english.replace(/([,.?!;:])/g, " $1 ").replace(/\s+/g, " ").trim());
  if (!validated || scoreSentence(validated) < 0) return null;
  const sentence = validated.replace(/\s+([,.?!;:])/g, "$1");
  const whenPattern = /^when I\s/i.test(sentence);
  const confidence = englishConfidence(line);
  if (confidence < (whenPattern || number ? 40 : 55)) return null;
  return { ...line, sentence, number, whenPattern, confidence };
}

export const textKey = text => text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

function similarity(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = next;
  }
  return 1 - previous[b.length] / Math.max(a.length, b.length, 1);
}

export function isWorksheet(candidates) {
  return candidates.filter(c => c.whenPattern).length >= 3 || new Set(candidates.map(c => c.number).filter(Boolean)).size >= 3;
}

// Fuzzy matches are ONLY duplicates at the same physical line, never across separate numbered rows.
export function selectCandidates(candidates, diagnostics = null) {
  const whenCount = candidates.filter(c => c.whenPattern).length;
  const worksheet = isWorksheet(candidates);
  // A validated numbered row must not be lost because OCR damaged its "when I" prefix.
  const eligible = worksheet && whenCount >= 3 && whenCount >= candidates.length / 2
    ? candidates.filter(c => c.number || c.whenPattern) : candidates;
  const ranked = [...eligible].sort((a, b) =>
    (b.confidence + (b.number ? 15 : 0)) - (a.confidence + (a.number ? 15 : 0))
  );
  const selected = [];
  for (const candidate of ranked) {
    const key = textKey(candidate.sentence);
    const duplicate = selected.some(other => {
      if (candidate.number && other.number && candidate.number !== other.number) return false;
      const otherKey = textKey(other.sentence);
      if (key === otherKey) return true;
      const near = candidate.centerY != null && other.centerY != null &&
        Math.abs(candidate.centerY - other.centerY) < Math.max(candidate.height || 0, other.height || 0, 0.004) * 0.8;
      return near && (candidate.number === other.number && candidate.number != null || similarity(key, otherKey) >= 0.88);
    });
    if (!duplicate) selected.push(candidate);
  }
  const limited = worksheet ? selected.slice(0, 10) : selected;
  if (diagnostics) Object.assign(diagnostics, {
    beforeFilter: candidates.length,
    afterFilter: eligible.length,
    afterDedupe: selected.length,
    afterLimit: limited.length,
  });
  return limited.sort((a, b) => (a.centerY ?? a.order) - (b.centerY ?? b.order));
}