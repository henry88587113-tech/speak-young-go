// src/lib/csvGameFormats.js
// CSV 업로드용 게임별 형식 정의, 파서, 검증, 템플릿 생성

// 게임 유형 라벨
export const GAME_CSV_LABELS = {
  "typing": "⌨️ 타이핑 연습",
  "card-flip": "🃏 카드 뒤집기",
  "image-click": "🖼️ 이미지 클릭",
  "spelling": "🔤 스펠링 맞추기",
  "fill-blank": "📝 빈칸 채우기",
  "sentence-order": "📖 문장 순서",
  "pattern": "🔄 패턴 변환",
  "timed-quiz": "⏱️ 시간제한 퀴즈",
  "pattern-expansion": "📈 문장 확장",
  "shadowing": "🎤 따라 말하기",
};

export const SUPPORTED_GAME_TYPES = Object.keys(GAME_CSV_LABELS);

// 지원되지 않는 게임 (하드코딩 데이터 사용)
export const UNSUPPORTED_GAMES = [
  { id: "vocab-match", name: "어휘 속전속결", reason: "CURRICULUM 단어풀 사용 (GameContent 미연동, emoji 필드 필요)" },
  { id: "synonym-hunt", name: "동의어 찾기", reason: "하드코딩 SYNONYM_DATA 사용 (synonym, distractors 배열 필드 필요)" },
  { id: "context-vocab", name: "문맥 어휘", reason: "하드코딩 CONTEXT_DATA 사용 (options 배열 필드 필요)" },
  { id: "mock-exam", name: "모의고사", reason: "하드코딩 MOCK_QUESTIONS 사용 (type, options 배열 필드 필요)" },
  { id: "pattern-training", name: "문장 패턴 훈련", reason: "하드코딩 데이터 사용 (GameContent 미연동, 음성인식 전용)" },
];

// 공통 컬럼
const COMMON_COLUMNS = ["game_type", "category", "level", "grade", "tense"];

