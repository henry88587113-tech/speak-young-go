import React, { useMemo, useState } from 'react';
import { TrendingUp, ArrowUpRight, ArrowDownRight, Minus, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { buildGrowthReport, buildWeeklySeries, buildRoundSeries, buildOverallTrend } from '@/lib/learningProgress';
import { useI18n } from '@/lib/i18n';

/**
 * GrowthChart — 학습자 게임 이력 기반 '학습 효과 상승 그래프'
 *
 * · 주간 / 회차별 전환
 * · 평균 점수(면)와 정답률(선)을 한 화면에 그린 SVG 차트
 * · 최근 10회 vs 이전 10회 상승폭 카드
 * · 학생별 성장률 표(초반 평균 → 최근 평균)
 */
export default function GrowthChart({ results = [], learners = [], showStudents = true, title }) {
  const { t } = useI18n();
  const [mode, setMode] = useState('week');

  const report = useMemo(() => buildGrowthReport({ results, learners }), [results, learners]);
  const series = mode === 'week' ? report.weekly : report.rounds;
  const overall = report.overall;
  const students = report.students;

  const chartW = 720;
  const chartH = 260;
  const padL = 44;
  const padR = 46;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const maxScore = Math.max(100, ...series.map((s) => s.avgScore));
  const stepX = series.length > 1 ? innerW / (series.length - 1) : 0;
  const xOf = (i) => padL + (series.length > 1 ? i * stepX : innerW / 2);
  const yScore = (v) => padT + innerH - (v / maxScore) * innerH;
  const yAcc = (v) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

  const scorePoints = series.map((s, i) => `${xOf(i)},${yScore(s.avgScore)}`).join(' ');
  const accPoints = series.map((s, i) => `${xOf(i)},${yAcc(s.accuracy)}`).join(' ');
  const areaPath = series.length
    ? `M ${xOf(0)},${padT + innerH} L ${series.map((s, i) => `${xOf(i)},${yScore(s.avgScore)}`).join(' L ')} L ${xOf(
        series.length - 1
      )},${padT + innerH} Z`
    : '';

  const deltaTone =
    overall.delta > 0 ? 'text-emerald-600' : overall.delta < 0 ? 'text-red-500' : 'text-slate-500';
  const DeltaIcon = overall.delta > 0 ? ArrowUpRight : overall.delta < 0 ? ArrowDownRight : Minus;

  const best = students[0];
  const maxAbsGrowth = Math.max(1, ...students.map((s) => Math.abs(s.growth)));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-black text-primary flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-secondary" />
          {title || t('growth.title')}
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">{t('growth.desc')}</p>
      </div>

      {/* 요약 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="rounded-2xl p-4">
          <div className="text-xs text-muted-foreground">{t('growth.prev')}</div>
          <div className="text-2xl font-black text-primary">{overall.prevAvg}</div>
          <div className="text-[11px] text-muted-foreground">{t('growth.legendScore')}</div>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="text-xs text-muted-foreground">{t('growth.recent')}</div>
          <div className="text-2xl font-black text-primary">{overall.recentAvg}</div>
          <div className="text-[11px] text-muted-foreground">{t('growth.legendScore')}</div>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="text-xs text-muted-foreground">{t('growth.delta')}</div>
          <div className={`text-2xl font-black flex items-center gap-1 ${deltaTone}`}>
            <DeltaIcon className="w-5 h-5" />
            {overall.delta > 0 ? `+${overall.delta}` : overall.delta}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {overall.accuracyDelta > 0
              ? t('growth.accuracyUp', { n: overall.accuracyDelta })
              : `${t('growth.col.accuracy')} ${overall.recentAcc}%`}
          </div>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="text-xs text-muted-foreground">{t('growth.best')}</div>
          <div className="text-lg font-black text-primary truncate">{best ? best.name : '-'}</div>
          <div className={`text-[11px] font-semibold ${best && best.growth > 0 ? 'text-emerald-600' : 'text-muted-foreground'}`}>
            {best ? t('growth.points', { n: `${best.growth > 0 ? '+' : ''}${best.growth}` }) : ''}
          </div>
        </Card>
      </div>

      {/* 차트 */}
      <Card className="rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div className="flex gap-2">
            {[
              ['week', t('growth.byWeek')],
              ['round', t('growth.byRound')],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setMode(value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  mode === value ? 'bg-primary text-white border-primary' : 'border-border text-muted-foreground hover:border-primary/40'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1 text-primary">
              <span className="inline-block w-3 h-3 rounded-sm bg-primary/70" />
              {t('growth.legendScore')}
            </span>
            <span className="flex items-center gap-1 text-secondary">
              <span className="inline-block w-3 h-[3px] rounded-full bg-secondary" />
              {t('growth.legendAccuracy')}
            </span>
          </div>
        </div>

        {series.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">{t('growth.noData')}</div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[520px]" role="img" aria-label={t('growth.title')}>
              <defs>
                <linearGradient id="ygScoreFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(215, 70%, 32%)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="hsl(215, 70%, 32%)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* 가로 눈금 */}
              {[0, 0.25, 0.5, 0.75, 1].map((r) => {
                const y = padT + innerH - r * innerH;
                return (
                  <g key={r}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="hsl(215, 20%, 90%)" strokeWidth="1" />
                    <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="hsl(215, 15%, 55%)">
                      {Math.round(maxScore * r)}
                    </text>
                    <text x={chartW - padR + 8} y={y + 4} textAnchor="start" fontSize="10" fill="hsl(215, 15%, 55%)">
                      {Math.round(100 * r)}%
                    </text>
                  </g>
                );
              })}

              {/* 점수 면 + 선 */}
              {areaPath && <path d={areaPath} fill="url(#ygScoreFill)" />}
              <polyline points={scorePoints} fill="none" stroke="hsl(215, 70%, 32%)" strokeWidth="2.5" strokeLinejoin="round" />
              <polyline points={accPoints} fill="none" stroke="hsl(160, 100%, 34%)" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />

              {series.map((s, i) => (
                <g key={s.key || i}>
                  <circle cx={xOf(i)} cy={yScore(s.avgScore)} r="4" fill="white" stroke="hsl(215, 70%, 32%)" strokeWidth="2">
                    <title>{`${s.label} · ${t('growth.legendScore')} ${s.avgScore}`}</title>
                  </circle>
                  <circle cx={xOf(i)} cy={yAcc(s.accuracy)} r="3" fill="hsl(160, 100%, 34%)">
                    <title>{`${s.label} · ${t('growth.legendAccuracy')} ${s.accuracy}%`}</title>
                  </circle>
                  <text x={xOf(i)} y={chartH - 12} textAnchor="middle" fontSize="10" fill="hsl(215, 15%, 45%)">
                    {s.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground mt-2">
          {t('growth.summary', { recent: overall.recentAvg, delta: `${overall.delta > 0 ? '+' : ''}${overall.delta}` })}
        </p>
      </Card>

      {/* 학생별 성장률 */}
      {showStudents && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="font-bold text-primary flex items-center gap-2">
              <Users className="w-4 h-4" /> {t('growth.students')}
            </h3>
            <span className="text-xs text-muted-foreground">{students.length}명</span>
          </div>
          {students.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t('growth.noData')}</div>
          ) : (
            <div className="divide-y max-h-[420px] overflow-y-auto">
              {students.map((s) => {
                const tone = s.growth > 0 ? 'text-emerald-600' : s.growth < 0 ? 'text-red-500' : 'text-slate-500';
                const barW = Math.min(100, (Math.abs(s.growth) / maxAbsGrowth) * 100);
                const Icon = s.growth > 0 ? ArrowUpRight : s.growth < 0 ? ArrowDownRight : Minus;
                return (
                  <div key={s.userId} className="p-3 sm:p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                      {(s.name || '?')[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-primary truncate">{s.name}</span>
                        <span className="text-[11px] text-muted-foreground">{s.count}건</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-muted-foreground tabular-nums">{s.firstAvg}</span>
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden max-w-[180px]">
                          <div
                            className={`h-full rounded-full ${s.growth >= 0 ? 'bg-emerald-400' : 'bg-red-400'}`}
                            style={{ width: `${barW}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-primary tabular-nums">{s.lastAvg}</span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 w-20">
                      <div className={`text-sm font-black flex items-center justify-end gap-0.5 ${tone}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {s.growth > 0 ? `+${s.growth}` : s.growth}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {t('growth.col.accuracy')} {s.accuracy}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export { buildWeeklySeries, buildRoundSeries, buildOverallTrend };
