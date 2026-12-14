import React, { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { AlertCircle, Loader2, BookOpen, Search, RotateCcw, Plus, Pencil, EyeOff, Eye, Trash2, Link2, Headphones } from "lucide-react";
import WebzineFormDialog from "@/components/admin/WebzineFormDialog";
import WebzineListeningDialog from "@/components/admin/webzine-listening/WebzineListeningDialog";
import { loadPublicTextbooks } from "@/lib/textbookLoader";

// 관리자 전용 웹교재 관리 페이지
// - 등록(임시저장·게시), 수정, 게시 중단, 재게시 연결
// - 휴지통 이동·복구 지원 (E05-17D-7, soft delete)
// - 관리자는 게시/미게시 모든 교재 조회 가능 (RLS가 admin에게 전체 허용)
// - 학생은 게시된 교재만 노출 (RLS + WebzineLibraryPage 클라이언트 필터)
export default function AdminWebzinePage() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [webzines, setWebzines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [publishFilter, setPublishFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [unpublishTarget, setUnpublishTarget] = useState(null);
  const [trashTarget, setTrashTarget] = useState(null);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [gameTextbooks, setGameTextbooks] = useState([]);
  const [linkTarget, setLinkTarget] = useState(null);
  const [linkSelection, setLinkSelection] = useState("");
  const [listeningTarget, setListeningTarget] = useState(null);

  const isAdmin = user?.role === "admin";

  const loadWebzines = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await base44.entities.Webzine.list("sort_order", 100);
      setWebzines(data);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadWebzines();
    else setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    loadPublicTextbooks().then(list => setGameTextbooks(list || [])).catch(() => setGameTextbooks([]));
  }, []);

  // 검색 + 게시 필터
  const filtered = useMemo(() => {
    let result = webzines;
    if (publishFilter === "trash") {
      // 휴지통 — is_deleted===true 교재만 표시
      result = result.filter(w => w.is_deleted === true);
    } else {
      // 일반 목록 — 휴지통 교재 제외
      result = result.filter(w => w.is_deleted !== true);
      if (publishFilter === "published") result = result.filter(w => w.is_published);
      if (publishFilter === "unpublished") result = result.filter(w => !w.is_published);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(w =>
        w.title?.toLowerCase().includes(q) ||
        w.description?.toLowerCase().includes(q) ||
        w.level?.toLowerCase().includes(q) ||
        w.category?.toLowerCase().includes(q) ||
        w.keywords?.some(k => k.toLowerCase().includes(q))
      );
    }
    return result;
  }, [webzines, searchQuery, publishFilter]);

  // 수정 — 기존 교재 데이터로 폼 열기
  const handleEdit = (webzine) => {
    setEditTarget(webzine);
    setShowForm(true);
  };

  // 신규 등록 — 빈 폼 열기
  const handleNewWebzine = () => {
    setEditTarget(null);
    setShowForm(true);
  };

  // 폼 닫기 — editTarget 초기화
  const handleFormClose = () => {
    setShowForm(false);
    setEditTarget(null);
  };

  // 게시 중단 — 확인 다이얼로그 열기
  const handleUnpublish = (webzine) => {
    setUnpublishTarget(webzine);
  };

  // 게시 중단 확인 — is_published=false 업데이트
  const confirmUnpublish = async () => {
    if (!unpublishTarget || actionLoading) return;
    setActionLoading(true);
    try {
      await base44.entities.Webzine.update(unpublishTarget.id, { is_published: false });
      toast({ title: "게시 중단 완료", description: "학생 웹교재실에서 제외되었습니다." });
      setUnpublishTarget(null);
      loadWebzines();
    } catch (e) {
      toast({ variant: "destructive", title: "게시 중단 실패", description: "잠시 후 다시 시도해주세요." });
    } finally {
      setActionLoading(false);
    }
  };

  // 재게시 — 필수값 검증 후 is_published=true 업데이트
  const handleRepublish = async (webzine) => {
    if (actionLoading) return;
    if (webzine.is_deleted === true) return; // 휴지통 교재 재게시 차단 (버튼 미표시 + 핸들러 이중 방어)
    if (!webzine.title?.trim() || !webzine.level?.trim()) {
      toast({ variant: "destructive", title: "재게시 불가", description: "제목과 레벨이 필요합니다. 수정 후 게시해주세요." });
      return;
    }
    setActionLoading(true);
    try {
      await base44.entities.Webzine.update(webzine.id, { is_published: true });
      toast({ title: "재게시 완료", description: "학생이 웹교재실에서 볼 수 있습니다." });
      loadWebzines();
    } catch (e) {
      toast({ variant: "destructive", title: "재게시 실패", description: "잠시 후 다시 시도해주세요." });
    } finally {
      setActionLoading(false);
    }
  };

  // 휴지통 이동 — 확인 다이얼로그 열기 (일반 교재에만 노출)
  const handleTrash = (webzine) => {
    setTrashTarget(webzine);
  };

  // 휴지통 이동 확인 — is_deleted=true, is_published=false, deleted_at=현재시각
  // 기존 ID와 WebzineGrant 기록은 수정하지 않음 (soft delete)
  const confirmTrash = async () => {
    if (!trashTarget || actionLoading) return;
    setActionLoading(true);
    try {
      await base44.entities.Webzine.update(trashTarget.id, {
        is_deleted: true,
        is_published: false,
        deleted_at: new Date().toISOString(),
      });
      toast({ title: "휴지통 이동 완료", description: "교재가 휴지통으로 이동했습니다. 학생 웹교재실에서 제외됩니다." });
      setTrashTarget(null);
      loadWebzines();
    } catch (e) {
      toast({ variant: "destructive", title: "휴지통 이동 실패", description: "잠시 후 다시 시도해주세요." });
    } finally {
      setActionLoading(false);
    }
  };

  // 복구 — 확인 다이얼로그 열기 (휴지통 교재에만 노출)
  const handleRestore = (webzine) => {
    setRestoreTarget(webzine);
  };

  // 게임 교재 연결 다이얼로그 열기
  const handleLink = (webzine) => {
    setLinkTarget(webzine);
    setLinkSelection(webzine.textbook_id || "");
  };

  // 게임 교재 연결 저장 — textbook_id 업데이트 (빈 값이면 연결 해제)
  const confirmLink = async () => {
    if (!linkTarget || actionLoading) return;
    setActionLoading(true);
    try {
      await base44.entities.Webzine.update(linkTarget.id, {
        textbook_id: linkSelection || null,
      });
      toast({
        title: linkSelection ? "연결 완료" : "연결 해제 완료",
        description: linkSelection ? "게임 교재와 연결되었습니다." : "게임 교재 연결이 해제되었습니다.",
      });
      setLinkTarget(null);
      loadWebzines();
    } catch (e) {
      toast({ variant: "destructive", title: "연결 실패", description: "잠시 후 다시 시도해주세요." });
    } finally {
      setActionLoading(false);
    }
  };

  // 복구 확인 — restoreWebzine 서버 함수 호출 (E05-17D-13)
  // 서버 함수가 is_deleted=false, is_published=false로 원자적 복구 처리
  // 클라이언트 직접 SDK update 사용 금지 (우회 경로 차단)
  // 응답 구조가 예상과 다르면 성공 처리 금지, 실패 시 자동 우회 금지
  const confirmRestore = async () => {
    if (!restoreTarget || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await base44.functions.invoke("restoreWebzine", {
        webzine_id: restoreTarget.id,
      });
      const result = res?.data;
      // 응답 구조 검증 — restored/reason이 올바르지 않으면 성공 처리 금지
      if (
        !result ||
        typeof result.restored !== "boolean" ||
        typeof result.reason !== "string"
      ) {
        toast({
          variant: "destructive",
          title: "복구 실패",
          description: "서버 응답이 올바르지 않습니다. 잠시 후 다시 시도해주세요.",
        });
        return;
      }
      // RESTORED — 정상 복구
      if (result.restored === true && result.reason === "RESTORED") {
        toast({
          title: "복구 완료",
          description:
            "미게시(임시보관) 상태로 복구되었습니다. 학생에게 공개하려면 별도로 게시해주세요.",
        });
        setRestoreTarget(null);
        loadWebzines();
        return;
      }
      // ALREADY_RESTORED — 이미 미게시 상태
      if (result.restored === true && result.reason === "ALREADY_RESTORED") {
        toast({
          title: "이미 복구됨",
          description: "교재가 이미 미게시 상태입니다.",
        });
        setRestoreTarget(null);
        loadWebzines();
        return;
      }
      // 예상치 못한 성공 응답 — 성공 처리 금지
      toast({
        variant: "destructive",
        title: "복구 실패",
        description: "서버 응답이 올바르지 않습니다. 잠시 후 다시 시도해주세요.",
      });
    } catch (e) {
      // non-2xx 응답 — err.response.data에서 reason 확인
      const reason = e?.response?.data?.reason;
      if (reason === "STATE_CONFLICT") {
        toast({
          variant: "destructive",
          title: "복구 불가",
          description:
            "다른 관리자가 교재 상태를 변경했습니다. 목록을 새로고침한 뒤 확인해 주세요.",
        });
        setRestoreTarget(null);
        loadWebzines();
        return;
      }
      if (reason === "WEBZINE_NOT_FOUND") {
        toast({
          variant: "destructive",
          title: "복구 불가",
          description: "교재가 존재하지 않습니다.",
        });
        setRestoreTarget(null);
        loadWebzines();
        return;
      }
      if (reason === "FORBIDDEN") {
        toast({
          variant: "destructive",
          title: "복구 실패",
          description: "관리자 권한이 필요합니다.",
        });
        return;
      }
      if (reason === "NOT_AUTHENTICATED") {
        toast({
          variant: "destructive",
          title: "복구 실패",
          description: "로그인이 필요합니다.",
        });
        return;
      }
      if (reason === "INVALID_REQUEST") {
        toast({
          variant: "destructive",
          title: "복구 실패",
          description: "요청이 올바르지 않습니다.",
        });
        return;
      }
      // SERVER_ERROR, 네트워크 오류, 알 수 없는 응답 — 성공 표시 금지, 임의 재시도 금지
      toast({
        variant: "destructive",
        title: "복구 실패",
        description: "복구 요청에 실패했습니다. 잠시 후 다시 시도해주세요.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // 접근 권한 없음 — RoleGuard가 라우트 단에서 차단하지만 페이지 내부에서도 검증
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <AlertCircle className="w-16 h-16 mx-auto text-destructive mb-4" />
        <h2 className="text-2xl font-black text-primary mb-2">접근 권한 없음</h2>
        <p className="text-muted-foreground">최고관리자 전용 페이지입니다.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-primary">웹교재 관리</h1>
            <p className="text-muted-foreground text-sm">웹교재 등록 · 수정 · 임시저장 · 게시 관리</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={loadWebzines} disabled={loading}>
            <RotateCcw className="w-4 h-4" /> 새로고침
          </Button>
          <Button className="rounded-xl gap-2" onClick={handleNewWebzine}>
            <Plus className="w-4 h-4" /> 새 교재 등록
          </Button>
        </div>
      </div>

      {/* 검색 + 필터 */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="제목, 설명, 레벨, 카테고리, 키워드 검색"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10 rounded-xl"
          />
        </div>
        <div className="flex gap-2">
          {[
            { value: "all", label: "전체" },
            { value: "published", label: "게시됨" },
            { value: "unpublished", label: "미게시" },
            { value: "trash", label: "휴지통" },
          ].map(f => (
            <button
              key={f.value}
              onClick={() => setPublishFilter(f.value)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                publishFilter === f.value
                  ? "bg-primary text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 콘텐츠 */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin mb-3" />
          <p>교재를 불러오는 중...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">교재를 불러오지 못했어요</p>
          <p className="text-sm text-muted-foreground mb-4">잠시 후 다시 시도해주세요</p>
          <Button onClick={loadWebzines} variant="outline" className="rounded-xl">
            <RotateCcw className="w-4 h-4 mr-2" /> 다시 시도
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <BookOpen className="w-16 h-16 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">
            {publishFilter === "trash"
              ? "휴지통이 비어 있습니다"
              : webzines.length === 0 ? "등록된 교재가 없습니다" : "검색 결과가 없습니다"}
          </p>
          <p className="text-sm text-muted-foreground">
            {publishFilter === "trash"
              ? "휴지통으로 이동한 교재가 여기에 표시됩니다"
              : webzines.length === 0
                ? "새 교재 등록 버튼으로 교재를 등록할 수 있습니다"
                : "다른 검색어나 필터로 시도해보세요"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(wz => (
            <WebzineAdminRow
              key={wz.id}
              webzine={wz}
              gameTextbooks={gameTextbooks}
              onEdit={handleEdit}
              onUnpublish={handleUnpublish}
              onRepublish={handleRepublish}
              onTrash={handleTrash}
              onRestore={handleRestore}
              onLink={handleLink}
              onListening={setListeningTarget}
              actionLoading={actionLoading}
            />
          ))}
        </div>
      )}

      {/* 등록·수정 폼 다이얼로그 — create/edit 모드 지원 */}
      <WebzineFormDialog
        open={showForm}
        onClose={handleFormClose}
        onSaved={loadWebzines}
        editData={editTarget}
      />

      {/* 듣기 관리 — 일반 교재 전용 페이지별 듣기 데이터 (WebzineListening) */}
      <WebzineListeningDialog
        open={!!listeningTarget}
        webzine={listeningTarget}
        user={user}
        onClose={() => setListeningTarget(null)}
        onSaved={loadWebzines}
      />

      {/* 게시 중단 확인 다이얼로그 */}
      <Dialog open={!!unpublishTarget} onOpenChange={(v) => { if (!v && !actionLoading) setUnpublishTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>게시 중단</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{unpublishTarget?.title}</strong> 교재의 게시를 중단하시겠습니까?
            <br />학생 웹교재실에서 즉시 제외되며, 관리자 목록에는 유지됩니다.
          </p>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setUnpublishTarget(null)}
              disabled={actionLoading}
            >
              취소
            </Button>
            <Button
              variant="destructive"
              className="rounded-xl"
              onClick={confirmUnpublish}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 중단 중...</>
              ) : (
                "게시 중단"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 휴지통 이동 확인 다이얼로그 */}
      <Dialog open={!!trashTarget} onOpenChange={(v) => { if (!v && !actionLoading) setTrashTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>휴지통으로 이동</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{trashTarget?.title}</strong> 교재를 휴지통으로 이동하시겠습니까?
            <br />학생 웹교재실에서 즉시 제외되며, 교재 ID와 학생 권한 기록은 유지됩니다.
            <br />영구 삭제가 아니며 언제든 복구할 수 있습니다.
          </p>
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
            안내: 외부 샘플 URL은 영고에서 숨겨도 외부 링크로는 남을 수 있습니다.
          </p>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setTrashTarget(null)}
              disabled={actionLoading}
            >
              취소
            </Button>
            <Button
              variant="destructive"
              className="rounded-xl"
              onClick={confirmTrash}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 이동 중...</>
              ) : (
                "휴지통으로 이동"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 게임 교재 연결 다이얼로그 */}
      <Dialog open={!!linkTarget} onOpenChange={(v) => { if (!v && !actionLoading) setLinkTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>게임 교재 연결</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-3">
            <strong className="text-foreground">{linkTarget?.title}</strong> 교재와 연결할 게임 교재를 선택하세요.
            <br />연결된 교재는 게임학습에서 '교재 보기'와 '게임 시작' 버튼이 함께 표시됩니다.
          </p>
          <select
            value={linkSelection}
            onChange={(e) => setLinkSelection(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-card text-sm font-medium"
          >
            <option value="">연결 없음</option>
            {gameTextbooks.map(tb => (
              <option key={tb.textbook_id} value={tb.textbook_id}>
                {tb.source_pdf_name || tb.textbook_id} ({tb.games.length}개 게임)
              </option>
            ))}
          </select>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setLinkTarget(null)} disabled={actionLoading}>
              취소
            </Button>
            <Button className="rounded-xl" onClick={confirmLink} disabled={actionLoading}>
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
              ) : (
                "저장"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 복구 확인 다이얼로그 */}
      <Dialog open={!!restoreTarget} onOpenChange={(v) => { if (!v && !actionLoading) setRestoreTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>교재 복구</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{restoreTarget?.title}</strong> 교재를 복구하시겠습니까?
            <br />복구 후 미게시(임시보관) 상태로 이동하며, 별도로 게시해야 학생에게 보입니다.
          </p>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setRestoreTarget(null)}
              disabled={actionLoading}
            >
              취소
            </Button>
            <Button
              className="rounded-xl"
              onClick={confirmRestore}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 복구 중...</>
              ) : (
                "복구"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 교재 목록 행 — 표지, 제목, 레벨, 세부단계, 카테고리, 게시상태, 샘플상태, 정렬순서, 수정·게시·휴지통·복구 버튼
function WebzineAdminRow({ webzine, gameTextbooks, onEdit, onUnpublish, onRepublish, onTrash, onRestore, onLink, onListening, actionLoading }) {
  return (
    <Card className="rounded-2xl p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        {/* 표지 미리보기 */}
        <div className="w-16 h-20 rounded-xl overflow-hidden bg-muted flex-shrink-0">
          {webzine.cover_image_url ? (
            <img
              src={webzine.cover_image_url}
              alt={webzine.title}
              className="w-full h-full object-contain p-0.5"
              onError={e => { e.target.style.display = "none"; }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-muted-foreground/40" />
            </div>
          )}
        </div>

        {/* 정보 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-bold text-primary">{webzine.title || "제목 없음"}</h3>
            {webzine.is_deleted === true ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200 font-semibold">휴지통</span>
            ) : webzine.is_published ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200 font-semibold">게시됨</span>
            ) : (
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 font-semibold">미게시</span>
            )}
            {webzine.sample_enabled && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 font-semibold">샘플 공개</span>
            )}
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {webzine.level && <span>레벨: <strong className="text-foreground">{webzine.level}</strong></span>}
            {webzine.sublevel && <span>세부단계: <strong className="text-foreground">{webzine.sublevel}</strong></span>}
            {webzine.category && <span>분류: <strong className="text-foreground">{webzine.category}</strong></span>}
            {webzine.textbook_id && (
              <span className="text-blue-600">게임 연결: <strong>{gameTextbooks?.find(t => t.textbook_id === webzine.textbook_id)?.source_pdf_name || webzine.textbook_id}</strong></span>
            )}
            <span>정렬: <strong className="text-foreground">{webzine.sort_order ?? 0}</strong></span>
            {webzine.total_pages > 0 && <span>페이지: <strong className="text-foreground">{webzine.total_pages}</strong></span>}
          </div>
          {webzine.keywords?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {webzine.keywords.map((k, i) => (
                <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{k}</span>
              ))}
            </div>
          )}
        </div>

        {/* 수정·게시·휴지통·복구 버튼 — 휴지통 교재는 복구만 허용 */}
        <div className="flex-shrink-0 flex flex-col gap-2 items-end">
          {webzine.is_deleted === true ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl gap-1.5 text-blue-600 hover:text-blue-700 border-blue-200 hover:border-blue-300"
              onClick={() => onRestore(webzine)}
              disabled={actionLoading}
            >
              <RotateCcw className="w-3.5 h-3.5" /> 복구
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-secondary hover:text-secondary/80 border-secondary/40 hover:border-secondary/60"
                onClick={() => onListening(webzine)}
                disabled={actionLoading}
              >
                <Headphones className="w-3.5 h-3.5" /> 듣기 관리
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5"
                onClick={() => onEdit(webzine)}
                disabled={actionLoading}
              >
                <Pencil className="w-3.5 h-3.5" /> 수정
              </Button>
              {webzine.is_published ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl gap-1.5 text-orange-600 hover:text-orange-700 border-orange-200 hover:border-orange-300"
                  onClick={() => onUnpublish(webzine)}
                  disabled={actionLoading}
                >
                  <EyeOff className="w-3.5 h-3.5" /> 게시 중단
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl gap-1.5 text-green-600 hover:text-green-700 border-green-200 hover:border-green-300"
                  onClick={() => onRepublish(webzine)}
                  disabled={actionLoading}
                >
                  <Eye className="w-3.5 h-3.5" /> 재게시
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-blue-600 hover:text-blue-700 border-blue-200 hover:border-blue-300"
                onClick={() => onLink(webzine)}
                disabled={actionLoading}
              >
                <Link2 className="w-3.5 h-3.5" /> {webzine.textbook_id ? "연결 변경" : "게임 연결"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                onClick={() => onTrash(webzine)}
                disabled={actionLoading}
              >
                <Trash2 className="w-3.5 h-3.5" /> 휴지통
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}