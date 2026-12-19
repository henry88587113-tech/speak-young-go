/**
 * usageGuidesI18n.js — [❓ 사용법] 안내 내용의 다국어 번역(게임 허브 games 안내)
 *
 * usageGuides.js 의 한국어 원문(id: "games")을 화면 언어에 맞춰 바꿔 끼운다.
 * 번역이 없는 화면 안내는 한국어 원문 그대로 둔다(모달 틀·버튼 라벨은 i18n으로 번역).
 */
const GAMES = {
  en: {
    title: "Learning games (15 types)",
    eyebrow: "Students · Parents",
    intro: "Playing games makes English words and sentences stick. Each game takes only 3–5 minutes.",
    steps: [
      "① Tap a game card to start right away (words, synonyms, word in context, fill in the blank, listening, typing, sentence order, mock exam and more).",
      "② When you sign in, your score and accuracy are saved and you can see your growth graph in [My records].",
      "③ Missed questions automatically go to the [📝 Mistake notebook] — retrying only those makes you improve fast.",
      "④ You can also speak English with the [AI teacher Ava] at the top. There are 5 free tries.",
    ],
    tip: "Don't overdo it: 3 games + 5 review questions a day works best. Parents only need to look at [My records].",
    kakao: ({ url }) => `[YoungGo · Learning games guide]
① Open the link below in your phone browser
   ${url("/games")}
② Today, just pick 3 games (3–5 minutes each)
③ Missed questions automatically collect in the [Mistake notebook] → retry 5 a day
④ Check your score and accuracy in [My records]
⑤ Talk with AI teacher Ava in English (5 free tries)
※ Works right in your phone browser, no install.`,
  },
  ja: {
    title: "学習ゲーム（15種類）",
    eyebrow: "生徒・保護者",
    intro: "ゲームをすると英単語・英文が自然に身につきます。1ゲームは3〜5分で終わります。",
    steps: [
      "① ゲームカードを一つ押すとすぐに始まります（単語・類義語・文脈語彙・穴埋め・聞き取り・タイピング・文の並べ替え・模擬試験など）。",
      "② ログインするとスコアと正答率が保存され、[学習記録]で成長グラフを見られます。",
      "③ 間違えた問題は自動で[📝 間違いノート]にたまります — そこだけ解き直すと実力がぐんぐん伸びます。",
      "④ 上の[AIの先生 Ava]と英語で話すこともできます。無料体験は5回です。",
    ],
    tip: "欲張らず、1日3ゲーム＋復習5問が一番伸びます。保護者の方は[学習記録]だけ見れば大丈夫です。",
    kakao: ({ url }) => `[ヤングゴ・学習ゲーム案内]
① スマホのブラウザで下のリンクを開く
   ${url("/games")}
② 今日はゲームを3つだけ選ぼう（1ゲーム3〜5分）
③ 間違えた問題は自動で[間違いノート]へ → 1日5問だけ復習
④ スコアと正答率は[学習記録]で確認
⑤ AIの先生Avaと英語で話してみる（無料体験5回）
※ インストールなしでスマホですぐ使えます。`,
  },
  zh: {
    title: "学习游戏（15种）",
    eyebrow: "学生 · 家长",
    intro: "玩游戏就能自然记住英语单词和句子。每局只需 3~5 分钟。",
    steps: [
      "① 点任一游戏卡片即可开始（单词、同义词、语境词汇、填空、听力、打字、句子排序、模拟考试等）。",
      "② 登录后会保存分数和正确率，可在[我的学习记录]查看成长曲线。",
      "③ 答错的题会自动收集到[📝 错题本]——只重做错题，进步更快。",
      "④ 还可以在上方[AI 老师 Ava]用英语直接对话。免费体验 5 次。",
    ],
    tip: "不要贪多，每天 3 局游戏 + 5 道错题效果最好。家长只需看[我的学习记录]。",
    kakao: ({ url }) => `[YoungGo · 学习游戏指南]
① 用手机浏览器打开下方链接
   ${url("/games")}
② 今天只选 3 个游戏（每局 3~5 分钟）
③ 答错的题会自动收进[错题本] → 每天重做 5 道
④ 在[我的学习记录]查看分数和正确率
⑤ 和 AI 老师 Ava 用英语对话（免费体验 5 次）
※ 无需安装，手机浏览器直接可用。`,
  },
  es: {
    title: "Juegos de aprendizaje (15 tipos)",
    eyebrow: "Estudiantes · Padres",
    intro: "Jugando se memorizan las palabras y frases en inglés casi sin darte cuenta. Cada juego dura 3–5 minutos.",
    steps: [
      "① Toca una tarjeta de juego para empezar al instante (palabras, sinónimos, palabra en contexto, completar, escuchar, escribir, ordenar frases, examen simulado y más).",
      "② Al iniciar sesión se guardan tu puntuación y acierto, y ves tu gráfica de progreso en [Mis registros].",
      "③ Las preguntas falladas se acumulan solas en el [📝 Cuaderno de errores]: repetir solo esas te hace mejorar rápido.",
      "④ También puedes hablar en inglés con la [profesora de IA Ava] arriba. Hay 5 intentos gratis.",
    ],
    tip: "Sin exagerar: 3 juegos + 5 preguntas de repaso al día es lo que mejor funciona. Los padres solo necesitan mirar [Mis registros].",
    kakao: ({ url }) => `[YoungGo · Guía de juegos de aprendizaje]
① Abre el enlace de abajo en el navegador del móvil
   ${url("/games")}
② Hoy elige solo 3 juegos (3–5 min cada uno)
③ Las falladas pasan solas al [Cuaderno de errores] → repasa 5 al día
④ Mira tu puntuación y acierto en [Mis registros]
⑤ Habla en inglés con la profesora de IA Ava (5 intentos gratis)
※ Funciona en el móvil sin instalar nada.`,
  },
  vi: {
    title: "Trò chơi học tập (15 loại)",
    eyebrow: "Học viên · Phụ huynh",
    intro: "Chơi game là tự khắc nhớ từ và câu tiếng Anh. Mỗi ván chỉ mất 3–5 phút.",
    steps: [
      "① Bấm vào một thẻ trò chơi là bắt đầu ngay (từ vựng, từ đồng nghĩa, từ theo ngữ cảnh, điền chỗ trống, nghe, gõ phím, sắp xếp câu, thi thử...).",
      "② Đăng nhập thì điểm và tỷ lệ đúng được lưu, xem biểu đồ tiến bộ ở [Kết quả học tập].",
      "③ Câu sai tự động được gom vào [📝 Sổ câu sai] — chỉ làm lại câu sai sẽ tiến bộ rất nhanh.",
      "④ Còn có thể nói tiếng Anh trực tiếp với [Giáo viên AI Ava] ở phía trên. Dùng thử miễn phí 5 lần.",
    ],
    tip: "Đừng tham nhiều: mỗi ngày 3 ván + 5 câu sai là hiệu quả nhất. Phụ huynh chỉ cần xem [Kết quả học tập].",
    kakao: ({ url }) => `[YoungGo · Hướng dẫn trò chơi học tập]
① Mở liên kết dưới đây bằng trình duyệt điện thoại
   ${url("/games")}
② Hôm nay chỉ chọn 3 ván (mỗi ván 3–5 phút)
③ Câu sai tự vào [Sổ câu sai] → mỗi ngày làm lại 5 câu
④ Xem điểm và tỷ lệ đúng ở [Kết quả học tập]
⑤ Nói tiếng Anh với giáo viên AI Ava (5 lần miễn phí)
※ Không cần cài đặt, dùng ngay trên điện thoại.`,
  },
  id: {
    title: "Game pembelajaran (15 jenis)",
    eyebrow: "Siswa · Orang tua",
    intro: "Dengan bermain game, kosakata dan kalimat bahasa Inggris langsung tersimpan. Satu game cukup 3–5 menit.",
    steps: [
      "① Ketuk kartu game untuk langsung mulai (kosakata, sinonim, kata dalam konteks, isian rumpang, mendengar, mengetik, menyusun kalimat, ujian simulasi, dll.).",
      "② Jika masuk, skor dan akurasi tersimpan, dan grafik kemajuanmu bisa dilihat di [Catatan belajar saya].",
      "③ Soal yang salah otomatis terkumpul di [📝 Buku catatan salah] — dengan mengulang hanya soal salah, kemampuanmu cepat naik.",
      "④ Kamu juga bisa mengobrol dalam bahasa Inggris dengan [Guru AI Ava] di bagian atas. Ada 5 kali coba gratis.",
    ],
    tip: "Jangan berlebihan: 3 game + 5 soal ulangan setiap hari paling efektif. Orang tua cukup melihat [Catatan belajar saya].",
    kakao: ({ url }) => `[YoungGo · Panduan game belajar]
① Buka tautan di bawah ini di browser ponsel
   ${url("/games")}
② Hari ini pilih 3 game saja (masing-masing 3–5 menit)
③ Soal yang salah otomatis masuk ke [Buku catatan salah] → ulang 5 soal per hari
④ Lihat skor dan akurasi di [Catatan belajar saya]
⑤ Ngobrol bahasa Inggris dengan Guru AI Ava (5 kali coba gratis)
※ Bisa langsung dipakai di ponsel tanpa memasang aplikasi.`,
  },
};

export function localizeGuide(guide, lang) {
  if (!guide) return guide;
  if (guide.id === "games" && GAMES[lang]) {
    return { ...guide, ...GAMES[lang] };
  }
  return guide;
}
