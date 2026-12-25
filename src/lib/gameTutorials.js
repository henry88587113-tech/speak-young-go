// 2026-12-26 🎮 영고 공통 인터랙티브 튜토리얼 — 15게임 단계·7개 언어 문구·표시 규칙(화면 없는 순수 JS)
//
//  · 이 파일은 JSX 없이 동작하는 순수 모듈이라 qa-gate 테스트에서 그대로 import 한다.
//  · 배틀링고(battlelingo-app) 승인본을 그대로 이식하고, 영고 게임 종류에 맞춰 단계를 다시 썼다.
//  · 처음 1번만 자동 실행: localStorage 키 `syg.tutorial.v1.{gameKey}` 에 "1" 을 저장한다.
//    끝까지 보거나 [건너뛰기 >] 를 누르면 저장되어 다음부터는 바로 게임이 시작된다.
//  · 안전 가드: 실시간 대전 방(liveMatch)에서는 절대 자동으로 띄우지 않는다(수동 [?] 로만).

export const TUTORIAL_LANGS = ["ko", "en", "ja", "zh", "es", "vi", "id"];
export const TUTORIAL_STORAGE_PREFIX = "syg.tutorial.v1.";

export function tutorialLang(lang) {
  const code = String(lang || "ko").trim().toLowerCase().split(/[-_]/)[0];
  return TUTORIAL_LANGS.includes(code) ? code : "ko";
}

function rowToText(row, lang) {
  const idx = TUTORIAL_LANGS.indexOf(tutorialLang(lang));
  const index = idx < 0 ? 0 : idx;
  return row[index] || row[0] || "";
}

// 공통 버튼·화살표 라벨 (7개 언어: ko, en, ja, zh, es, vi, id)
export const TUTORIAL_UI = {
  skip: ["건너뛰기", "Skip", "スキップ", "跳过", "Saltar", "Bỏ qua", "Lewati"],
  next: ["다음", "Next", "次へ", "下一步", "Siguiente", "Tiếp theo", "Lanjut"],
  start: ["시작!", "Start!", "スタート！", "开始！", "¡Empezar!", "Bắt đầu!", "Mulai!"],
  help: ["게임 방법", "How to play", "遊び方", "玩法", "Cómo jugar", "Cách chơi", "Cara bermain"],
  click: ["클릭", "Click", "クリック", "点击", "Toca", "Nhấn", "Klik"],
  type: ["입력", "Type", "入力", "输入", "Escribe", "Gõ", "Ketik"],
  check: ["확인", "Look", "確認", "查看", "Observa", "Xem", "Lihat"],
};

export function tutorialUi(key, lang = "ko") {
  const row = TUTORIAL_UI[key];
  if (!row) return String(key || "");
  return rowToText(row, lang);
}

