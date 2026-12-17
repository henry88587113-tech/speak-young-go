/**
 * teacherQuestionCheck.js — 교사가 문제를 올리기 전(저장 전) 자동 검사 (영고)
 *
 * 배포 전 차단기(qa-gate)와 같은 규칙을 브라우저에서 먼저 돌려, 저장하기 전에 막는다.
 *  · 빈 보기 · 정답 누락
 *  · 영어 사이트에 한글이 섞인 정답/보기 (레벨테스트 '뜻 고르기'처럼 보기가 모두 한국어인 문항은 예외)
 *  · 보기끼리 같거나, 한 보기가 다른 보기를 품어 정답이 둘처럼 보이는 문항
 *  · 빈칸 문제에 빈칸(___) 없음
 *
 * 반환: { ok, errors: string[], warnings: string[] }
 */
const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const hasHangul = (s) => /[가-힣]/.test(s);

/** 한 문항 검사 */
export function checkTeacherQuestion(item = {}) {
  const errors = [];
  const warnings = [];
  const question = norm(item.question ?? item.sentence ?? item.prompt);
  const answer = norm(item.answer ?? item.correct);
  const options = (item.options || item.choices || collectOptions(item)).map(norm).filter(Boolean);

  if (!question) errors.push('문제 문장이 비어 있습니다.');
  if (!answer) errors.push('정답이 비어 있습니다.');
  if (item.sentence !== undefined && item.sentence !== '' && !String(item.sentence).includes('___')) {
    errors.push("빈칸 문제에 빈칸('___')이 없습니다.");
  }

  const englishOptions = options.length > 0 && options.every((o) => !hasHangul(o));
  if (answer && englishOptions && hasHangul(answer)) {
    errors.push(`영어 사이트인데 정답에 한글이 있습니다: "${answer}"`);
  }
  options.forEach((o) => {
    if (englishOptions && hasHangul(o)) warnings.push(`보기에 한글이 있습니다: "${o}"`);
  });

  if (options.length) {
    const normed = options.map((o) => o.replace(/[\s.!?~,]+$/gu, ''));
    if (new Set(normed).size !== normed.length) errors.push('같은 보기가 두 번 들어 있습니다.');
    if (englishOptions) {
      for (let i = 0; i < normed.length; i += 1) {
        for (let j = 0; j < normed.length; j += 1) {
          if (i === j) continue;
          if (normed[i].length >= 2 && normed[j].length > normed[i].length && normed[j].includes(normed[i])
            && /[\s,]/u.test(normed[j].slice(normed[j].indexOf(normed[i]) + normed[i].length))) {
            warnings.push(`한 보기가 다른 보기를 품습니다: "${options[i]}" ⊂ "${options[j]}"`);
          }
        }
      }
    }
    if (answer && normed.filter((o) => o === answer.replace(/[\s.!?~,]+$/gu, '')).length !== 1) {
      errors.push(`정답이 보기 안에 정확히 1개가 아닙니다: "${answer}"`);
    }
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

/** wrong1·wrong2·wrong3 / option1~4 같은 컬럼을 보기 목록으로 모은다 */
function collectOptions(item) {
  const keys = ['wrong1', 'wrong2', 'wrong3', 'option1', 'option2', 'option3', 'option4'];
  const list = keys.map((k) => item[k]).filter((v) => v !== undefined && v !== '');
  return list.length ? [item.answer, ...list] : [];
}

/** 여러 문항 한 번에 */
export function checkTeacherQuestionBatch(items = []) {
  const errors = [];
  const warnings = [];
  items.forEach((item, i) => {
    const res = checkTeacherQuestion(item);
    res.errors.forEach((e) => errors.push(`${i + 1}번째 문항: ${e}`));
    res.warnings.forEach((w) => warnings.push(`${i + 1}번째 문항: ${w}`));
  });
  return { ok: errors.length === 0, errors, warnings };
}
