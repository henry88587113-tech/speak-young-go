// src/components/games/NoContentMessage.jsx
// PDF 전용 모드에서 승인된 신규 문제가 부족할 때 표시하는 안내 화면

import { BookOpen } from "lucide-react";

export default function NoContentMessage({ gameName, levelInfo }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
        <BookOpen className="w-8 h-8 text-primary" />
      </div>
      {levelInfo ? (
        <>
          <h2 className="text-xl font-bold text-primary mb-2">
            선택한 레벨의 테스트 문제가 부족합니다
          </h2>
          <p className="text-muted-foreground text-sm">
            {levelInfo}
          </p>
          <p className="text-muted-foreground text-xs mt-2">
            다른 레벨을 선택하거나 전체 레벨로 테스트해주세요.
          </p>
        </>
      ) : (
        <>
          <h2 className="text-xl font-bold text-primary mb-2">
            현재 새로운 학습 문제를 준비하고 있습니다
          </h2>
          <p className="text-muted-foreground text-sm">
            잠시 후 다시 이용해주세요.
          </p>
        </>
      )}
      {gameName && (
        <p className="text-muted-foreground text-xs mt-3">{gameName}</p>
      )}
    </div>
  );
}