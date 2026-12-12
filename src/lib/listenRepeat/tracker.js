// src/lib/listenRepeat/tracker.js
// 듣고 따라 말하기 학습이력 tracker (말문클릭에서 검증된 계약 재사용)
// - 페이지 진입만으로는 Session을 만들지 않고, 첫 실제 TTS 재생 시 시작한다.
// - 실제 TTS 재생 시간만 누적한다 (pause / 탭만 켜둔 시간 제외).
// - 문장마다 DB write 하지 않는다 → 30초 checkpoint · pause · stop · 페이지 종료 시 저장.
// - client_session_id 기준 멱등: 한 화면에서 play/pause/repeat 해도 Session은 1개.
// - 개인 업로드는 통계만 전송한다 (이미지/PDF/base64/OCR 원문/파일명/영어문장 전송 없음).
// - 영어문장 원문을 key로 쓰지 않고 PAGE/Sentence ref(예: 1:3)만 전송한다.

import { base44 } from "@/api/base44Client";

const CHECKPOINT_MS = 30000;

export function createListenRepeatTracker(config = {}) {
  const isOfficial = config.sourceType !== "personal_upload";

  const sessionId =
    (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
    `lr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const meta = {
    source_type: isOfficial ? "official_book" : "personal_upload",
    book_id: isOfficial ? config.bookId || "" : "",
    book_title: isOfficial ? config.bookTitle || "" : "",
    page_numbers: isOfficial ? config.pageNumbers || [] : [],
    set_numbers: isOfficial ? config.setNumbers || [] : [],
    repeat_setting: config.repeat || 3,
    playback_rate: config.rate || 1,
    source_count: config.sourceCount || 0,
  };

  let playing = false;
  let segmentStart = 0;
  let accumulatedMs = 0;
  let firstPlayAt = null;
  let playCount = 0;
  let inFlight = false;
  let lastSentKey = "";
  let timer = null;

  const pageRefs = new Map(); // 공식: page_number -> Set(ref)
  const personalRefs = new Set(); // 개인: 문장 index ref

  const uniqueCount = () => {
    if (!isOfficial) return personalRefs.size;
    let total = 0;
    for (const refs of pageRefs.values()) total += refs.size;
    return total;
  };

  const buildPayload = (extra = {}) => ({
    client_session_id: sessionId,
    started_at: firstPlayAt,
    ...meta,
    listened_seconds: Math.round(accumulatedMs / 1000),
    sentence_play_count: playCount,
    unique_sentence_count: uniqueCount(),
    pages: isOfficial
      ? [...pageRefs.entries()].map(([page_number, refs]) => ({
          page_number,
          sentence_refs: [...refs],
        }))
      : [],
    ...extra,
  });

  const flush = (extra = {}) => {
    // 첫 실제 재생 전에는 Session을 만들지 않는다
    if (!firstPlayAt) return Promise.resolve(null);
    if (inFlight) return Promise.resolve(null);

    const payload = buildPayload(extra);
    if (payload.listened_seconds <= 0 && payload.sentence_play_count <= 0) {
      return Promise.resolve(null);
    }
    const key = `${payload.listened_seconds}|${payload.sentence_play_count}|${payload.unique_sentence_count}|${!!extra.ended}`;
    if (key === lastSentKey) return Promise.resolve(null);
    lastSentKey = key;

    inFlight = true;
    return base44.functions
      .invoke("trackListenRepeatSession", payload)
      .catch(() => {
        lastSentKey = "";
      })
      .finally(() => {
        inFlight = false;
      });
  };

  const clearTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const startPlayback = () => {
    if (playing) return;
    playing = true;
    segmentStart = Date.now();
    if (!firstPlayAt) firstPlayAt = new Date().toISOString();
    if (!timer) timer = setInterval(() => flush(), CHECKPOINT_MS);
  };

  const stopPlayback = (reason = "stop") => {
    if (!playing) return;
    playing = false;
    accumulatedMs += Date.now() - segmentStart;
    segmentStart = 0;
    clearTimer();
    flush(reason === "pause" ? { paused: true } : {});
  };

  const addSentencePlay = (ref) => {
    if (ref == null) return;
    playCount += 1;
    const value = String(ref);
    if (isOfficial) {
      const num = Number(value.split(":")[0]);
      if (!Number.isFinite(num)) return;
      if (!pageRefs.has(num)) pageRefs.set(num, new Set());
      pageRefs.get(num).add(value);
    } else {
      personalRefs.add(value);
    }
  };

  const setSettings = ({ repeat, rate }) => {
    if (repeat != null) meta.repeat_setting = repeat;
    if (rate != null) meta.playback_rate = rate;
  };

  const setSourceCount = (count) => {
    if (count != null) meta.source_count = count;
  };

  const end = () => {
    if (playing) stopPlayback("end");
    return flush({ ended: true });
  };

  return {
    sessionId,
    startPlayback,
    stopPlayback,
    addSentencePlay,
    setSettings,
    setSourceCount,
    flush,
    end,
  };
}