// 게임별 단계 — target 은 게임 화면 요소의 `data-tutorial="…"` 값과 정확히 같아야 한다.
// arrow 는 TUTORIAL_UI 의 라벨 키(click · type · check) 중 하나.
// text 순서는 TUTORIAL_LANGS: [ko, en, ja, zh, es, vi, id]
export const GAME_TUTORIALS = {
  // ── 1. 이미지 단어 맞추기 ───────────────────────────────────────────────
  image_click: {
    steps: [
      {
        target: "ic-prompt",
        arrow: "check",
        text: [
          "그림을 보고 알맞은 영어 단어를 떠올려요!",
          "Look at the picture and think of the right English word!",
          "絵を見て、合う英語の単語を思い浮かべましょう！",
          "看图片，想一想对应的英语单词！",
          "¡Mira la imagen y piensa en la palabra en inglés correcta!",
          "Quan sát hình và nghĩ đến từ tiếng Anh phù hợp!",
          "Lihat gambarnya dan pikirkan kata bahasa Inggris yang tepat!",
        ],
      },
      {
        target: "ic-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 그림에 맞는 단어 하나를 누르세요!",
          "Tap the one word among the four choices that matches the picture!",
          "4つの選択肢の中から、絵に合う単語を1つ押しましょう！",
          "从四个选项中点击与图片相符的一个单词！",
          "¡Toca la palabra entre las cuatro opciones que coincide con la imagen!",
          "Trong bốn đáp án, hãy nhấn từ phù hợp với hình!",
          "Dari empat pilihan, ketuk satu kata yang cocok dengan gambarnya!",
        ],
      },
    ],
  },

  // ── 2. 카드 뒤집기 ──────────────────────────────────────────────────────
  card_flip: {
    steps: [
      {
        target: "cf-card",
        arrow: "click",
        text: [
          "? 가 있는 카드를 누르면 카드가 뒤집혀요!",
          "Tap a card with ? and it flips over!",
          "? のカードを押すと、カードがめくれます！",
          "点击带 ? 的卡片，卡片就会翻开！",
          "¡Toca una tarjeta con ? y se voltea!",
          "Nhấn thẻ có dấu ? là thẻ sẽ lật ra!",
          "Ketuk kartu bertanda ? dan kartunya akan terbuka!",
        ],
      },
      {
        target: "cf-grid",
        arrow: "check",
        text: [
          "영어 카드와 뜻이 맞는 한국어 카드를 짝지어요. 6쌍을 다 맞추면 끝!",
          "Pair each English card with the Korean card that has the same meaning. Match all 6 pairs to finish!",
          "英語のカードと意味が合う韓国語のカードをペアにしましょう。6組そろえば終わり！",
          "把英语卡片和意思相同的韩语卡片配成一对，凑齐6对就完成！",
          "Empareja cada tarjeta en inglés con la tarjeta en coreano del mismo significado. ¡Completa los 6 pares!",
          "Ghép thẻ tiếng Anh với thẻ tiếng Hàn có cùng nghĩa. Ghép đủ 6 cặp là xong!",
          "Pasangkan kartu bahasa Inggris dengan kartu Korea yang artinya sama. Cocokkan 6 pasang untuk selesai!",
        ],
      },
    ],
  },

  // ── 3. 타이핑 연습 ──────────────────────────────────────────────────────
  typing: {
    steps: [
      {
        target: "typing-prompt",
        arrow: "check",
        text: [
          "한국어 뜻과 그림을 보고 알맞은 영어 단어를 떠올려요!",
          "Look at the Korean meaning and the picture, and think of the English word!",
          "韓国語の意味と絵を見て、合う英語の単語を思い浮かべましょう！",
          "看韩语意思和图片，想一想对应的英语单词！",
          "¡Mira el significado en coreano y la imagen, y piensa en la palabra en inglés!",
          "Nhìn nghĩa tiếng Hàn và hình ảnh, nghĩ đến từ tiếng Anh phù hợp!",
          "Lihat arti bahasa Korea dan gambarnya, lalu pikirkan kata bahasa Inggrisnya!",
        ],
      },
      {
        target: "typing-input",
        arrow: "type",
        text: [
          "입력칸에 영어 단어를 치고 Enter(↵)를 눌러요!",
          "Type the English word in the box and press Enter (↵)!",
          "入力欄に英語の単語を入力して Enter（↵）を押しましょう！",
          "在输入框里打出英语单词，然后按 Enter（↵）！",
          "¡Escribe la palabra en inglés en el cuadro y pulsa Enter (↵)!",
          "Gõ từ tiếng Anh vào ô rồi nhấn Enter (↵)!",
          "Ketik kata bahasa Inggrisnya di kotak lalu tekan Enter (↵)!",
        ],
      },
    ],
  },

  // ── 4. 스펠링 맞추기 ────────────────────────────────────────────────────
  spelling: {
    steps: [
      {
        target: "spelling-prompt",
        arrow: "check",
        text: [
          "뜻에 맞는 영어 단어의 철자를 생각해요!",
          "Think of the spelling of the English word that matches the meaning!",
          "意味に合う英語の単語のつづりを考えましょう！",
          "想一想与意思对应的英语单词怎么拼写！",
          "¡Piensa cómo se escribe en inglés la palabra que corresponde al significado!",
          "Nghĩ đến cách viết của từ tiếng Anh phù hợp với nghĩa!",
          "Pikirkan ejaan kata bahasa Inggris yang sesuai dengan artinya!",
        ],
      },
      {
        target: "spelling-tiles",
        arrow: "click",
        text: [
          "글자 타일을 순서대로 눌러 단어를 조합해요!",
          "Tap the letter tiles in order to build the word!",
          "文字タイルを順番に押して単語を作りましょう！",
          "按顺序点击字母块来拼出单词！",
          "¡Toca las fichas de letras en orden para formar la palabra!",
          "Nhấn các ô chữ theo thứ tự để ghép thành từ!",
          "Ketuk ubin huruf sesuai urutan untuk menyusun kata!",
        ],
      },
      {
        target: "spelling-assembled",
        arrow: "check",
        text: [
          "조합한 글자를 누르면 다시 되돌릴 수 있어요!",
          "Tap a letter you already placed to send it back!",
          "組み立てた文字を押せば元に戻せます！",
          "点击已经放好的字母就能把它退回去！",
          "¡Toca una letra ya colocada para devolverla!",
          "Nhấn vào chữ đã ghép để trả nó lại!",
          "Ketuk huruf yang sudah dipasang untuk mengembalikannya!",
        ],
      },
    ],
  },

  // ── 5. 빈칸 채우기 ──────────────────────────────────────────────────────
  fill_blank: {
    steps: [
      {
        target: "fillblank-prompt",
        arrow: "check",
        text: [
          "빈칸 ___ 이 있는 문장을 잘 읽어 봐요!",
          "Read the sentence with the blank ___ carefully!",
          "空欄 ___ のある文をよく読みましょう！",
          "仔细读一读带有空格 ___ 的句子！",
          "¡Lee bien la frase con el hueco ___!",
          "Đọc kỹ câu có chỗ trống ___!",
          "Baca kalimat dengan bagian kosong ___ dengan teliti!",
        ],
      },
      {
        target: "fillblank-choices",
        arrow: "click",
        text: [
          "빈칸에 들어갈 알맞은 표현 하나를 누르세요!",
          "Tap the one expression that fits the blank!",
          "空欄に入る正しい表現を1つ押しましょう！",
          "点击适合填进空格的一个表达！",
          "¡Toca la expresión que encaja en el hueco!",
          "Nhấn vào một cụm từ phù hợp để điền vào chỗ trống!",
          "Ketuk satu ungkapan yang cocok untuk bagian kosong!",
        ],
      },
    ],
  },

  // ── 6. 문장 순서 맞추기 ─────────────────────────────────────────────────
  sentence_order: {
    steps: [
      {
        target: "so-bank",
        arrow: "click",
        text: [
          "한국어 뜻에 맞는 영어 문장이 되도록 단어를 순서대로 눌러요!",
          "Tap the words in order to build the English sentence that matches the Korean meaning!",
          "韓国語の意味に合う英語の文になるよう、単語を順番に押しましょう！",
          "按顺序点击单词，拼出符合韩语意思的英语句子！",
          "¡Toca las palabras en orden para formar la frase en inglés que coincide con el significado en coreano!",
          "Nhấn các từ theo thứ tự để tạo câu tiếng Anh khớp với nghĩa tiếng Hàn!",
          "Ketuk kata-kata sesuai urutan untuk menyusun kalimat bahasa Inggris yang sesuai arti bahasa Korea!",
        ],
      },
      {
        target: "so-placed",
        arrow: "check",
        text: [
          "위 칸에 단어가 차례대로 쌓여요. 틀린 단어를 누르면 다시 뺄 수 있어요!",
          "Placed words stack up in the box above. Tap a word to take it back out!",
          "上の枠に単語が順番に並びます。置いた単語を押せば戻せます！",
          "单词会依次排在上面的框里。点击放好的单词可以把它拿下来！",
          "Las palabras se van colocando en el recuadro de arriba. ¡Toca una para quitarla!",
          "Các từ xếp dần vào ô phía trên. Nhấn vào từ đã xếp để lấy ra lại!",
          "Kata-kata tersusun di kotak atas. Ketuk kata yang sudah dipasang untuk mengeluarkannya lagi!",
        ],
      },
      {
        target: "so-check",
        arrow: "click",
        text: [
          "다 넣었으면 [확인]을 눌러 채점해요!",
          "When all words are in, tap [Check] to grade!",
          "全部入れたら [確認] を押して採点しましょう！",
          "全部放好后按[确认]来判分！",
          "Cuando estén todas, ¡pulsa [Comprobar] para corregir!",
          "Đủ các từ rồi thì bấm [Kiểm tra] để chấm!",
          "Kalau semua sudah masuk, tekan [Periksa] untuk dinilai!",
        ],
      },
    ],
  },

  // ── 7. 문장 패턴 바꾸기 ─────────────────────────────────────────────────
  pattern: {
    steps: [
      {
        target: "pattern-prompt",
        arrow: "check",
        text: [
          "기본 패턴 문장을 보고, 바뀐 단어를 넣어 완성된 문장을 소리 내어 말해요!",
          "Look at the base pattern and say the completed sentence aloud with the new word!",
          "基本パターンの文を見て、変わった単語を入れた完成文を声に出して言いましょう！",
          "看基本句型，把换上的单词套进去，大声读出完整的句子！",
          "¡Mira el patrón base y di en voz alta la frase completa con la palabra cambiada!",
          "Xem câu mẫu cơ bản rồi đọc to câu hoàn chỉnh với từ đã thay!",
          "Lihat pola dasarnya, lalu ucapkan kalimat lengkap dengan kata yang diganti!",
        ],
      },
      {
        target: "pattern-next",
        arrow: "click",
        text: [
          "말했으면 [말했어요! 다음] 버튼을 눌러요!",
          "When you've said it, tap [Said it! Next]!",
          "言えたら「言えました！次へ」ボタンを押しましょう！",
          "说完后就按[说完了！下一个]按钮！",
          "Cuando lo hayas dicho, ¡pulsa [¡Dicho! Siguiente]!",
          "Nói xong rồi thì bấm nút [Đã nói! Tiếp]!",
          "Kalau sudah diucapkan, tekan tombol [Said it! Next]!",
        ],
      },
    ],
  },

  // ── 8. 시간 제한 퀴즈 ───────────────────────────────────────────────────
  timed_quiz: {
    steps: [
      {
        target: "timedquiz-prompt",
        arrow: "check",
        text: [
          "뜻에 맞는 영어 단어를 빠르게 떠올려요! 문제마다 10초 안에!",
          "Quickly think of the English word that matches the meaning! 10 seconds per question!",
          "意味に合う英語の単語をすばやく思い浮かべましょう！1問10秒！",
          "快速想出与意思对应的英语单词！每题10秒！",
          "¡Piensa rápido en la palabra en inglés que corresponde al significado! ¡10 segundos por pregunta!",
          "Nghĩ nhanh từ tiếng Anh phù hợp với nghĩa! Mỗi câu 10 giây!",
          "Cepat pikirkan kata bahasa Inggris yang sesuai artinya! 10 detik per soal!",
        ],
      },
      {
        target: "timedquiz-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 알맞은 단어 하나를 누르세요!",
          "Tap the one right word among the four choices!",
          "4つの選択肢の中から正しい単語を1つ押しましょう！",
          "从四个选项中点击正确的一个单词！",
          "¡Toca la palabra correcta entre las cuatro opciones!",
          "Nhấn một từ đúng trong bốn đáp án!",
          "Ketuk satu kata yang benar dari empat pilihan!",
        ],
      },
    ],
  },

  // ── 9. 문장 패턴 훈련 (6단계) ───────────────────────────────────────────
  pattern_training: {
    steps: [
      {
        target: "pt-stages",
        arrow: "check",
        text: [
          "6단계로 나눠 같은 문장을 반복해요: 듣기 → 문장 늘리기 → 빈칸 → 단어 배열 → 따라 말하기!",
          "Repeat the same sentence in 6 steps: listen → expand → fill the blank → build the sentence → speak!",
          "6つのステップで同じ文をくり返します：聞く → 文を伸ばす → 穴埋め → 単語並べ → 音読！",
          "分6个阶段反复练同一句话：听 → 扩展句子 → 填空 → 单词排序 → 跟读！",
          "Repite la misma frase en 6 pasos: escuchar → ampliar → completar → ordenar palabras → hablar.",
          "Lặp lại cùng một câu qua 6 bước: nghe → mở rộng câu → điền chỗ trống → xếp từ → nói theo!",
          "Ulangi kalimat yang sama dalam 6 tahap: dengar → perluas → isi rumpang → susun kata → ucapkan!",
        ],
      },
      {
        target: "pt-content",
        arrow: "click",
        text: [
          "지금 단계의 안내를 따르고, 버튼을 누르면 다음 단계로 넘어가요!",
          "Follow the guide on this step, then tap the button to move to the next step!",
          "今のステップの案内に従い、ボタンを押して次のステップへ進みましょう！",
          "按当前阶段的提示操作，点按钮就能进入下一阶段！",
          "Sigue la guía de este paso y pulsa el botón para pasar al siguiente.",
          "Làm theo hướng dẫn của bước này, bấm nút để sang bước tiếp theo!",
          "Ikuti panduan tahap ini, lalu tekan tombol untuk lanjut ke tahap berikutnya!",
        ],
      },
    ],
  },

  // ── 10. 따라 말하기 (쉐도잉) ────────────────────────────────────────────
  shadowing: {
    steps: [
      {
        target: "shadowing-listen",
        arrow: "click",
        text: [
          "원어민 발음을 먼저 들어요!",
          "First, listen to the native pronunciation!",
          "まずネイティブの発音を聴きましょう！",
          "先听一听地道发音！",
          "¡Primero escucha la pronunciación nativa!",
          "Trước tiên hãy nghe phát âm của người bản xứ!",
          "Dengarkan dulu pelafalan penutur asli!",
        ],
      },
      {
        target: "shadowing-record",
        arrow: "click",
        text: [
          "빨간 마이크 버튼을 누르고 들은 문장을 그대로 따라 말해요!",
          "Tap the red mic button and repeat the sentence just as you heard it!",
          "赤いマイクボタンを押して、聴いた文をそのまま真似して言いましょう！",
          "按红色麦克风按钮，照着听到的句子跟读！",
          "¡Pulsa el botón rojo del micrófono y repite la frase tal como la escuchaste!",
          "Nhấn nút mic đỏ rồi lặp lại đúng câu vừa nghe!",
          "Tekan tombol mikrofon merah lalu ulangi kalimatnya persis seperti yang didengar!",
        ],
      },
    ],
  },

  // ── 11. 문장 늘리기 ─────────────────────────────────────────────────────
  pattern_expansion: {
    steps: [
      {
        target: "patternexpansion-prompt",
        arrow: "check",
        text: [
          "한국어 문장을 보고, 이전 단계 문장에 표현을 더해 점점 긴 영어 문장을 만들어요!",
          "Read the Korean sentence and build a longer English sentence step by step from the previous one!",
          "韓国語の文を見て、前のステップの文に表現を足して、だんだん長い英語の文を作りましょう！",
          "看韩语句子，在上一步的句子基础上加上表达，慢慢把英语句子变长！",
          "Lee la frase en coreano y alarga la frase en inglés paso a paso añadiendo a la anterior.",
          "Đọc câu tiếng Hàn và thêm dần vào câu ở bước trước để tạo câu tiếng Anh dài hơn!",
          "Baca kalimat bahasa Korea, lalu tambahkan ungkapan ke kalimat langkah sebelumnya agar makin panjang!",
        ],
      },
      {
        target: "patternexpansion-input",
        arrow: "type",
        text: [
          "영어 문장을 입력하고 [확인]을 눌러요!",
          "Type the English sentence and tap [Check]!",
          "英語の文を入力して [確認] を押しましょう！",
          "输入英语句子后按[确认]！",
          "¡Escribe la frase en inglés y pulsa [Comprobar]!",
          "Gõ câu tiếng Anh vào rồi bấm [Kiểm tra]!",
          "Ketik kalimat bahasa Inggrisnya lalu tekan [Periksa]!",
        ],
      },
    ],
  },

  // ── 12. 단어 빠르게 맞추기 ──────────────────────────────────────────────
  vocab_match: {
    steps: [
      {
        target: "vocabmatch-prompt",
        arrow: "check",
        text: [
          "한국어 뜻을 보고 알맞은 영어 단어를 빠르게 떠올려요!",
          "Look at the Korean meaning and quickly think of the right English word!",
          "韓国語の意味を見て、合う英語の単語をすばやく思い浮かべましょう！",
          "看韩语意思，快速想出对应的英语单词！",
          "¡Mira el significado en coreano y piensa rápido en la palabra en inglés correcta!",
          "Nhìn nghĩa tiếng Hàn và nghĩ nhanh từ tiếng Anh phù hợp!",
          "Lihat arti bahasa Korea dan cepat pikirkan kata bahasa Inggris yang tepat!",
        ],
      },
      {
        target: "vocabmatch-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 뜻이 맞는 단어 하나를 누르세요!",
          "Tap the one word among the four choices that matches the meaning!",
          "4つの選択肢の中から、意味に合う単語を1つ押しましょう！",
          "从四个选项中点击意思对应的一个单词！",
          "¡Toca la palabra entre las cuatro opciones que coincide con el significado!",
          "Trong bốn đáp án, nhấn một từ có nghĩa phù hợp!",
          "Dari empat pilihan, ketuk satu kata yang artinya cocok!",
        ],
      },
    ],
  },

  // ── 13. 동의어 찾기 ─────────────────────────────────────────────────────
  synonym_hunt: {
    steps: [
      {
        target: "synonym-prompt",
        arrow: "check",
        text: [
          "밑줄 친 단어와 뜻이 가장 비슷한 말을 찾아요!",
          "Find the word that is closest in meaning to the underlined word!",
          "下線の単語と意味が最も近い言葉を探しましょう！",
          "找出与画线单词意思最接近的那一个！",
          "¡Busca la palabra que más se parece en significado a la palabra subrayada!",
          "Tìm từ có nghĩa gần nhất với từ được gạch chân!",
          "Temukan kata yang artinya paling mirip dengan kata bergaris bawah!",
        ],
      },
      {
        target: "synonym-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 비슷한 뜻의 단어 하나를 누르세요!",
          "Tap the one word with a similar meaning among the four choices!",
          "4つの選択肢の中から、近い意味の単語を1つ押しましょう！",
          "从四个选项中点击意思相近的一个单词！",
          "¡Toca la palabra de significado parecido entre las cuatro opciones!",
          "Trong bốn đáp án, nhấn một từ có nghĩa tương tự!",
          "Dari empat pilihan, ketuk satu kata yang maknanya mirip!",
        ],
      },
    ],
  },

  // ── 14. 문맥 어휘 ───────────────────────────────────────────────────────
  context_vocab: {
    steps: [
      {
        target: "contextvocab-prompt",
        arrow: "check",
        text: [
          "문장의 빈칸 ___ 에 들어갈 알맞은 단어를 생각해요!",
          "Think of the word that fits the blank ___ in the sentence!",
          "文の空欄 ___ に入る正しい単語を考えましょう！",
          "想一想适合填进句子空格 ___ 的单词！",
          "¡Piensa en la palabra que encaja en el hueco ___ de la frase!",
          "Nghĩ xem từ nào phù hợp với chỗ trống ___ trong câu!",
          "Pikirkan kata yang cocok untuk bagian kosong ___ dalam kalimat!",
        ],
      },
      {
        target: "contextvocab-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 문맥에 맞는 단어 하나를 누르세요!",
          "Tap the one word among the four choices that fits the context!",
          "4つの選択肢の中から、文脈に合う単語を1つ押しましょう！",
          "从四个选项中点击符合上下文的一个单词！",
          "¡Toca la palabra entre las cuatro opciones que encaja en el contexto!",
          "Trong bốn đáp án, nhấn một từ phù hợp với ngữ cảnh!",
          "Dari empat pilihan, ketuk satu kata yang cocok dengan konteksnya!",
        ],
      },
    ],
  },

  // ── 15. 모의고사 ────────────────────────────────────────────────────────
  mock_exam: {
    steps: [
      {
        target: "mockexam-prompt",
        arrow: "check",
        text: [
          "문장 속 빈칸에 들어갈 알맞은 단어를 골라요. 시간 제한은 10분!",
          "Choose the word that fits the blank in the sentence. Time limit: 10 minutes!",
          "文の空欄に入る正しい単語を選びましょう。制限時間は10分！",
          "选出适合填进句中空格的单词。限时10分钟！",
          "Elige la palabra que encaja en el hueco de la frase. ¡Límite: 10 minutos!",
          "Chọn từ phù hợp với chỗ trống trong câu. Giới hạn thời gian: 10 phút!",
          "Pilih kata yang cocok dengan bagian kosong di kalimat. Batas waktu: 10 menit!",
        ],
      },
      {
        target: "mockexam-choices",
        arrow: "click",
        text: [
          "네 개의 보기 중 알맞은 단어 하나를 누르고, 마지막 문제에서 [제출하기]를 눌러요!",
          "Tap the one right word among the four choices, and press [Submit] on the last question!",
          "4つの選択肢から正しい単語を1つ押し、最後の問題で [提出する] を押しましょう！",
          "从四个选项中点击正确的一个单词，最后一题时按[提交]！",
          "¡Toca la palabra correcta entre las cuatro opciones y pulsa [Enviar] en la última pregunta!",
          "Nhấn một từ đúng trong bốn đáp án, và ở câu cuối bấm [Nộp bài]!",
          "Ketuk satu kata yang benar dari empat pilihan, lalu tekan [Kirim] di soal terakhir!",
        ],
      },
    ],
  },
};

