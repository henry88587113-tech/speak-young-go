import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  ClipboardList, BellRing, CheckCircle2, XCircle, AlertTriangle, Clock, Gamepad2, Search, Send,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  buildHomeworkBoard, gameLabel, gameEmoji, gamePath, isOverdue, sendHomeworkReminders,
} from '@/lib/homeworkStatus';

/**
 * HomeworkStatusPanel — 숙제 미완료 학생 현황 + 독촉 알림
 *
 * 관리자(/admin)와 강사(/instructor)가 같은 판을 본다.
 *   · learnerIds 를 주면 그 학생들만(강사: 담당 학생), 없으면 전체 학생
 *   · 게임 숙제는 LearningResult 로 자동 완료 판정, 그 외는 HomeworkCompletion 기록
 */
export default function HomeworkStatusPanel({ learners = [], learnerIds = null, senderName = '' }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  const { data: homeworks = [] } = useQuery({
    queryKey: ['hw-panel-homeworks'],
    queryFn: () => base44.entities.Homework.list('-created_date', 300),
    staleTime: 60000,
  });

  const { data: completions = [] } = useQuery({
    queryKey: ['hw-panel-completions'],
    queryFn: () => base44.entities.HomeworkCompletion.list('-completed_at', 500),
    staleTime: 60000,
  });

  const { data: results = [] } = useQuery({
    queryKey: ['hw-panel-results'],
    queryFn: () => base44.entities.LearningResult.list('-played_at', 1000),
    staleTime: 60000,
  });

  const todayStr = new Date().toISOString().slice(0, 10);

  const scopedLearners = useMemo(
    () =>
      (learnerIds ? learners.filter((l) => learnerIds.includes(l.user_id)) : learners).filter(
        (l) => !query || (l.display_name || l.full_name || '').toLowerCase().includes(query.toLowerCase())
      ),
    [learners, learnerIds, query]
  );

  const scopeIds = useMemo(() => scopedLearners.map((l) => l.user_id), [scopedLearners]);

  const board = useMemo(
    () =>
      buildHomeworkBoard({
        homeworks,
        results,
        completions,
        learners: scopedLearners,
        fallbackIds: scopeIds,
      }),
    [homeworks, results, completions, scopedLearners, scopeIds]
  );

  const rows = onlyPending ? board.rows.filter((r) => r.pendingCount > 0) : board.rows;
  const pendingRows = board.rows.filter((r) => r.pendingCount > 0);
  const overdueRows = board.rows.filter((r) => isOverdue(r.homework, todayStr) && r.pendingCount > 0);
  const totalSlots = board.rows.reduce((sum, r) => sum + r.total, 0);
  const doneSlots = board.rows.reduce((sum, r) => sum + r.doneCount, 0);
  const rate = totalSlots ? Math.round((doneSlots / totalSlots) * 100) : 0;

  const pendingLearners = useMemo(() => {
    const out = [];
    for (const [learnerId, list] of board.pendingByLearner.entries()) {
      const learner = scopedLearners.find((l) => l.user_id === learnerId);
      out.push({
        learnerId,
        name: learner?.display_name || learner?.full_name || learnerId,
        count: list.length,
        items: list,
      });
    }
    return out.sort((a, b) => b.count - a.count);
  }, [board, scopedLearners]);

  async function remind(row, ids, key) {
    if (!ids.length) {
      setNotice(t('hw.remindNone'));
      return;
    }
    setBusy(key);
    setNotice('');
    try {
      const res = await sendHomeworkReminders({ row, learnerIds: ids, senderName });
      setNotice(t('hw.remindSent', { n: res.sent }));
    } catch (e) {
      setNotice(e?.message || 'error');
    } finally {
      setBusy('');
      setTimeout(() => setNotice(''), 4000);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-black text-primary flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-secondary" />
            {t('hw.title')}
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">{t('hw.desc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('hw.searchPlaceholder')}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-border bg-background text-xs w-40"
            />
          </div>
          <button
            onClick={() => setOnlyPending((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              onlyPending ? 'bg-primary text-white border-primary' : 'border-border text-muted-foreground'
            }`}
          >
            {onlyPending ? t('hw.filterPending') : t('hw.filterAll')}
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="rounded-2xl p-4">
          <ClipboardList className="w-4 h-4 text-primary mb-1" />
          <div className="text-2xl font-black text-primary">{board.rows.length}</div>
          <div className="text-xs text-muted-foreground">{t('hw.kpi.active')}</div>
        </Card>
        <Card className="rounded-2xl p-4">
          <XCircle className="w-4 h-4 text-red-500 mb-1" />
          <div className="text-2xl font-black text-red-500">{pendingLearners.length}</div>
          <div className="text-xs text-muted-foreground">{t('hw.kpi.pending')}</div>
        </Card>
        <Card className="rounded-2xl p-4">
          <AlertTriangle className="w-4 h-4 text-amber-500 mb-1" />
          <div className="text-2xl font-black text-amber-600">{overdueRows.length}</div>
          <div className="text-xs text-muted-foreground">{t('hw.kpi.overdue')}</div>
        </Card>
        <Card className="rounded-2xl p-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 mb-1" />
          <div className="text-2xl font-black text-emerald-600">{rate}%</div>
          <div className="text-xs text-muted-foreground">{t('hw.kpi.rate')}</div>
        </Card>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
          <Send className="w-3.5 h-3.5" /> {notice}
        </div>
      )}

      {/* 숙제별 현황 */}
      <div className="space-y-3">
        {rows.length === 0 ? (
          <Card className="rounded-2xl p-8 text-center text-sm text-muted-foreground">{t('hw.none')}</Card>
        ) : (
          rows.map((row) => {
            const overdue = isOverdue(row.homework, todayStr) && row.pendingCount > 0;
            const pendingIds = row.targets.filter((p) => !p.done).map((p) => p.learnerId);
            return (
              <Card key={row.id} className="rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-primary text-sm">{row.title}</span>
                      {overdue && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-600 flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> {t('hw.status.overdue')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {row.games.length ? (
                        row.games.map((g) => (
                          <span
                            key={g}
                            className="text-[11px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-semibold inline-flex items-center gap-1"
                          >
                            {gameEmoji(g)} {gameLabel(g)}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                          {t('hw.noGames')}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {row.dueDate ? t('hw.dueAt', { date: String(row.dueDate).slice(0, 10) }) : t('hw.noDue')}
                      </span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1 text-xs border-primary/30 text-primary hover:bg-primary/5 flex-shrink-0"
                    disabled={!pendingIds.length || busy === row.id}
                    onClick={() => remind(row, pendingIds, row.id)}
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {busy === row.id ? '...' : `${t('hw.remind')} (${pendingIds.length})`}
                  </Button>
                </div>

                <div className="mt-3">
                  <Progress value={row.rate} className="h-2" />
                  <div className="flex justify-between text-[11px] text-muted-foreground mt-1">
                    <span>
                      {t('hw.status.done')} {row.doneCount}/{row.total}
                    </span>
                    <span className="font-semibold text-primary">{row.rate}%</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {row.targets.map((p) => (
                    <button
                      key={p.learnerId}
                      title={p.done ? `${p.at?.slice(0, 10) || ''}` : t('hw.remind')}
                      disabled={p.done || busy === `${row.id}:${p.learnerId}`}
                      onClick={() => remind(row, [p.learnerId], `${row.id}:${p.learnerId}`)}
                      className={`text-[11px] px-2 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 ${
                        p.done
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-red-50 border-red-200 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      {p.done ? <CheckCircle2 className="w-3 h-3" /> : <BellRing className="w-3 h-3" />}
                      {p.name}
                      {p.done && p.source === 'game' && <span className="text-[9px] opacity-70">🎮</span>}
                    </button>
                  ))}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* 학생별 밀린 숙제 */}
      {pendingLearners.length > 0 && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="font-bold text-primary text-sm flex items-center gap-2">
              <Gamepad2 className="w-4 h-4" /> {t('hw.kpi.pending')} ({pendingLearners.length})
            </h3>
          </div>
          <div className="divide-y">
            {pendingLearners.map((p) => (
              <div key={p.learnerId} className="p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                  {(p.name || '?')[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-primary">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {p.items.map((r) => r.title).join(' · ')}
                  </div>
                </div>
                <span className="text-[11px] font-bold text-red-500">{p.count}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-lg text-[11px] text-primary"
                  disabled={busy === `learner:${p.learnerId}`}
                  onClick={() =>
                    remind(
                      {
                        id: p.items[0].id,
                        title: p.items.map((r) => r.title).join(' · '),
                        games: Array.from(new Set(p.items.flatMap((r) => r.games))),
                        homework: p.items[0].homework,
                      },
                      [p.learnerId],
                      `learner:${p.learnerId}`
                    )
                  }
                >
                  <BellRing className="w-3 h-3 mr-1" />
                  {t('hw.remind')}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export { gamePath };
