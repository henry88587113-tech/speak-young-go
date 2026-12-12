// src/lib/webzineListening/tracker.js
// 일반 교재(Webzine) 듣기 학습이력 tracker (3단계)
// - 첫 실제 재생 전에는 Session을 만들지 않는다.
// - 완료 문장은 브라우저 재생 완료(onend)에서만 기록한다 (버튼 클릭 · 재생 실패는 미집계).
// - 실제 재생 시간만 누적한다 (일시정지·정지·이탈 시 중단, 탭 대기 시간 제외).
// - 문장마다 write 하지 않는다 → 30초 체크포인트 · 일시정지 · 정지 · 이탈 · 종료 시 저장.
// - client_session_id 기준 멱등: 화면 1개당 Session 1건. user_id · 교재 일치 · 상한은 서버가 재검증한다.
// - 관리자 '권한 필요 미리보기' 재생은 저장하지 않는다.
// - PAGE:Sentence ref(예: 1:3)만 전송한다 (영어문장 원문 전송 없음).

import { base44 } from "@/api/base44Client";

const CHECKPOINT_MS = 30000;

export function createWebzineListeningTracker({
  webzineId,
  webzineTitle = "",
  adminPreview = false,
}) {
  const sessionId =
    (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
    `wl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const active = !!webzineId && !adminPreview;

  let playing = false;
  let segmentStart = 0;
  let accumulatedMs = 0;
  let firstPlayAt = null;
  let playCount = 0;
  let inFlight = false;
  let lastSentKey = "";
  let timer = null;
  let lastPageNumber = 0;

  const refs = new Set();
  const settings = { repeat: 3, rate: 1, gap: 3, sourceCount: 0 };

  const buildPayload = (extra = {}) => ({
    client_session_id: sessionId,
    webzine_id: webzineId,
    webzine_title: webzineTitle,
    started_at: firstPlayAt,
    listened_seconds: Math.round(accumulatedMs / 1000),
    sentence_play_count: playCount,
    completed_sentence_refs: [...refs],
    last_page_number: lastPageNumber,
    repeat_setting: settings.repeat,
    playback_rate: settings.rate,
    gap_seconds: settings.gap,
    source_count: settings.sourceCount,
    ...extra,
  });

  const flush = (extra = {}) => {
    if (!active || !firstPlayAt) return Promise.resolve(null);
    if (inFlight) return Promise.resolve(null);

    const payload = buildPayload(extra);
    if (
      payload.listened_seconds <= 0 &&
      payload.sentence_play_count <= 0 &&
      payload.completed_sentence_refs.length === 0
    ) {
      return Promise.resolve(null);
    }

    const key = [
      payload.listened_seconds,
      payload.sentence_play_count,
      payload.completed_sentence_refs.length,
      payload.last_page_number,
      !!extra.ended,
    ].join("|");
    if (key === lastSentKey) return Promise.resolve(null);
    lastSentKey = key;

    inFlight = true;
    return base44.functions
      .invoke("trackWebzineListeningSession", payload)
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

  const onPlaybackStart = () => {
    if (!active || playing) return;
    playing = true;
    segmentStart = Date.now();
    if (!firstPlayAt) firstPlayAt = new Date().toISOString();
    if (!timer) timer = setInterval(() => flush(), CHECKPOINT_MS);
  };

  const onPlaybackStop = () => {
    if (!playing) return;
    playing = false;
    accumulatedMs += Date.now() - segmentStart;
    segmentStart = 0;
    clearTimer();
    flush({ paused: true });
  };

  // 실제 재생 완료(onend) 문장만 완료로 집계 — 같은 문장 반복은 재생 횟수만 증가
  const onSentenceComplete = (ref) => {
    if (!active || !ref) return;
    playCount += 1;
    refs.add(String(ref));
    const page = Number(String(ref).split(":")[0]);
    if (Number.isFinite(page) && page > 0) lastPageNumber = page;
  };

  const setSettings = ({ repeat, rate, gap }) => {
    if (repeat != null) settings.repeat = repeat;
    if (rate != null) settings.rate = rate;
    if (gap != null) settings.gap = gap;
  };

  const setSourceCount = (count) => {
    if (count != null) settings.sourceCount = count;
  };

  const end = () => {
    if (playing) onPlaybackStop();
    else clearTimer();
    return flush({ ended: true });
  };

  return {
    sessionId,
    active,
    onPlaybackStart,
    onPlaybackStop,
    onSentenceComplete,
    setSettings,
    setSourceCount,
    flush,
    end,
  };
}