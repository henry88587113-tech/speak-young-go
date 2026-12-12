import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Clock, CheckCircle2, Users, BookMarked, Headphones, Library } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { base44 } from '@/api/base44Client';
import { useI18n } from '@/lib/i18n';
import { CONTENT_TYPES, loadStudyRecords, summarizeStudyRecords } from '@/lib/textbookTracking';

function typeMeta(contentType) {
  if (contentType === CONTENT_TYPES.listening) return { key: 'tbk.type.listening', icon: Headphones, tone: 'bg-sky-100 text-sky-700' };
  if (contentType === CONTENT_TYPES.webzineListening) return { key: 'tbk.type.webzineListening', icon: Headphones, tone: 'bg-violet-100 text-violet-700' };
  return { key: 'tbk.type.webzine', icon: BookOpen, tone: 'bg-emerald-100 text-emerald-700' };
}

function dateLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime(seconds, t) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  if (sec < 3600) return t('tbk.minutes', { n: sec === 0 ? 0 : Math.max(1, Math.round(sec / 60)) });
  return t('tbk.hours', { h: Math.floor(sec / 3600), m: Math.round((sec % 3600) / 60) });
}

/**
 * TextbookStudyPanel — 교재 공부 이력(읽은 쪽·완료율·공부 시간)
 *
 * mode
 *   'self'       마이페이지 — 내가 읽은 교재 + 아직 안 읽은 웹교재
 *   'admin'      관리자 — 전체 학생 · 교재별
 *   'instructor' 강사 — 담당 학생만
 */
