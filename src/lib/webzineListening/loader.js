// src/lib/webzineListening/loader.js
// 일반 교재(Webzine) 전용 듣기 데이터 로더 — 기존 듣고 따라 말하기 로더와 완전 분리
import { base44 } from "@/api/base44Client";

const toArray = (res) => (Array.isArray(res) ? res : res?.items || []);

// 교재 1권의 듣기 데이터 (교재당 1레코드)
export async function loadWebzineListening(webzineId) {
  if (!webzineId) return null;
  const rows = toArray(
    await base44.entities.WebzineListening.filter(
      { webzine_id: webzineId },
      { sort: "-updated_date", limit: 1 }
    )
  );
  return rows.find((row) => row.webzine_id === webzineId) || null;
}