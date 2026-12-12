// src/components/games/NoContentMessage.jsx
// PDF 전용 모드에서 승인된 신규 문제가 부족할 때 표시하는 안내 화면

import { BookOpen } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function NoContentMessage({ gameName, levelInfo }) {
  const { t, tk } = useI18n();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
        <BookOpen className="w-8 h-8 text-primary" />
      </div>
      {levelInfo ? (
        <>
          <h2 className="text-xl font-bold text-primary mb-2">
            {t("nc.levelTitle")}
          </h2>
          <p className="text-muted-foreground text-sm">
            {levelInfo}
          </p>
          <p className="text-muted-foreground text-xs mt-2">
            {t("nc.levelHelp")}
          </p>
        </>
      ) : (
        <>
          <h2 className="text-xl font-bold text-primary mb-2">
            {t("nc.title")}
          </h2>
          <p className="text-muted-foreground text-sm">
            {t("nc.body")}
          </p>
        </>
      )}
      {gameName && (
        <p className="text-muted-foreground text-xs mt-3">{tk(gameName)}</p>
      )}
    </div>
  );
}