// 게임별 CSV 형식 정의
export const GAME_CSV_FORMATS = {
  "typing": {
    label: "⌨️ 타이핑 연습",
    description: "한국어 뜻을 보고 영어 단어 타이핑",
    requiredFields: ["question", "answer"],
    optionalFields: ["pronunciation", "korean_pronunciation", "example", "example_translation"],
    answerEnglishOnly: true,
    examples: [
      { game_type: "typing", category: "english", level: "beginner", grade: "adult", tense: "present", question: "사랑", answer: "love", pronunciation: "/lʌv/", korean_pronunciation: "러브", example: "I love you.", example_translation: "나는 너를 사랑해." },
      { game_type: "typing", category: "english", level: "beginner", grade: "adult", tense: "past", question: "사랑했다", answer: "loved", pronunciation: "/lʌvd/", korean_pronunciation: "러브드", example: "I loved you.", example_translation: "나는 너를 사랑했다." },
    ],
  },
  "card-flip": {
    label: "🃏 카드 뒤집기",
    description: "영어 단어와 한국어 뜻 연결",
    requiredFields: ["question", "answer"],
    optionalFields: ["pronunciation", "korean_pronunciation", "example", "example_translation"],
    answerEnglishOnly: true,
    examples: [
      { game_type: "card-flip", category: "english", level: "beginner", grade: "adult", tense: "none", question: "사과", answer: "apple", pronunciation: "/ˈæpəl/", korean_pronunciation: "애플", example: "I eat an apple.", example_translation: "나는 사과를 먹는다." },
      { game_type: "card-flip", category: "english", level: "beginner", grade: "adult", tense: "none", question: "고양이", answer: "cat", pronunciation: "/kæt/", korean_pronunciation: "캣", example: "The cat is cute.", example_translation: "그 고양이는 귀엽다." },
    ],
  },
  "image-click": {
    label: "🖼️ 이미지 클릭",
    description: "이미지를 보고 영어 단어 맞추기 (image_url 필수)",
    requiredFields: ["question", "answer", "image_url"],
    optionalFields: ["pronunciation", "korean_pronunciation", "example", "example_translation"],
    answerEnglishOnly: true,
    examples: [
      { game_type: "image-click", category: "english", level: "beginner", grade: "elem34", tense: "none", question: "사과", answer: "apple", image_url: "https://example.com/apple.png", pronunciation: "/ˈæpəl/", korean_pronunciation: "애플", example: "I eat an apple.", example_translation: "나는 사과를 먹는다." },
    ],
  },
  "spelling": {
    label: "🔤 스펠링 맞추기",
    description: "흩어진 알파벳을 조합해 영어 단어 완성",
    requiredFields: ["question", "answer"],
    optionalFields: ["hint", "korean_pronunciation"],
    answerEnglishOnly: true,
    examples: [
      { game_type: "spelling", category: "english", level: "beginner", grade: "elem34", tense: "none", question: "사과", answer: "apple", hint: "a로 시작하는 5글자", korean_pronunciation: "애플" },
      { game_type: "spelling", category: "english", level: "beginner", grade: "elem34", tense: "none", question: "고양이", answer: "cat", hint: "c로 시작하는 3글자", korean_pronunciation: "캣" },
    ],
  },
  "fill-blank": {
    label: "📝 빈칸 채우기",
    description: "문장의 빈칸에 알맞은 단어 넣기",
    requiredFields: ["question", "answer"],
    optionalFields: ["hint", "korean_pronunciation"],
    answerEnglishOnly: false,
    examples: [
      { game_type: "fill-blank", category: "english", level: "beginner", grade: "adult", tense: "none", question: "I ___ a student.", answer: "am", hint: "나는 학생이다", korean_pronunciation: "앰" },
      { game_type: "fill-blank", category: "english", level: "beginner", grade: "adult", tense: "past", question: "She ___ to school.", answer: "went", hint: "그녀는 학교에 갔다", korean_pronunciation: "웬트" },
    ],
  },
  "sentence-order": {
    label: "📖 문장 순서",
    description: "단어를 올바른 순서로 배열해 문장 만들기",
    requiredFields: ["question", "answer"],
    optionalFields: ["hint", "pronunciation", "example", "example_translation", "korean_pronunciation"],
    answerEnglishOnly: false,
    examples: [
      { game_type: "sentence-order", category: "english", level: "beginner", grade: "adult", tense: "none", question: "I, go, to, school", answer: "I go to school", hint: "I", example: "I go to school every day.", example_translation: "나는 매일 학교에 간다.", korean_pronunciation: "아이 고우 투 스쿨" },
    ],
  },
  "pattern": {
    label: "🔄 패턴 변환",
    description: "한국어 문장을 영어 패턴 문장으로 변환",
    requiredFields: ["question", "answer"],
    optionalFields: ["hint", "korean_pronunciation"],
    answerEnglishOnly: false,
    examples: [
      { game_type: "pattern", category: "english", level: "beginner", grade: "adult", tense: "present", question: "나는 사과를 좋아해.", answer: "I like apples.", hint: "I like + 명사 패턴", korean_pronunciation: "아이 라이크 애플스" },
    ],
  },
  "timed-quiz": {
    label: "⏱️ 시간제한 퀴즈",
    description: "제한 시간 안에 영어 문제 빠르게 풀기",
    requiredFields: ["question", "answer"],
    optionalFields: ["pronunciation", "korean_pronunciation", "example", "example_translation"],
    answerEnglishOnly: true,
    examples: [
      { game_type: "timed-quiz", category: "english", level: "intermediate", grade: "adult", tense: "none", question: "중요한", answer: "important", pronunciation: "/ɪmˈpɔːrtənt/", korean_pronunciation: "임포턴트", example: "This is important.", example_translation: "이것은 중요하다." },
    ],
  },
  "pattern-expansion": {
    label: "📈 문장 확장",
    description: "짧은 문장을 5단계로 점진적 확장 (step1~step5 필수)",
    requiredFields: ["step1_ko", "step1_en", "step2_ko", "step2_en", "step3_ko", "step3_en", "step4_ko", "step4_en", "step5_ko", "step5_en"],
    optionalFields: [],
    answerEnglishOnly: false,
    examples: [
      {
        game_type: "pattern-expansion", category: "english", level: "beginner", grade: "adult", tense: "none",
        step1_ko: "나는 먹는다.", step1_en: "I eat.",
        step2_ko: "나는 밥을 먹는다.", step2_en: "I eat rice.",
        step3_ko: "나는 식당에서 밥을 먹는다.", step3_en: "I eat rice at a restaurant.",
        step4_ko: "나는 친구랑 식당에서 밥을 먹는다.", step4_en: "I eat rice at a restaurant with my friend.",
        step5_ko: "나는 어제 친구랑 식당에서 밥을 먹었다.", step5_en: "I ate rice at a restaurant with my friend yesterday.",
      },
    ],
  },
  "shadowing": {
    label: "🎤 따라 말하기",
    description: "영어 문장을 듣고 그대로 따라 말하기",
    requiredFields: ["question", "answer"],
    optionalFields: ["example", "example_translation"],
    answerEnglishOnly: false,
    examples: [
      { game_type: "shadowing", category: "english", level: "intermediate", grade: "adult", tense: "none", question: "연습이 완벽을 만든다", answer: "Practice makes perfect.", example: "Practice makes perfect.", example_translation: "연습이 완벽을 만든다." },
    ],
  },
};

// 유효한 값 목록
const VALID_CATEGORIES = ["english", "school"];
const VALID_LEVELS = ["beginner", "intermediate", "advanced"];
const VALID_GRADES = ["elem34", "elem56", "middle1", "middle2", "middle3", "high", "toeic", "adult"];
const VALID_TENSES = ["present", "past", "future", "none"];

