import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Download, X, Users, RotateCcw, Check, Smartphone, Cloud, CloudOff } from 'lucide-react';
import { subscribeCloud } from '@/api/cloudSync';
import { getTrialUsed, resetTrial, GUEST_TRIAL_LIMIT } from '@/lib/tutorTrial';
import { useI18n } from '@/lib/i18n';
import '@/lib/installux';

/**
 * StandaloneDock — 정적 배포판(GitHub Pages)에서만 필요한 두 가지 도구.
 *   1) 앱 설치: InstallUX 로 네이티브 설치창 또는 브라우저별 안내를 띄운다.
 *   2) 데모 역할: 서버 로그인이 없으므로 학생·학부모·강사·최고관리자 화면을 전환해 본다.
 * 실제 학습 화면 위에는 겹치지 않도록 오른쪽 아래 작은 버튼 하나만 둔다.
 */
export default function StandaloneDock() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { user, sessionVersion } = useAuth();
  const [open, setOpen] = useState(false);
  const [roleKey, setRoleKey] = useState(() => base44.__demo.getDemoRoleKey());
  const [resetting, setResetting] = useState(false);
  const [trialUsed, setTrialUsed] = useState(() => getTrialUsed());
  const [cloud, setCloud] = useState({ mode: 'local', records: 0, ready: false });

  useEffect(() => subscribeCloud(setCloud), []);

  useEffect(() => {
    setRoleKey(base44.__demo.getDemoRoleKey());
  }, [sessionVersion]);

  const roles = base44.__demo.listDemoRoles();

  const chooseRole = (role) => {
    base44.__demo.setDemoRole(role.key);
    setRoleKey(role.key);
    setOpen(false);
    navigate(role.home);
  };

  const install = () => {
    if (window.InstallUX) window.InstallUX.start();
  };

  const resetTrialCount = () => {
    if (!window.confirm('이 브라우저의 AI 아바타 무료 체험 횟수를 5회로 되돌릴까요?\n(성헌님 테스트용 · 학생 화면의 체험 제한만 초기화합니다)')) return;
    resetTrial();
    setTrialUsed(0);
  };

  const resetData = async () => {
    if (!window.confirm('데모 데이터를 처음 상태로 되돌릴까요?\n이 브라우저에 저장된 학습 기록·교재·공지가 모두 초기화됩니다.')) return;
    setResetting(true);
    await base44.__demo.resetDb();
    setResetting(false);
    window.location.reload();
  };

  return (
    <div id="yg-demo-dock" className="fixed z-[60] left-1 bottom-1 sm:left-3 sm:bottom-3 flex flex-col items-start gap-2 print:hidden">
      {open && (
        <div className="w-72 rounded-2xl border border-border bg-card shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-primary text-white">
            <div className="text-sm font-bold">영고 데모 도구</div>
            <button onClick={() => setOpen(false)} aria-label="닫기" className="p-1 rounded hover:bg-white/20">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            <button
              onClick={install}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary text-white text-sm font-bold hover:opacity-90"
            >
              <Download className="w-4 h-4" /> 앱으로 설치하기
            </button>

            <div className="pt-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground mb-1.5">
                <Users className="w-3.5 h-3.5" /> 데모 역할 (화면 확인용)
              </div>
              <div className="space-y-1">
                {roles.map((role) => {
                  const active = roleKey === role.key;
                  return (
                    <button
                      key={role.key}
                      onClick={() => chooseRole(role)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors ${
                        active
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:bg-muted/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground">
                          {role.label} · {role.name}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-primary" />}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{role.description}</div>
                    </button>
                  );
                })}
              </div>
              {roleKey && (
                <button
                  onClick={() => { base44.auth.logout(); }}
                  className="mt-1.5 w-full px-3 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:bg-muted/60"
                >
                  로그아웃 (비로그인 상태로 보기)
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-border">
              <div className="flex items-center gap-1.5 text-[11px] mb-1">
                {cloud.mode === 'cloud' ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-bold text-emerald-700">실서버 연결됨</span>
                    <span className="text-muted-foreground">· Firestore {cloud.records}건</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-bold text-muted-foreground">로컬 저장</span>
                    {cloud.error ? <span className="text-[10px] text-red-500 truncate max-w-[120px]">{cloud.error}</span> : null}
                    <span className="text-muted-foreground">(서버 연결 대기)</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground mb-1">
                현재 로그인: {user?.full_name || user?.email || '게스트'}
              </div>
              <button
                onClick={resetData}
                disabled={resetting}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:bg-muted/60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} /> 데모 데이터 초기화
              </button>
              {roleKey === 'admin' && (
                <button
                  onClick={resetTrialCount}
                  className="mt-1 w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  data-testid="demo-reset-trial"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> AI 체험 횟수 초기화 ({trialUsed}/{GUEST_TRIAL_LIMIT} 사용)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-primary/90 text-white shadow-lg hover:bg-primary"
        aria-label={t("dock.open")}
        title={t("dock.title")}
      >
        <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span className="sr-only">{t("dock.srLabel")}</span>
      </button>
    </div>
  );
}
