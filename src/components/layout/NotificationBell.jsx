import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BellOff, CheckCheck, X, PlayCircle, FileText, Clock, AlertCircle, ClipboardList, Gamepad2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { useHomeworkAlerts } from "@/hooks/useHomeworkAlerts";
import { gameLabel } from "@/lib/homeworkStatus";

function timeAgo(dateStr, t) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return t("bell.justNow");
  if (diff < 3600) return t("bell.minAgo", { n: Math.floor(diff / 60) });
  if (diff < 86400) return t("bell.hourAgo", { n: Math.floor(diff / 3600) });
  if (diff < 604800) return t("bell.dayAgo", { n: Math.floor(diff / 86400) });
  return d.toLocaleDateString(document.documentElement.lang || "ko-KR", { month: "short", day: "numeric" });
}

export default function NotificationBell({ user }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: () => base44.entities.Notification.filter({ user_id: user.id }, "-sent_at", 30),
    enabled: !!user,
    staleTime: 0,
    refetchInterval: 30000,
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;
  // 미완료 숙제는 서버 알림과 별개로 항상 실시간 계산해 함께 보여 준다.
  const { alerts: homeworkAlerts = [] } = useHomeworkAlerts(user);
  const alertCount = homeworkAlerts.length;
  const totalBadge = unreadCount + alertCount;

  const markReadMutation = useMutation({
    mutationFn: (id) => base44.entities.Notification.update(id, { is_read: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const unread = notifications.filter(n => !n.is_read);
      for (const n of unread) {
        await base44.entities.Notification.update(n.id, { is_read: true });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
  });

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  const handleHomeworkGo = (alert) => {
    setOpen(false);
    navigate(alert.path || "/games");
  };

  const handleNotificationClick = (notif) => {
    if (!notif.is_read) {
      markReadMutation.mutate(notif.id);
    }
    setDetail(notif);
    setOpen(false);
  };

  const handleDetailNavigate = (notif) => {
    if (notif.reference_path) {
      setDetail(null);
      navigate(notif.reference_path);
    }
  };

  const badgeText = totalBadge > 99 ? "99+" : String(totalBadge);

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setOpen(!open)}
          className="relative p-1.5 sm:p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          aria-label={t("bell.title")}
        >
          <Bell className="w-5 h-5" />
          {totalBadge > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-accent text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {badgeText}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-2 w-[340px] max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-border z-50 overflow-hidden">
            {/* 헤더 */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
              <span className="font-bold text-sm text-primary flex items-center gap-2">
                <Bell className="w-4 h-4" />
                {t("bell.title")} {totalBadge > 0 && <span className="text-accent">({totalBadge})</span>}
              </span>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                    className="flex items-center gap-1 text-xs font-semibold text-primary hover:bg-primary/10 px-2 py-1 rounded-lg transition-colors"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    {t("bell.markAll")}
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-muted">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            </div>

            {/* 목록 */}
            <div className="max-h-[400px] overflow-y-auto">
              {/* 숙제 미완료 알림 — 누르면 바로 그 게임으로 이동 */}
              {alertCount > 0 && (
                <div className="border-b border-border/60 bg-accent/5">
                  <div className="px-4 pt-3 pb-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-accent flex items-center gap-1">
                      <ClipboardList className="w-3.5 h-3.5" />
                      {t("hw.bell.section")}
                    </span>
                    <span className="text-[10px] font-semibold text-muted-foreground">
                      {t("hw.bell.count", { n: alertCount })}
                    </span>
                  </div>
                  {homeworkAlerts.map((alert) => (
                    <button
                      key={`hw-${alert.id}`}
                      onClick={() => handleHomeworkGo(alert)}
                      className="w-full px-4 py-2.5 flex items-start gap-3 hover:bg-accent/10 transition-colors text-left"
                    >
                      <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-5 h-5 text-accent" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground truncate">
                            {t("hw.bell.title", { title: alert.title })}
                          </span>
                          {alert.overdue && (
                            <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600">
                              {t("hw.bell.overdue")}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                          {alert.games.length
                            ? t("hw.bell.body", { games: alert.games.map((g) => gameLabel(g)).join(" · ") })
                            : t("hw.bell.generic")}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {alert.dueDate ? t("hw.dueAt", { date: String(alert.dueDate).slice(0, 10) }) : t("hw.noDue")}
                          </span>
                          <span className="text-[10px] text-accent font-semibold flex items-center gap-0.5">
                            <Gamepad2 className="w-2.5 h-2.5" /> {t("hw.start")}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {isLoading ? (
                <div className="py-10 text-center text-sm text-muted-foreground">{t("gc2.loadingShort")}</div>
              ) : isError ? (
                <div className="py-10 px-4 text-center">
                  <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground mb-3">{t("bell.loadFail")}</p>
                  <button onClick={() => refetch()} className="text-xs font-semibold text-primary hover:underline">
                    {t("gc2.retry")}
                  </button>
                </div>
              ) : notifications.length === 0 && alertCount === 0 ? (
                <div className="py-10 px-4 text-center">
                  <BellOff className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">{t("bell.empty")}</p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <button
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full px-4 py-3 flex items-start gap-3 border-b border-border/50 hover:bg-muted/30 transition-colors text-left ${
                      !notif.is_read ? "bg-accent/5" : ""
                    }`}
                  >
                    {/* 미리보기 이미지 / 아이콘 */}
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                      {notif.image_url ? (
                        <img src={notif.image_url} alt="" className="w-full h-full object-cover" />
                      ) : notif.embed_url ? (
                        <PlayCircle className="w-5 h-5 text-primary" />
                      ) : notif.notification_type === "notice" ? (
                        <FileText className="w-5 h-5 text-secondary" />
                      ) : (
                        <Bell className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>

                    {/* 내용 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {!notif.is_read && <span className="w-2 h-2 bg-accent rounded-full shrink-0" />}
                        <span className="text-sm font-semibold text-foreground truncate">{notif.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-1">{notif.body || notif.message}</p>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {timeAgo(notif.sent_at || notif.created_date, t)}
                        </span>
                        {notif.embed_url && (
                          <span className="text-[10px] text-primary flex items-center gap-0.5">
                            <PlayCircle className="w-2.5 h-2.5" /> 영상
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* 상세 다이얼로그 */}
      <Dialog open={!!detail} onOpenChange={() => setDetail(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {detail?.notification_type === "notice" ? (
                <FileText className="w-5 h-5 text-secondary" />
              ) : (
                <Bell className="w-5 h-5 text-primary" />
              )}
              {detail?.title}
            </DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 mt-2">
              {/* 이미지 */}
              {detail.image_url && (
                <img src={detail.image_url} alt="" className="w-full rounded-xl" />
              )}

              {/* 영상 */}
              {detail.embed_url && (
                <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ paddingBottom: "56.25%" }}>
                  <iframe
                    src={detail.embed_url}
                    className="absolute inset-0 w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title="알림 영상"
                  />
                </div>
              )}

              {/* 내용 */}
              <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{detail.body || detail.message}</p>

              {/* 시간 */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-2 border-t border-border">
                <Clock className="w-3.5 h-3.5" />
                {new Date(detail.sent_at || detail.created_date).toLocaleString("ko-KR")}
              </div>

              {/* 이동 버튼 */}
              {detail.reference_path && (
                <button
                  onClick={() => handleDetailNavigate(detail)}
                  className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  자세히 보기
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}