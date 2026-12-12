import React from "react";
import { Timer, Repeat, Target, CalendarCheck } from "lucide-react";
import { EffectCard, EffectRow, EffectProgressRow } from "@/components/listen-repeat/EffectCard";
import { formatSeconds, formatDate, formatDateTime } from "@/lib/listenRepeat/statsFormat";

// 🎧 나의 듣고 따라 말하기 학습효과 — ① 학습량 ② 반복학습 ③ 진도 ④ 꾸준함
export default function LearningEffectCards({ totals, books = [] }) {
  if (!totals) return null;

  const totalPages = books.reduce((acc, b) => acc + (b.total_pages || 0), 0);
  const donePages = books.reduce((acc, b) => acc + (b.completed_pages || 0), 0);
  const totalSentences = books.reduce((acc, b) => acc + (b.total_sentences || 0), 0);
  const learnedSentences = books.reduce((acc, b) => acc + (b.learned_sentences || 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <EffectCard icon={Timer} title="① 학습량">
        <EffectRow label="총 학습시간" value={formatSeconds(totals.total_seconds)} />
        <EffectRow label="이번 주 학습시간" value={formatSeconds(totals.week_seconds)} />
        <EffectRow label="총 Session" value={`${totals.session_count || 0}회`} />
      </EffectCard>

      <EffectCard icon={Repeat} title="② 반복학습" tone="text-secondary">
        <EffectRow label="총 문장 재생 수" value={`${totals.total_plays || 0}회`} />
        <EffectRow label="고유 문장 수" value={`${totals.unique_sentences || 0}개`} />
        <EffectRow label="평균 반복 횟수" value={`${totals.avg_repeat || 0}회`} />
      </EffectCard>

      <EffectCard icon={Target} title="③ 진도" tone="text-accent">
        {books.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 공식 교재 학습 기록이 없습니다.</p>
        ) : (
          <>
            <EffectRow label="완료 PAGE" value={`${donePages} / ${totalPages}`} />
            <EffectRow label="학습 영어문장" value={`${learnedSentences} / ${totalSentences}`} />
            <div className="pt-1 space-y-1">
              {books.map((book) => (
                <EffectProgressRow
                  key={book.book_id}
                  label={book.book_title}
                  percent={book.percent}
                  sub={`${book.completed_pages} / ${book.total_pages} PAGE 완료 · ${book.learned_sentences} / ${book.total_sentences}문장`}
                />
              ))}
            </div>
          </>
        )}
      </EffectCard>

      <EffectCard icon={CalendarCheck} title="④ 꾸준함" tone="text-primary">
        <EffectRow label="최근 7일 학습일" value={`${totals.study_days_7 || 0}일`} />
        <EffectRow label="최근 30일 학습일" value={`${totals.study_days_30 || 0}일`} />
        <EffectRow label="연속 학습일" value={`${totals.streak_days || 0}일`} />
        <EffectRow label="마지막 학습일" value={formatDate(totals.last_studied_at)} />
      </EffectCard>
    </div>
  );
}