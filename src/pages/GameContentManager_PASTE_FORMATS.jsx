// 게임별 붙여넣기 형식
const PASTE_FORMATS = {
  "image-click": {
    label: "🖼️ 이미지 클릭",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "card-flip": {
    label: "🃏 카드 뒤집기",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "typing": {
    label: "⌨️ 타이핑 연습",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "spelling": {
    label: "🔤 스펠링 조합",
    format: "한국어뜻, 영어단어, 힌트, 한글발음\n예시:\n사랑, love, l 로 시작 4 글자, 러브",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "fill-blank": {
    label: "📝 빈칸 채우기",
    format: "빈칸문장 (___표시), 정답, 한국어해석, 한글발음\n예시:\nI ___ to school., go, 나는 학교에 가., 고우",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "sentence-order": {
    label: "📖 문장 나열",
    format: "문제, 정답, 뜻, 발음기호, 예문, 예문번역, 힌트\n예시:\nI go to school, I go to school, 나는 학교에 가요, /aɪ goʊ tə skuːl/, I go to school., 나는 학교에 가요., i\nShe eats a snack, She eats a snack, 그녀는 과자를 먹어요, /ʃiː iːts ə snæk/, She eats a snack., 그녀는 과자를 먹어요., s",
    columns: ["question", "answer", "hint", "pronunciation", "example", "example_translation", "korean_pronunciation"],
  },
  "pattern": {
    label: "🔄 패턴 변환",
    format: "한국어문장, 영어패턴문장, 패턴설명, 한글발음\n예시:\n나는 사과를 좋아해., I like apples., I like+ 명사 패턴, 아이 라잌 애플즈",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "timed-quiz": {
    label: "⏱️ 시간제한 퀴즈",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "pattern-expansion": {
    label: "📈 문장 확장 훈련",
    format: "1 단계 (한국어), 1 단계 (영어), 2 단계 (한국어), 2 단계 (영어), 3 단계 (한국어), 3 단계 (영어), 4 단계 (한국어), 4 단계 (영어), 5 단계 (한국어), 5 단계 (영어)\n예시:\n나는 먹는다., I eat., 나는 밥을 먹는다., I eat rice., 나는 식당에서 밥을 먹는다., I eat rice at a restaurant., 나는 친구랑 식당에서 밥을 먹는다., I eat rice at a restaurant with my friend., 나는 어제 친구랑 식당에서 밥을 먹었다., I ate rice at a restaurant with my friend yesterday.",
    columns: ["step1_ko", "step1_en", "step2_ko", "step2_en", "step3_ko", "step3_en", "step4_ko", "step4_en", "step5_ko", "step5_en"],
  },
};