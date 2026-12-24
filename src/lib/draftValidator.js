// 코드 기반 초안 자동 검수 엔진 — AI 호출 없이 규칙으로 검사
// 게임별 실제 출제·채점 코드 기준으로 필수 필드 판단
import { IRREGULAR_PAST, DOUBLED_CONSONANT_VERBS, POLYSEMY_KOREAN } from "./irregularVerbs";
import { applyKoreanParticles } from "./koreanQuizPrompt";

const GAME_LABELS = {
  "typing": "타이핑", "spelling": "스펠링", "card-flip": "카드 뒤집기", "timed-quiz": "시간제한 퀴즈",
};

// ─── 파싱 헬퍼 ───
function isConsonant(ch) {
  return /[bcdfghjklmnpqrstvwxyz]/i.test(ch);
}

function parseTense(draft) {
  if (draft.tense === "past" || draft.tense === "future" || draft.tense === "present") return draft.tense;
  const q = draft.question || "";
  if (q.includes("과거형")) return "past";
  if (q.includes("미래")) return "future";
  if (q.includes("현재형") || q.includes("동사원형")) return "present";
  return "unknown";
}

function parseKoreanMeaning(draft) {
  const q = draft.question || "";
  if (draft.game_type === "typing" || draft.game_type === "timed-quiz") {
    const parts = q.split(" — ");
    return parts[0]?.trim() || "";
  }
  if (draft.game_type === "spelling" || draft.game_type === "card-flip") {
    const m = q.match(/^(.+?)\s*\(/);
    return m?.[1]?.trim() || q.trim();
  }
  return "";
}

function parseEnglishVerb(draft) {
  if (draft.game_type !== "timed-quiz") return "";
  const q = draft.question || "";
  const parts = q.split(" — ");
  return parts[0]?.trim() || "";
}

// ─── 과거형 생성 ───
function isSingleSyllable(word) {
  const vowels = word.match(/[aeiou]/gi);
  return vowels && vowels.length === 1;
}
function endsInCVC(word) {
  if (word.length < 3) return false;
  const last3 = word.slice(-3);
  return isConsonant(last3[0]) && !isConsonant(last3[1]) && isConsonant(last3[2])
    && !"wxy".includes(last3[2].toLowerCase());
}
function regularPastSingle(base) {
  const lower = base.toLowerCase();
  if (lower.endsWith("e")) return base + "d";
  if (lower.endsWith("y") && isConsonant(lower[lower.length - 2])) {
    return base.slice(0, -1) + "ied";
  }
  if (DOUBLED_CONSONANT_VERBS.includes(lower)) {
    return base + base[base.length - 1] + "ed";
  }
  if (isSingleSyllable(lower) && endsInCVC(lower)) {
    return base + base[base.length - 1] + "ed";
  }
  return base + "ed";
}
function regularPast(base) {
  const parts = base.split(" ");
  if (parts.length === 1) return regularPastSingle(base);
  return `${regularPastSingle(parts[0])} ${parts.slice(1).join(" ")}`;
}
function getValidPastForms(base) {
  const parts = base.split(" ");
  if (parts.length === 1) {
    const lower = base.toLowerCase();
    if (IRREGULAR_PAST[lower]) return IRREGULAR_PAST[lower];
    return [regularPastSingle(base)];
  }
  const mainVerb = parts[0];
  const rest = parts.slice(1).join(" ");
  const lower = mainVerb.toLowerCase();
  const validMain = IRREGULAR_PAST[lower] || [regularPastSingle(mainVerb)];
  return validMain.map(f => `${f} ${rest}`);
}

// ─── 게임별 동사 사전 구축 ───
// 각 게임 유형별로 독립된 사전을 구축하여, 같은 한국어 뜻이 게임 간 다른 영어 단어로
// 등록된 경우(동의어)를 정확히 감지
export function buildVerbDictionary(drafts) {
  const dict = {};
  for (const d of drafts) {
    const ko = parseKoreanMeaning(d);
    if (!ko) continue;
    const tense = parseTense(d);
    if (!dict[ko]) dict[ko] = { base: "", past: "", future: "", sources: [] };
    dict[ko].sources.push({ id: d.id, game_type: d.game_type, tense, answer: d.answer, question: d.question });
    if (tense === "present" && d.answer) dict[ko].base = d.answer;
    if (tense === "past" && d.answer) dict[ko].past = d.answer;
    if (tense === "future" && d.answer) dict[ko].future = d.answer;
  }
  return dict;
}

// 전체 동의어 감지: 같은 한국어 뜻에 여러 영어 기본형 동사가 등록된 경우
// (게임 내 중복 또는 게임 간 불일치 모두 포함 — 원본 교재 대조 필요)
function detectSynonyms(drafts) {
  const koBases = {}; // ko -> Set of base verbs (소문자)
  const koBaseSources = {}; // ko -> [{ game, base, page }]
  for (const d of drafts) {
    const ko = parseKoreanMeaning(d);
    if (!ko) continue;
    const tense = parseTense(d);
    if (tense === "present" && d.answer) {
      if (!koBases[ko]) koBases[ko] = new Set();
      koBases[ko].add(d.answer.toLowerCase());
      if (!koBaseSources[ko]) koBaseSources[ko] = [];
      koBaseSources[ko].push({ game: d.game_type, base: d.answer, page: d.source_page });
    }
  }
  const synonymMap = {};
  for (const [ko, bases] of Object.entries(koBases)) {
    if (bases.size > 1) {
      synonymMap[ko] = koBaseSources[ko];
    }
  }
  return synonymMap;
}

// ─── 철자 검사 ───
function hasKorean(text) {
  return /[가-힣]/.test(text || "");
}
function isValidEnglishAnswer(answer) {
  if (!answer) return false;
  if (hasKorean(answer)) return false;
  return /^[a-zA-Z][a-zA-Z\s-]*$/.test(answer.trim());
}

// ─── 단일 초안 검사 ───
// gameDict: 이 초안이 속한 게임 유형의 동사 사전 (게임 내 일관성 검증용)
// synonymKoreans: 게임 간 동의어가 감지된 한국어 뜻 집합
function validateDraft(draft, gameDict, synonymKoreans) {
  const issues = [];
  let category = "A";
  let fixProposal = null;

  const tense = parseTense(draft);
  const ko = parseKoreanMeaning(draft);
  const verbInfo = (gameDict && gameDict[ko]) || {};
  const base = verbInfo.base || (draft.game_type === "timed-quiz" ? parseEnglishVerb(draft) : "");

  // 규칙 1: 필수 필드 (게임 코드 기준 — question과 answer만 필수)
  if (!draft.question) {
    issues.push({ type: "missing_field", severity: "error", msg: "질문 누락" });
  }
  if (!draft.answer) {
    issues.push({ type: "missing_field", severity: "error", msg: "정답 누락" });
  }
  // 힌트는 모든 게임에서 선택 사항 — info only
  if (!draft.hint) {
    issues.push({ type: "missing_hint", severity: "info", msg: "힌트 누락 (선택 사항)" });
  }

  // 규칙 2: 영어 철자 / 한국어 혼입
  if (draft.answer && hasKorean(draft.answer)) {
    issues.push({ type: "answer_error", severity: "error", msg: "정답에 한글 포함" });
  }
  if (draft.answer && !isValidEnglishAnswer(draft.answer)) {
    issues.push({ type: "answer_error", severity: "error", msg: `정답 형식 오류: "${draft.answer}"` });
  }

  // 규칙 3: 시제-정답 일치 (동의어가 아닌 경우만 검증)
  const isSynonym = ko && synonymKoreans && synonymKoreans.has(ko);
  if (!isSynonym && draft.answer && base) {
    if (tense === "present") {
      if (draft.answer.toLowerCase() !== base.toLowerCase()) {
        issues.push({
          type: "answer_error", severity: "error",
          msg: `현재형 정답 불일치: 기대="${base}", 실제="${draft.answer}"`,
        });
      }
    } else if (tense === "past") {
      const validForms = getValidPastForms(base);
      if (!validForms.includes(draft.answer.toLowerCase())) {
        issues.push({
          type: "answer_error", severity: "error",
          msg: `과거형 정답 불일치: 기대="${validForms.join("/")}", 실제="${draft.answer}"`,
        });
        if (!fixProposal) {
          fixProposal = {
            type: "C",
            field: "answer",
            original_answer: draft.answer,
            proposed_answer: validForms[0],
            reason: applyKoreanParticles(`기본형 "${base}"의 과거형은 "${validForms[0]}"이(가) 올바름`),
            source_page: draft.source_page,
          };
        }
      }
    } else if (tense === "future") {
      const expected = "will " + base;
      if (draft.answer.toLowerCase() !== expected.toLowerCase()) {
        issues.push({
          type: "answer_error", severity: "error",
          msg: `미래형 정답 불일치: 기대="${expected}", 실제="${draft.answer}"`,
        });
        if (!fixProposal) {
          fixProposal = {
            type: "C",
            field: "answer",
            original_answer: draft.answer,
            proposed_answer: expected,
            reason: `미래 표현은 will + 동사원형: "will ${base}"`,
            source_page: draft.source_page,
          };
        }
      }
    }
  }

  // 규칙 4: 다의어 가능성 (현재형 질문에서만, 힌트 추가 제안)
  if (ko && tense === "present" && POLYSEMY_KOREAN.some(p => ko.includes(p))) {
    issues.push({ type: "polysemy", severity: "warn", msg: `다의어 가능성: "${ko}" — 힌트 추가 권장` });
    if (!fixProposal) {
      fixProposal = {
        type: "B",
        field: "hint",
        original_hint: draft.hint || "",
        proposed_hint: `(첫 글자: ${base.charAt(0).toUpperCase()}…)`,
        reason: applyKoreanParticles(`한국어 뜻 "${ko}"은(는) 모호할 수 있음. 힌트에 첫 글자나 단어 길이 추가 권장`),
        source_page: draft.source_page,
      };
    }
  }

  // 규칙 5: 다수 정답 가능 (타이핑 게임 과거형에서 다수 정답 허용 동사)
  if (draft.game_type === "typing" && tense === "past" && base) {
    const forms = getValidPastForms(base);
    if (forms.length > 1) {
      issues.push({
        type: "multi_answer", severity: "warn",
        msg: `다수 정답 가능: ${forms.join("/")} — 타이핑 게임은 단일 정답 필요`,
      });
      if (!fixProposal) {
        fixProposal = {
          type: "B",
          field: "hint",
          original_hint: draft.hint || "",
          proposed_hint: `${draft.hint || ko} | 정답: ${forms.join(" 또는 ")}`,
          reason: `타이핑 게임은 단일 정답이 필요하나 "${base}"의 과거형은 ${forms.length}개 가능. 허용 정답을 힌트에 명시 권장`,
          source_page: draft.source_page,
        };
      }
    }
  }

  // 규칙 6: 타이핑 게임 과거형·미래형 질문 수정안 (새로운 포맷)
  // 기존: "남아 있다 — 과거형을 영어로 쓰세요"
  // 수정: "remain의 과거형을 쓰세요"
  if (draft.game_type === "typing" && base && (tense === "past" || tense === "future")) {
    issues.push({
      type: "question_hint", severity: "warn",
      msg: `타이핑 ${tense === "past" ? "과거형" : "미래형"} 문제에 기본형 동사 표시 권장`,
    });
    if (!fixProposal) {
      const proposedQ = tense === "past"
        ? `${base}의 과거형을 쓰세요`
        : `${base}의 미래 표현을 쓰세요 (will + 동사원형)`;
      fixProposal = {
        type: "B",
        field: "question",
        original_question: draft.question || "",
        proposed_question: proposedQ,
        reason: `기본형 동사(${base})를 질문에 명시하면 학생이 정답을 확정하기 쉬움`,
        source_page: draft.source_page,
      };
    }
  }

  // 규칙 7: 스펠링 게임 단일 단어 확인 (공백 불가 — 글자 조립 방식)
  if (draft.game_type === "spelling" && draft.answer && draft.answer.includes(" ")) {
    issues.push({
      type: "answer_error", severity: "error",
      msg: `스펠링 게임 정답에 공백 포함: "${draft.answer}" — 글자 조립 불가`,
    });
  }

  // 규칙 8: 시간제한 퀴즈 보기 생성 가능 여부 (배치 전체에서 확인 — 여기서는 info만)
  if (draft.game_type === "timed-quiz") {
    issues.push({ type: "choice_check", severity: "info", msg: "객관식 보기 자동 생성 가능 여부는 배치 전체에서 확인" });
  }

  // 규칙 9: 예문 누락 (모든 게임에서 선택 사항 — info only, 분류에 영향 없음)
  if (!draft.example) {
    issues.push({ type: "missing_example", severity: "info", msg: "예문 누락 (선택 사항 — 학습 효과 향상을 위해 추가 권장)" });
  }

  // 규칙 10: 동의어 (원본 교재 대조 필요) — 시제 검증보다 먼저 확인
  if (isSynonym) {
    issues.push({
      type: "synonym_check", severity: "warn",
      msg: `동의어: "${ko}"에 여러 영어 단어가 등록됨 — 원본 교재 대조 필요`,
    });
  }

  // 분류 결정 (게임 코드 기준)
  // E: 원본 교재 대조 필요 (동의어 — 시제 검증 생략)
  // C: 정답 오류 (시제 불일치, 한글 혼입, 스펠링 공백, 필수 필드 누락)
  // B: 질문 수정 필요 (타이핑 기본형 표시, 다의어 힌트, 다수 정답 힌트)
  // D: 필수 데이터 부족 (시간제한 퀴즈 보기 부족 — 배치 전체에서 확인)
  if (issues.some(i => i.type === "synonym_check")) {
    category = "E";
  } else if (issues.some(i => i.type === "answer_error" || (i.type === "missing_field" && i.severity === "error"))) {
    category = "C";
  } else if (issues.some(i => i.type === "question_hint" || i.type === "multi_answer" || i.type === "polysemy")) {
    category = "B";
  }
  // A: 위 모든 조건을 만족하지 않으면 통과

  return {
    ...draft,
    _tense: tense,
    _korean: ko,
    _base: base,
    _category: category,
    _issues: issues,
    _fixProposal: fixProposal,
    _isDuplicate: false,
  };
}

// ─── 중복 검사 ───
function checkDuplicates(results) {
  const seen = {};
  for (const r of results) {
    const key = `${r.game_type}|${r.question}|${r.answer}`;
    if (seen[key]) {
      r._isDuplicate = true;
      r._issues.push({ type: "duplicate", severity: "warn", msg: "동일 게임 내 중복 문제" });
      if (r._category === "A") r._category = "B";
    } else {
      seen[key] = true;
    }
  }
}

// ─── 시간제한 퀴즈 보기 생성 가능 여부 ───
function checkTimedQuizChoices(results) {
  const byTense = {};
  for (const r of results) {
    if (r.game_type !== "timed-quiz") continue;
    if (!byTense[r._tense]) byTense[r._tense] = [];
    byTense[r._tense].push(r);
  }
  for (const [tense, items] of Object.entries(byTense)) {
    if (items.length < 4) {
      for (const r of items) {
        r._issues.push({
          type: "choice_error", severity: "error",
          msg: `객관식 보기 부족: ${tense} 시제에 ${items.length}개만 있음 (최소 4개 필요)`,
        });
        r._category = "D";
      }
    }
  }
}

// ─── 요약 생성 ───
function generateSummary(results) {
  const byGame = {};
  const byCategory = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let duplicates = 0;
  let fixProposals = 0;

  for (const r of results) {
    const gt = r.game_type || "unknown";
    if (!byGame[gt]) {
      byGame[gt] = { total: 0, passed: 0, questionFix: 0, answerFix: 0, needData: 0, synonymCheck: 0, duplicates: 0, fixProposals: 0 };
    }
    byGame[gt].total++;
    byCategory[r._category]++;
    if (r._isDuplicate) { duplicates++; byGame[gt].duplicates++; }
    if (r._fixProposal) { fixProposals++; byGame[gt].fixProposals++; }
    if (r._category === "A") byGame[gt].passed++;
    else if (r._category === "B") byGame[gt].questionFix++;
    else if (r._category === "C") byGame[gt].answerFix++;
    else if (r._category === "D") byGame[gt].needData++;
    else if (r._category === "E") byGame[gt].synonymCheck++;
  }

  return { total: results.length, byGame, byCategory, duplicates, fixProposals };
}

// ─── 메인 검사 함수 ───
export function validateAllDrafts(drafts) {
  // 1. 전체 동사 사전 구축 (시제 검증용)
  const verbDict = buildVerbDictionary(drafts);
  // 2. 동의어 감지 (같은 한국어 뜻에 여러 영어 동사가 있는 경우)
  const synonymMap = detectSynonyms(drafts);
  const synonymKoreans = new Set(Object.keys(synonymMap));
  // 3. 각 초안 검사
  const results = drafts.map(d => validateDraft(d, verbDict, synonymKoreans));
  // 4. 중복 검사
  checkDuplicates(results);
  // 5. 시간제한 퀴즈 보기 확인
  checkTimedQuizChoices(results);
  // 6. 요약 생성
  const summary = generateSummary(results);
  return { results, summary, synonymMap };
}

// ─── CSV 내보내기 ───
export function generateCSV(results) {
  const headers = [
    "번호", "게임유형", "페이지", "시제", "한국어뜻", "기본형동사",
    "질문", "정답", "힌트", "검사결과", "문제점",
    "수정안_필드", "수정안_원본", "수정안_제안", "수정이유", "중복여부",
  ];
  const categoryLabel = (c) => {
    if (c === "A") return "통과";
    if (c === "B") return "질문수정필요";
    if (c === "C") return "정답수정필요";
    if (c === "D") return "필수데이터부족";
    if (c === "E") return "원본대조필요";
    return c;
  };
  const rows = results.map((r, i) => [
    i + 1, GAME_LABELS[r.game_type] || r.game_type, r.source_page || "", r._tense || "",
    r._korean || "", r._base || "",
    `"${(r.question || "").replace(/"/g, '""')}"`,
    `"${(r.answer || "").replace(/"/g, '""')}"`,
    `"${(r.hint || "").replace(/"/g, '""')}"`,
    categoryLabel(r._category),
    `"${r._issues.map(i => i.msg).join("; ").replace(/"/g, '""')}"`,
    r._fixProposal?.field || "",
    `"${(r._fixProposal?.original_question || r._fixProposal?.original_answer || r._fixProposal?.original_hint || "").replace(/"/g, '""')}"`,
    `"${(r._fixProposal?.proposed_question || r._fixProposal?.proposed_answer || r._fixProposal?.proposed_hint || "").replace(/"/g, '""')}"`,
    `"${(r._fixProposal?.reason || "").replace(/"/g, '""')}"`,
    r._isDuplicate ? "중복" : "",
  ]);
  return [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
}

export { GAME_LABELS };