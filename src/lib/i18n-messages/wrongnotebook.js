/**
 * wrongnotebook.js — 오답노트(#/wrong-notebook) 화면 문구
 * 표 형식: "키": [한국어, 영어, 일본어, 중국어, 스페인어, 베트남어]
 *
 * 복습 스케줄(망각곡선) 문구는 fsrs.js, 이 표는 화면 틀(제목·목록·결과)의 문구다.
 */
export default {
  "wn.title": ["오답노트", "Mistake notebook", "間違いノート", "错题本", "Cuaderno de errores", "Sổ câu sai"],
  "wn.subtitle": ["누적 오답 {n}개 · 틀린 문제만 모아 다시 풀어요", "{n} saved · practice only what you missed", "誤答 {n}問 · 間違えた問題だけ復習", "累计错题 {n} 道 · 只练错题", "{n} guardadas · repasa solo lo fallado", "{n} câu · chỉ ôn câu sai"],
  "wn.backGames": ["게임 목록", "Game list", "ゲーム一覧", "游戏列表", "Lista de juegos", "Danh sách game"],
  "wn.attempted": ["전체 푼 문제", "Questions solved", "解いた問題", "已做题目", "Preguntas resueltas", "Số câu đã làm"],
  "wn.wrong": ["오답", "Wrong", "誤答", "错题", "Fallos", "Câu sai"],
  "wn.accuracy": ["정답률", "Accuracy", "正答率", "正确率", "Aciertos", "Tỷ lệ đúng"],
  "wn.all": ["전체 {n}", "All {n}", "すべて {n}", "全部 {n}", "Todas {n}", "Tất cả {n}"],
  "wn.startAll": ["틀린 문제만 다시 풀기 ({n})", "Retry mistakes ({n})", "間違いだけ復習（{n}）", "只重做错题（{n}）", "Repetir errores ({n})", "Làm lại câu sai ({n})"],
  "wn.clear": ["오답노트 비우기", "Clear notebook", "ノートを空にする", "清空错题本", "Vaciar cuaderno", "Xóa sổ"],
  "wn.clearConfirm": ["누적 오답노트를 모두 비울까요? (되돌릴 수 없어요)", "Clear every saved mistake? (cannot be undone)", "間違いノートを全部消しますか？（元に戻せません）", "要清空全部错题吗？（无法恢复）", "¿Vaciar todas las guardadas? (no se puede deshacer)", "Xóa toàn bộ câu sai? (không hoàn tác được)"],
  "wn.empty": ["아직 기록된 오답이 없어요", "No mistakes saved yet", "まだ誤答はありません", "还没有错题", "Aún no hay errores", "Chưa có câu sai nào"],
  "wn.emptyHint": ["게임에서 틀리면 이곳에 자동으로 모여요.", "Miss a question in a game and it lands here.", "ゲームで間違えるとここに自動で集まります。", "游戏中答错会自动收集到这里。", "Si fallas en un juego, se guarda aquí.", "Sai trong game sẽ tự động lưu vào đây."],
  "wn.guestNotice": ["게임을 끝까지 마치면 틀린 문제가 이 기기 오답노트에 자동으로 저장돼요. 로그인하면 학습 기록을 계속 이어 볼 수 있어요.", "Finish a game and your missed questions are saved to this device automatically. Sign in to keep your learning record.", "ゲームを最後まで終えると、間違えた問題がこの端末のノートに自動保存されます。ログインすると学習記録を引き継げます。", "把游戏玩到最后，答错的题会自动保存到本机错题本。登录后可以继续保存学习记录。", "Al terminar un juego, tus errores se guardan en este dispositivo. Inicia sesión para conservar tu historial.", "Hoàn thành trò chơi là câu sai được lưu tự động trên thiết bị này. Đăng nhập để lưu hồ sơ học tập."],
  "wn.goGames": ["게임 하러 가기", "Go to games", "ゲームへ", "去玩游戏", "Ir a los juegos", "Đi chơi game"],
  "wn.pickAnswer": ["알맞은 답을 고르세요", "Choose the right answer", "正しい答えを選んでください", "请选择正确答案", "Elige la respuesta correcta", "Chọn đáp án đúng"],
  "wn.tagCorrect": ["정답", "Answer", "正解", "正确答案", "Correcta", "Đáp án"],
  "wn.tagMine": ["내가 고른 답", "Your pick", "選んだ答え", "你选的答案", "Tu elección", "Bạn đã chọn"],
  "wn.reveal": ["정답 보기", "Show answer", "答えを見る", "查看答案", "Ver respuesta", "Xem đáp án"],
  "wn.next": ["다음 문제", "Next", "次の問題", "下一题", "Siguiente", "Câu tiếp"],
  "wn.seeResult": ["결과 보기", "See results", "結果を見る", "查看结果", "Ver resultados", "Xem kết quả"],
  "wn.wrongAnswer": ["아쉬워요! 정답은 \"{a}\"", "Not quite! The answer is \"{a}\"", "残念！正解は「{a}」", "差一点！正确答案是「{a}」", "¡Casi! La respuesta es «{a}»", "Tiếc quá! Đáp án là \"{a}\""],
  "wn.done": ["오답 복습 완료", "Review complete", "復習おわり", "复习完成", "Repaso completado", "Hoàn thành ôn tập"],
  "wn.doneSub": ["틀린 문제만 다시 풀기 결과", "Results of your mistake review", "間違い問題の復習結果", "错题复习结果", "Resultado del repaso", "Kết quả ôn câu sai"],
  "wn.correctCount": ["맞힌 문제", "Correct", "正解した問題", "答对题数", "Acertadas", "Câu đúng"],
  "wn.againCount": ["다시 외울 문제", "To relearn", "覚え直す問題", "需再记的题", "Por repasar", "Cần ôn lại"],
  "wn.solved": ["푼 문제", "Reviewed", "解いた問題", "已复习题目", "Repasadas", "Câu đã ôn"],
  "wn.leftWrong": ["아직 남은 오답", "Still wrong", "まだ残る誤答", "仍未掌握的错题", "Aún falladas", "Còn sai"],
  "wn.leftWrongHint": ["틀린 문제만 다시 풀어 볼 수 있어요.", "You can retry just these again.", "この問題だけもう一度解けます。", "可以再来一遍这些题。", "Puedes repetir solo estas.", "Có thể làm lại riêng các câu này."],
  "wn.backNotebook": ["오답노트로 돌아가기", "Back to the notebook", "間違いノートに戻る", "返回错题本", "Volver al cuaderno", "Về sổ câu sai"],
};