// CSV 파서 (RFC 4180 준수, UTF-8 BOM 처리)
export function parseCsv(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  const rows = [];
  let current = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        current.push(field);
        field = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && next === '\n') i++;
        current.push(field);
        field = '';
        if (current.some(c => c.trim() !== '')) rows.push(current);
        current = [];
      } else {
        field += char;
      }
    }
  }
  if (field !== '' || current.length > 0) {
    current.push(field);
    if (current.some(c => c.trim() !== '')) rows.push(current);
  }

  return rows;
}

// 헤더와 행을 객체 배열로 변환
export function parseCsvToObjects(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { headers: [], objects: [] };

  const headers = rows[0].map(h => h.trim());
  const objects = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = (row[j] || '').trim();
    }
    objects.push({ _rowIndex: i + 1, ...obj });
  }

  return { headers, objects };
}

// 행 검증
export function validateRow(row) {
  const errors = [];

  if (!row.game_type) {
    errors.push("game_type 누락");
    return { errors };
  }

  if (!SUPPORTED_GAME_TYPES.includes(row.game_type)) {
    errors.push(`지원되지 않는 game_type: ${row.game_type}`);
    return { errors };
  }

  if (!row.category) {
    errors.push("category 누락 (english 또는 school)");
  } else if (!VALID_CATEGORIES.includes(row.category)) {
    errors.push(`잘못된 category: ${row.category}`);
  }

  if (!row.level) {
    errors.push("level 누락 (beginner, intermediate, advanced)");
  } else if (!VALID_LEVELS.includes(row.level)) {
    errors.push(`잘못된 level: ${row.level}`);
  }

  if (row.grade && !VALID_GRADES.includes(row.grade)) {
    errors.push(`잘못된 grade: ${row.grade}`);
  }

  if (row.tense && !VALID_TENSES.includes(row.tense)) {
    errors.push(`잘못된 tense: ${row.tense}`);
  }

  const format = GAME_CSV_FORMATS[row.game_type];
  if (format) {
    for (const f of format.requiredFields) {
      if (!row[f] || !String(row[f]).trim()) {
        errors.push(`${f} 누락`);
      }
    }

    if (format.answerEnglishOnly && row.answer) {
      if (!/^[a-zA-Z\s'-]+$/.test(String(row.answer).trim())) {
        errors.push("정답에 영어 외 문자 포함");
      }
    }
  }

  return { errors };
}

// 중복 검사용 키 생성
export function getDedupeKey(row) {
  if (row.game_type === "pattern-expansion") {
    return `${row.game_type}_${row.step1_en || ''}_${row.step5_en || ''}`;
  }
  return `${row.game_type}_${(row.question || '').trim()}_${(row.answer || '').trim()}`;
}

// CSV 템플릿 문자열 생성
export function generateCsvTemplate(gameType) {
  const format = GAME_CSV_FORMATS[gameType];
  if (!format) return null;

  const allColumns = [...COMMON_COLUMNS, ...format.requiredFields, ...format.optionalFields];
  const headerLine = allColumns.join(',');

  const dataLines = format.examples.map(ex =>
    allColumns.map(col => {
      const val = ex[col] || '';
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    }).join(',')
  );

  return [headerLine, ...dataLines].join('\n');
}

// 파일 다운로드 (UTF-8 BOM 포함)
export function downloadCsv(filename, content) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// CSV 행을 AIContentDraft 객체로 변환
export function rowToDraft(row, batchId, csvFileName, userId) {
  const draft = {
    batch_id: batchId,
    source_pdf_name: csvFileName || '',
    source_file_url: '',
    source_page: 0,
    game_type: row.game_type,
    category: row.category || 'english',
    level: row.level || 'beginner',
    grade: row.grade || 'adult',
    tense: row.tense || 'none',
    question: row.question || '',
    answer: row.answer || '',
    hint: row.hint || '',
    example: row.example || '',
    example_translation: row.example_translation || '',
    pronunciation: row.pronunciation || '',
    korean_pronunciation: row.korean_pronunciation || '',
    image_url: row.image_url || '',
    step1_ko: row.step1_ko || '',
    step1_en: row.step1_en || '',
    step2_ko: row.step2_ko || '',
    step2_en: row.step2_en || '',
    step3_ko: row.step3_ko || '',
    step3_en: row.step3_en || '',
    step4_ko: row.step4_ko || '',
    step4_en: row.step4_en || '',
    step5_ko: row.step5_ko || '',
    step5_en: row.step5_en || '',
    original_text: '',
    validation_results: '',
    review_status: 'pending',
    is_supplemented: false,
    registered: false,
  };

  if (userId) draft.created_by = userId;

  return draft;
}