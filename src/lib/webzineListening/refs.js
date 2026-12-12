// src/lib/webzineListening/refs.js
// 재생 목록 index → "PAGE:문장번호" ref (학습이력 완료 문장 기록용 · 영어문장 원문은 전송하지 않음)
export function buildSentenceRefs(groups) {
  const list = [];
  (groups || []).forEach((group) => {
    (group.sentences || []).forEach((sentence) => {
      list[sentence.flatIndex] = `${group.page.page_number}:${sentence.order}`;
    });
  });
  return list;
}