export function getGameTutorial(gameKey) {
  return GAME_TUTORIALS[gameKey] || null;
}

export function hasGameTutorial(gameKey) {
  return Boolean(GAME_TUTORIALS[gameKey]);
}

export function tutorialStepCount(gameKey) {
  return GAME_TUTORIALS[gameKey]?.steps?.length || 0;
}

// 0..count-1 로 안전하게 잘라서 돌려준다(없으면 null).
export function tutorialStep(gameKey, index) {
  const steps = GAME_TUTORIALS[gameKey]?.steps || [];
  if (!steps.length) return null;
  const safe = Math.max(0, Math.min(steps.length - 1, Number(index) || 0));
  return steps[safe];
}

export function tutorialStepText(text, lang = "ko") {
  if (Array.isArray(text)) return rowToText(text, lang);
  return String(text || "");
}

export function tutorialArrowLabel(arrow, lang = "ko") {
  return tutorialUi(arrow, lang);
}

// ── localStorage 저장 규칙 (처음 1번만 자동 실행) ─────────────────────────
export function tutorialStorageKey(gameKey) {
  return `${TUTORIAL_STORAGE_PREFIX}${gameKey}`;
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    /* 저장소 접근 불가 */
  }
  return null;
}

export function hasSeenTutorial(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try {
    return store.getItem(tutorialStorageKey(gameKey)) === "1";
  } catch {
    return false;
  }
}

