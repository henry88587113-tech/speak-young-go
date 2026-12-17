/**
 * fsrs.js — 오답노트 망각곡선(FSRS) 자동 복습 화면 문구
 * 표 형식: "키": [한국어, 영어, 일본어, 중국어, 스페인어, 베트남어]
 *
 * {n} · {when} · {today} · {soon} 는 화면에서 값으로 바뀐다.
 */
export default {
  // ── 오늘 복습 배지·시작 버튼 ──────────────────────────────
  "fsrs.title": ["📅 오늘 복습할 문제 {n}개", "📅 {n} to review today", "📅 今日の復習 {n}問", "📅 今天要复习 {n} 题", "📅 {n} para repasar hoy", "📅 Hôm nay có {n} câu cần ôn"],
  "fsrs.titleDone": ["✅ 오늘 복습 다 했어요", "✅ Today's review is done", "✅ 今日の復習は完了", "✅ 今天的复习已完成", "✅ Repaso de hoy completado", "✅ Đã ôn xong hôm nay"],
  "fsrs.none": ["오늘 복습할 문제가 없어요", "Nothing to review today", "今日の復習はありません", "今天没有要复习的题", "Hoy no hay nada que repasar", "Hôm nay không có câu cần ôn"],
  "fsrs.start": ["지금 복습 시작", "Start reviewing now", "今すぐ復習する", "现在开始复习", "Empezar a repasar", "Bắt đầu ôn ngay"],
  "fsrs.startN": ["지금 복습 시작 ({n})", "Start reviewing now ({n})", "今すぐ復習する ({n})", "现在开始复习 ({n})", "Empezar a repasar ({n})", "Bắt đầu ôn ngay ({n})"],
  "fsrs.plan": ["오늘 {today}개 · 이번 주 {soon}개 · 그 뒤 {later}개", "Today {today} · this week {soon} · later {later}", "今日 {today}問 · 今週 {soon}問 · その後 {later}問", "今天 {today} 题 · 本周 {soon} 题 · 以后 {later} 题", "Hoy {today} · esta semana {soon} · después {later}", "Hôm nay {today} · tuần này {soon} · sau đó {later}"],
  "fsrs.totalCards": ["오답 {total}개 · 다음 복습까지 남은 문제 {later}개", "{total} wrong answers · {later} later", "誤答 {total}問 · 後で復習 {later}問", "错题 {total} 题 · 以后复习 {later} 题", "{total} errores · {later} más adelante", "{total} câu sai · {later} câu sau"],

  // ── 카드 한 장의 예정일 ───────────────────────────────────
  "fsrs.due.now": ["지금 복습", "Review now", "今すぐ復習", "现在复习", "Repasar ahora", "Ôn ngay"],
  "fsrs.due.min": ["{n}분 뒤", "in {n} min", "{n}分後", "{n} 分钟后", "en {n} min", "{n} phút nữa"],
  "fsrs.due.hour": ["{n}시간 뒤", "in {n} h", "{n}時間後", "{n} 小时后", "en {n} h", "{n} giờ nữa"],
  "fsrs.due.day": ["{n}일 뒤", "in {n} day(s)", "{n}日後", "{n} 天后", "en {n} día(s)", "{n} ngày nữa"],
  "fsrs.due.week": ["{n}주 뒤", "in {n} week(s)", "{n}週間後", "{n} 周后", "en {n} semana(s)", "{n} tuần nữa"],
  "fsrs.due.month": ["{n}개월 뒤", "in {n} month(s)", "{n}か月後", "{n} 个月后", "en {n} mes(es)", "{n} tháng nữa"],
  "fsrs.due.year": ["{n}년 뒤", "in {n} year(s)", "{n}年後", "{n} 年后", "en {n} año(s)", "{n} năm nữa"],

  // ── 평가 버튼 ─────────────────────────────────────────────
  "fsrs.rating.again": ["다시", "Again", "もう一度", "重来", "Otra vez", "Lại"],
  "fsrs.rating.hard": ["어려움", "Hard", "難しい", "困难", "Difícil", "Khó"],
  "fsrs.rating.good": ["좋음", "Good", "良い", "良好", "Bien", "Tốt"],
  "fsrs.rating.easy": ["쉬움", "Easy", "簡単", "简单", "Fácil", "Dễ"],
  "fsrs.rating.hint": ["얼마나 잘 기억했나요?", "How well did you remember?", "どのくらい覚えていましたか？", "你记得多清楚？", "¿Qué tan bien lo recordaste?", "Bạn nhớ tốt đến đâu?"],

  // ── 복습 결과 안내 ────────────────────────────────────────
  "fsrs.next": ["다음 복습: {when}", "Next review: {when}", "次回の復習: {when}", "下次复习：{when}", "Próximo repaso: {when}", "Ôn lại: {when}"],
  "fsrs.graduated": ["🎓 외운 문제 — 오답노트에서 졸업!", "🎓 Memorized — graduated from the notebook!", "🎓 覚えた！間違いノートを卒業", "🎓 已记住，错题本毕业！", "🎓 ¡Memorizado! Sale del cuaderno", "🎓 Đã nhớ — rời sổ câu sai!"],
  "fsrs.againLater": ["조금 뒤에 다시 보여 줄게요", "We'll show it again soon", "しばらくしてまた出します", "稍后再给你看", "Lo verás de nuevo pronto", "Sẽ cho bạn xem lại sớm"],
  "fsrs.state.new": ["새 문제", "New", "初回", "新题", "Nueva", "Câu mới"],
  "fsrs.state.learning": ["익히는 중", "Learning", "学習中", "学习中", "Aprendiendo", "Đang học"],
  "fsrs.state.review": ["복습 중", "In review", "復習中", "复习中", "En repaso", "Đang ôn"],
  "fsrs.state.relearning": ["다시 익히는 중", "Relearning", "再学習中", "重新学习", "Reaprendiendo", "Đang học lại"],

  // ── 복습 화면·완료 화면 ───────────────────────────────────
  "fsrs.quizTitle": ["망각곡선 복습", "Spaced review", "忘却曲線の復習", "遗忘曲线复习", "Repaso espaciado", "Ôn theo đường cong quên"],
  "fsrs.quizSub": ["잊을 때가 된 문제만 골랐어요", "Only the questions you may have forgotten", "忘れかけの問題だけを選びました", "只选了快忘记的题", "Solo las que puedes haber olvidado", "Chỉ những câu bạn có thể đã quên"],
  "fsrs.doneTitle": ["오늘 복습 완료", "Today's review complete", "今日の復習は完了", "今天复习完成", "Repaso de hoy completado", "Hoàn thành ôn hôm nay"],
  "fsrs.doneReview": ["복습한 문제 {n}개", "{n} reviewed", "復習した問題 {n}問", "复习了 {n} 题", "{n} repasadas", "Đã ôn {n} câu"],
  "fsrs.doneNext": ["다음 복습까지 남은 문제 {n}개", "{n} left for later", "次回までの残り {n}問", "以后复习还剩 {n} 题", "Quedan {n} para después", "Còn {n} câu cho lần sau"],
};
