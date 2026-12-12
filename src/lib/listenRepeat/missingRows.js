import { isWorksheet, rowNumber } from "@/lib/listenRepeat/worksheetLines";

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};

// Estimate spacing from detected numbered lines, not ten fixed page slices.
export default function missingRows(candidates, lines) {
  if (!isWorksheet(candidates) || candidates.length >= 10) return [];
  const located = candidates.filter(c => c.centerY != null);
  if (located.length < 2) return [];
  const markers = lines.filter(line => line.centerY != null && rowNumber(line.text) &&
    (/\bwhen\s*[i|]/i.test(line.text) || /^\s*[(\[]?\d{1,2}[)\].:]?\s*$/.test(line.text))
  ).map(line => ({ ...line, number: rowNumber(line.text) }));
  const numbered = new Map();
  for (const line of [...markers, ...located.filter(c => c.number)]) numbered.set(line.number, line);
  const anchors = [...numbered.values()].sort((a, b) => a.number - b.number);
  const slopes = anchors.slice(1).map((line, i) =>
    (line.centerY - anchors[i].centerY) / (line.number - anchors[i].number)
  ).filter(step => step > 0 && step < 0.15);
  const regions = [];
  const addRegion = (centerY, step, number = null) => {
    if (centerY < 0 || centerY > 1 || step <= 0) return;
    if (located.some(line => Math.abs(line.centerY - centerY) < step * 0.35)) return;
    if (regions.some(region => Math.abs(region.centerY - centerY) < step * 0.35)) return;
    // An extra 20% of row height above and below protects glyphs at crop boundaries.
    regions.push({ centerY, number, top: Math.max(0, centerY - step * 0.7), bottom: Math.min(1, centerY + step * 0.7) });
  };
  if (slopes.length) {
    const step = median(slopes);
    for (let number = 1; number <= 10; number++) {
      if (located.some(line => line.number === number)) continue;
      const exact = numbered.get(number);
      const before = anchors.filter(line => line.number < number).at(-1);
      const after = anchors.find(line => line.number > number);
      const centerY = exact?.centerY ?? (before && after
        ? before.centerY + (after.centerY - before.centerY) * (number - before.number) / (after.number - before.number)
        : before ? before.centerY + (number - before.number) * step
          : after.centerY - (after.number - number) * step);
      addRegion(centerY, step, number);
    }
  } else {
    // Unnumbered sheets: only rescue demonstrable gaps between actual detected lines.
    const positions = [...located].sort((a, b) => a.centerY - b.centerY);
    const gaps = positions.slice(1).map((line, i) => line.centerY - positions[i].centerY).filter(gap => gap > 0.01);
    const step = median(gaps);
    for (let i = 1; i < positions.length && step > 0; i++) {
      const gap = positions[i].centerY - positions[i - 1].centerY;
      if (gap < step * 1.6) continue;
      const slots = Math.round(gap / step);
      for (let j = 1; j < slots; j++) addRegion(positions[i - 1].centerY + gap * j / slots, step);
    }
  }
  return regions.sort((a, b) => a.centerY - b.centerY).slice(0, 10 - candidates.length);
}