export default function TextbookStudyPanel({ mode = 'admin', userId = '', learners = [], learnerIds = null }) {
  const { t } = useI18n();
  const isSelf = mode === 'self';
  const scopeKey = isSelf ? userId : (learnerIds || []).join(',');

  const { data: records = [] } = useQuery({
    queryKey: ['study-records', mode, scopeKey],
    queryFn: () => loadStudyRecords(isSelf ? { userId } : {}),
    enabled: isSelf ? !!userId : true,
    staleTime: 30000,
  });

  const { data: webzines = [] } = useQuery({
    queryKey: ['study-webzines'],
    queryFn: () => base44.entities.Webzine.list('sort_order', 100),
    staleTime: 120000,
  });

  const scopedRecords = useMemo(() => {
    if (isSelf) return records.filter((r) => r.user_id === userId);
    if (learnerIds) return records.filter((r) => learnerIds.includes(r.user_id));
    return records;
  }, [records, isSelf, userId, learnerIds]);

  const summary = useMemo(() => summarizeStudyRecords(scopedRecords, { learners }), [scopedRecords, learners]);

  // 내 기록 — 아직 안 읽은 교재도 함께 보여 준다(0%)
  const myBooks = useMemo(() => {
    if (!isSelf) return [];
    const byKey = new Map(scopedRecords.map((r) => [r.record_key || `${r.content_type}:${r.content_id}`, r]));
    const rows = webzines
      .filter((w) => w.is_published !== false && w.is_deleted !== true)
      .map((w) => {
        const rec = byKey.get(`${CONTENT_TYPES.webzine}:${w.id}`);
        byKey.delete(`${CONTENT_TYPES.webzine}:${w.id}`);
        return {
          key: `${CONTENT_TYPES.webzine}:${w.id}`,
          title: w.title,
          contentType: CONTENT_TYPES.webzine,
          totalPages: Number(w.total_pages) || (Array.isArray(w.pages) ? w.pages.length : 0),
          pagesRead: rec?.pages_read?.length || 0,
          progress: Number(rec?.progress_percent) || 0,
          seconds: Number(rec?.studied_seconds) || 0,
          completed: !!rec?.completed,
          last: rec?.last_studied_at || '',
        };
      });
    for (const rec of byKey.values()) {
      rows.push({
        key: rec.record_key || `${rec.content_type}:${rec.content_id}`,
        title: rec.title || rec.content_id,
        contentType: rec.content_type,
        totalPages: Number(rec.total_pages) || 0,
        pagesRead: rec.pages_read?.length || 0,
        progress: Number(rec.progress_percent) || 0,
        seconds: Number(rec.studied_seconds) || 0,
        completed: !!rec.completed,
        last: rec.last_studied_at || '',
      });
    }
    return rows.sort((a, b) => b.progress - a.progress || String(b.last).localeCompare(String(a.last)));
  }, [isSelf, scopedRecords, webzines]);

  const bookRows = isSelf ? myBooks : summary.books;

  const kpis = isSelf
    ? [
        { icon: BookMarked, label: t('tbk.kpi.records'), value: String(scopedRecords.length) },
        { icon: BookOpen, label: t('tbk.kpi.pages'), value: String(scopedRecords.reduce((s, r) => s + (r.pages_read?.length || 0), 0)) },
        { icon: Clock, label: t('tbk.kpi.minutes'), value: formatTime(summary.totalSeconds, t) },
        { icon: CheckCircle2, label: t('tbk.kpi.completed'), value: String(scopedRecords.filter((r) => r.completed).length) },
      ]
    : [
        { icon: Users, label: t('tbk.kpi.students'), value: String(summary.studentCount) },
        { icon: Library, label: t('tbk.kpi.records'), value: String(summary.bookCount) },
        { icon: Clock, label: t('tbk.kpi.minutes'), value: formatTime(summary.totalSeconds, t) },
        { icon: BookOpen, label: t('tbk.kpi.pages'), value: String(summary.totalPages) },
      ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-black text-primary flex items-center gap-2">
          <Library className="w-5 h-5 text-secondary" />
          {isSelf ? t('tbk.myTitle') : t('tbk.title')}
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">{isSelf ? t('tbk.emptyMine') : t('tbk.desc')}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <Card key={k.label} className="rounded-2xl p-4">
            <k.icon className="w-4 h-4 text-primary mb-1" />
            <div className="text-xl font-black text-primary truncate">{k.value}</div>
            <div className="text-xs text-muted-foreground">{k.label}</div>
          </Card>
        ))}
      </div>

      {isSelf ? (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="font-bold text-primary text-sm">{t('tbk.byBook')}</h3>
            <span className="text-xs text-muted-foreground">{bookRows.length}권</span>
          </div>
          {bookRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t('tbk.empty')}</div>
          ) : (
            <div className="divide-y">
              {bookRows.map((b) => {
                const meta = typeMeta(b.contentType);
                return (
                  <div key={b.key} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.tone}`}>{t(meta.key)}</span>
                          <span className="text-sm font-semibold text-primary truncate">{b.title}</span>
                          {b.completed && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                              {t('tbk.done')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {t('tbk.pageOf', { read: b.pagesRead || 0, total: b.totalPages || '?' })} · {formatTime(b.seconds, t)}
                          {b.last ? ` · ${dateLabel(b.last)}` : ` · ${t('tbk.never')}`}
                        </div>
                      </div>
                      <span className="text-sm font-black text-primary">{b.progress || 0}%</span>
                    </div>
                    <Progress value={b.progress || 0} className="h-2 mt-2" />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <Tabs defaultValue="books">
          <TabsList className="mb-3">
            <TabsTrigger value="books">{t('tbk.byBook')}</TabsTrigger>
            <TabsTrigger value="students">{t('tbk.byStudent')}</TabsTrigger>
          </TabsList>

          <TabsContent value="books">
            <Card className="rounded-2xl overflow-hidden">
              {bookRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">{t('tbk.empty')}</div>
              ) : (
                <div className="divide-y">
                  {bookRows.map((b) => {
                    const meta = typeMeta(b.contentType);
                    const progress = b.totalPages ? Math.round((b.pagesRead / b.totalPages) * 100) : 0;
                    return (
                      <div key={b.key} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.tone}`}>{t(meta.key)}</span>
                              <span className="text-sm font-semibold text-primary truncate">{b.title}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                              <span>
                                {t('tbk.col.student')} {b.readers.size}명
                              </span>
                              <span>
                                {t('tbk.pageOf', { read: b.pagesRead || 0, total: b.totalPages || '?' })}
                              </span>
                              <span>{formatTime(b.seconds, t)}</span>
                              {b.last && <span>{dateLabel(b.last)}</span>}
                            </div>
                          </div>
                          <span className="text-sm font-black text-primary">{progress}%</span>
                        </div>
                        <Progress value={progress} className="h-2 mt-2" />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="students">
            <Card className="rounded-2xl overflow-hidden">
              {summary.students.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">{t('tbk.empty')}</div>
              ) : (
                <div className="divide-y">
                  {summary.students.map((s) => (
                    <div key={s.userId} className="p-3 sm:p-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                        {(s.name || '?')[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-primary truncate">{s.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {t('tbk.kpi.records')} {s.books.length} · {t('tbk.kpi.pages')} {s.pages}
                          {s.last ? ` · ${dateLabel(s.last)}` : ''}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-sm font-black text-primary">{formatTime(s.seconds, t)}</div>
                        {s.completed > 0 && (
                          <div className="text-[10px] text-amber-600 font-semibold">
                            {t('tbk.done')} {s.completed}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
