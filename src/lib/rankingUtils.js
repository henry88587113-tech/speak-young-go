// 마스킹 유틸리티 - 랭킹 전체에서 공유

export function maskName(profile) {
  if (!profile) return "익명";
  // 닉네임이 있으면 그대로 표시
  if (profile.nickname) return profile.nickname;
  const name = profile.display_name || "익명";
  if (name.length <= 1) return name + "○";
  if (name.length === 2) return name[0] + "○";
  return name[0] + "○" + name[name.length - 1];
}

// 직장인/대학생/일반 등 학교명이 아닌 타입은 마스킹 제외
const NO_MASK_TYPES = ["대학생", "직장인", "일반"];

export function maskSchool(name) {
  if (!name) return null;
  if (NO_MASK_TYPES.includes(name)) return name;
  if (name.length <= 2) return name;
  return name[0] + "○" + name.slice(2);
}

// 학교명 마스킹 후 반환, 없으면 school_type 표시
export function getSchoolLabel(profile) {
  if (!profile) return null;
  if (profile.school_name) return maskSchool(profile.school_name);
  if (profile.school_type) return profile.school_type;
  return null;
}

export const SAMPLE_DATA = {
  total: [
    { name: "영어왕🔥",      school: "목○중학교",    value: "12,840점" },
    { name: "고고마스터",    school: "대○초등학교",  value: "11,200점" },
    { name: "단어천재",      school: "강○고등학교",  value: "10,650점" },
    { name: "스펠링킹",     school: "부○중학교",    value: "9,800점"  },
    { name: "타이핑에이스", school: "직장인",        value: "9,200점"  },
  ],
  school: [
    { name: "대○중학교",   school: null, value: "평균 8,420점 · 12명 참여" },
    { name: "목○초등학교", school: null, value: "평균 7,890점 · 8명 참여"  },
    { name: "강○고등학교", school: null, value: "평균 7,340점 · 15명 참여" },
    { name: "해○대중학교", school: null, value: "평균 6,980점 · 6명 참여"  },
    { name: "노○초등학교", school: null, value: "평균 6,540점 · 9명 참여"  },
  ],
  weekly: [
    { name: "이번주최강🔥", school: "목○중학교",   value: "142회" },
    { name: "주간챔피언",   school: "대○초등학교", value: "128회" },
    { name: "열심히해",     school: "강○고등학교", value: "115회" },
    { name: "주간고수",     school: "직장인",       value: "98회"  },
    { name: "이번주도",     school: "해○대중학교", value: "87회"  },
  ],
  game: {
    typing: [
      { name: "타이핑에이스⌨️", school: "목○중학교",   value: "2,840점" },
      { name: "빠른손가락",     school: "대○초등학교", value: "2,650점" },
      { name: "키보드마스터",   school: "강○고등학교", value: "2,480점" },
      { name: "타자왕",         school: "대학생",       value: "2,210점" },
      { name: "스피드킹",       school: "해○대중학교", value: "1,980점" },
    ],
  },
  adult: [
    { name: "직장인영어왕💼", school: "직장인", value: "11,200점" },
    { name: "영어공부중",     school: "대학생", value: "9,800점"  },
    { name: "토익준비생",     school: "직장인", value: "8,650점"  },
    { name: "성인학습자",     school: "일반",   value: "7,900점"  },
    { name: "영어왕도전",     school: "대학생", value: "7,200점"  },
  ],
};

export const ADULT_TYPES = ["대학생", "직장인", "일반"];

// 게임별 랭킹 탭 — 결과의 game_type은 저장 시 밑줄(fill_blank)과 하이픈(fill-blank)이 섞여 있다.
// 행정 id는 하이픈으로 통일하고(비교 시 normalizeGameId), 여기에는 영고 게임 15종을 모두 둔다.
export const GAME_LABELS = {
  "typing":            "타이핑 연습",
  "spelling":          "스펠링 맞추기",
  "image-click":       "이미지 단어 맞추기",
  "card-flip":         "카드 뒤집기",
  "fill-blank":        "빈칸 채우기",
  "sentence-order":    "문장 순서 맞추기",
  "pattern":           "문장 패턴 바꾸기",
  "timed-quiz":        "시간 제한 퀴즈",
  "pattern-training":  "문장 패턴 훈련",
  "shadowing":         "따라 말하기",
  "pattern-expansion": "문장 늘리기",
  "vocab-match":       "단어 빠르게 맞추기",
  "synonym-hunt":      "동의어 찾기",
  "context-vocab":     "문맥에 맞는 단어 찾기",
  "mock-exam":         "모의고사",
};

export const MEDAL = ["🥇", "🥈", "🥉"];