export function markTutorialSeen(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try {
    store.setItem(tutorialStorageKey(gameKey), "1");
    return true;
  } catch {
    return false;
  }
}

export function resetTutorialSeen(gameKey, storage) {
  const store = resolveStorage(storage);
  if (!store || !gameKey) return false;
  try {
    store.removeItem(tutorialStorageKey(gameKey));
    return true;
  } catch {
    return false;
  }
}

// 자동 실행 규칙 — 실시간 대전 방(liveMatch)이나 auto=false 면 무슨 일이 있어도 자동으로 띄우지 않는다.
export function shouldAutoShowTutorial({ gameKey, liveMatch = false, auto = true, storage } = {}) {
  if (!auto || liveMatch) return false;
  if (!hasGameTutorial(gameKey)) return false;
  const store = resolveStorage(storage);
  if (!store) return false; // 서버 렌더·저장소 불가 환경에서는 자동 표시하지 않는다
  return !hasSeenTutorial(gameKey, store);
}

// [다음 >] 한 번 누를 때의 다음 단계 — 마지막이면 finished=true.
export function advanceTutorialStep(index, total) {
  const count = Math.max(1, Number(total) || 1);
  const current = Math.max(0, Math.min(count - 1, Number(index) || 0));
  if (current + 1 >= count) return { index: count - 1, finished: true };
  return { index: current + 1, finished: false };
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

// 스포트라이트·말풍선·화살표 자리 계산(순수 함수 — 화면 없이 테스트).
//  · spot  : 대상 버튼/영역을 감싸는 노란 테두리 구멍
//  · bubble: 대상 아래(공간 없으면 위)에 뜨는 크림색 말풍선
//  · arrow : 대상을 가리키는 노란 화살표 (오른쪽 → 왼쪽 → 위 → 아래 순으로 자리 있는 쪽)
export function resolveTutorialPlacement({
  rect,
  viewport,
  bubble,
  margin = 12,
  gap = 12,
  pad = 8,
  arrowRoom = 112,
} = {}) {
  if (!rect || !viewport) return null;
  const vw = Math.max(1, Number(viewport.width) || 0);
  const vh = Math.max(1, Number(viewport.height) || 0);
  const left = Number(rect.left);
  const top = Number(rect.top);
  const width = Math.max(0, Number(rect.width) || 0);
  const height = Math.max(0, Number(rect.height) || 0);
  if (!Number.isFinite(left) || !Number.isFinite(top)) return null;

  const spotW = Math.min(Math.max(24, vw - 8), Math.max(24, width + pad * 2));
  const spotH = Math.min(Math.max(24, vh - 8), Math.max(24, height + pad * 2));
  const spotLeft = clamp(left - pad, 4, Math.max(4, vw - spotW - 4));
  const spotTop = clamp(top - pad, 4, Math.max(4, vh - spotH - 4));
  const spot = { left: spotLeft, top: spotTop, width: spotW, height: spotH };

  const bubbleW = Math.min(360, Math.max(220, Number(bubble?.width) || 320), Math.max(200, vw - margin * 2));
  const bubbleH = Math.max(90, Number(bubble?.height) || 150);

  const arrowSize = 44;
  const rightRoom = vw - (spotLeft + spotW);
  const leftRoom = spotLeft;
  const topRoom = spotTop;
  const bottomRoom = vh - (spotTop + spotH);
  const belowTop = spotTop + spotH + gap;
  const aboveTop = spotTop - gap - bubbleH;
  const fitsBelow = belowTop + bubbleH <= vh - margin;
  const fitsAbove = aboveTop >= margin;
  const canRight = rightRoom >= arrowRoom;
  const canLeft = leftRoom >= arrowRoom;
  const canTop = topRoom >= arrowSize + 10;
  const canBottom = bottomRoom >= arrowSize + 10;

  let side = "";
  let placement = "";
  if (canRight) side = "right";
  else if (canLeft) side = "left";
  if (side) {
    if (fitsBelow) placement = "below";
    else if (fitsAbove) placement = "above";
    else placement = spotTop + spotH / 2 < vh / 2 ? "below" : "above";
  } else if (canTop && fitsBelow) {
    side = "top";
    placement = "below";
  } else if (canBottom && fitsAbove) {
    side = "bottom";
    placement = "above";
  } else if (canTop) {
    side = "top";
    placement = "above";
  } else if (canBottom) {
    side = "bottom";
    placement = "below";
  } else {
    side = fitsBelow ? "bottom" : "top";
    placement = fitsBelow ? "below" : "above";
  }

  let idealTop = placement === "below" ? belowTop : aboveTop;
  if (placement === "above" && side === "top") idealTop = aboveTop - (arrowSize + gap);
  if (placement === "below" && side === "bottom") idealTop = belowTop + (arrowSize + gap);
  const bubbleTop = clamp(idealTop, margin, Math.max(margin, vh - margin - bubbleH));
  const bubbleLeft = clamp(
    spotLeft + spotW / 2 - bubbleW / 2,
    margin,
    Math.max(margin, vw - margin - bubbleW),
  );
  const bubblePos = { left: bubbleLeft, top: bubbleTop, width: bubbleW, height: bubbleH, placement };

  let arrowLeft = 0;
  let arrowTop = 0;
  if (side === "right") {
    arrowLeft = spotLeft + spotW + 8;
    arrowTop = spotTop + spotH / 2 - arrowSize / 2;
  } else if (side === "left") {
    arrowLeft = spotLeft - 8 - arrowSize;
    arrowTop = spotTop + spotH / 2 - arrowSize / 2;
  } else if (side === "top") {
    arrowLeft = clamp(spotLeft + spotW / 2 - arrowSize / 2, margin, Math.max(margin, vw - margin - arrowSize));
    arrowTop = spotTop - 8 - arrowSize;
  } else {
    arrowLeft = clamp(spotLeft + spotW / 2 - arrowSize / 2, margin, Math.max(margin, vw - margin - arrowSize));
    arrowTop = spotTop + spotH + 8;
  }
  arrowLeft = clamp(arrowLeft, 4, Math.max(4, vw - 4 - arrowSize));
  arrowTop = clamp(arrowTop, 4, Math.max(4, vh - 4 - arrowSize));

  return {
    spot,
    bubble: bubblePos,
    arrow: { side, left: arrowLeft, top: arrowTop, size: arrowSize },
    viewport: { width: vw, height: vh },
  };
}
