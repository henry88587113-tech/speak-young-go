import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Upload, BookOpen, Award, Clock, Save, Loader2, ImagePlus } from "lucide-react";

/** 프로필 사진 — 최대 20MB 원본까지 올리고 브라우저에서 512px JPEG 로 줄여 저장한다 */
const MAX_PHOTO_MB = 20;
const PHOTO_MAX_SIDE = 512;
/** 임시저장 — 사용자별로 이 브라우저에 적어 둔다 */
const DRAFT_PREFIX = "younggo_instructor_profile_draft_v1";

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("사진을 읽지 못했어요."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("사진을 열지 못했어요. 다른 사진으로 시도해 주세요."));
    img.src = src;
  });
}

/**
 * 사진을 512px 이하 JPEG 로 줄여 업로드가 절대 실패하지 않게 한다.
 * · 아이폰 고화질 사진(10~20MB·HEIC 변환본)도 브라우저가 그릴 수 있으면 OK
 * · 투명 PNG 는 흰 배경으로 바꿔 흰 JPEG 로 저장한다.
 */
async function compressPhoto(file) {
  if (!file) throw new Error("사진을 골라 주세요.");
  if (file.type && !file.type.startsWith("image/")) throw new Error("이미지 파일만 올릴 수 있어요.");
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) throw new Error(`사진은 최대 ${MAX_PHOTO_MB}MB까지 올릴 수 있어요.`);
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 1) * scale));
  const h = Math.max(1, Math.round((img.height || 1) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 사진을 줄일 수 없어요.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, "image/jpeg", 0.85); });
  if (!blob) throw new Error("사진을 변환하지 못했어요.");
  const name = `${String(file.name || "photo").replace(/\.[^.]+$/, "") || "photo"}.jpg`;
  return new File([blob], name, { type: "image/jpeg" });
}

const SPECIALTIES = [
  "파닉스/기초회화", "생활영어", "비즈니스영어", "토익", "토플",
  "수능영어", "어린이영어", "중학영어", "고등영어", "영어일기",
  "영어발음교정", "영어스피킹", "영어작문", "원어민영어",
];

const TEACH_METHODS = [
  "화상수업", "대면수업", "그룹수업", "1:1수업", "영상강의",
];

export default function InstructorProfileSetup() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const draftKey = `${DRAFT_PREFIX}:${user?.id || "guest"}`;

  const [form, setForm] = useState({
    full_name:    user?.full_name || "",
    birth_date:   "",
    gender:       "",
    nationality:  "",
    phone:        "",
    address:      "",
    photo_url:    "",
    bio:          "",
    intro_video:  "",
    specialties:  [],
    teach_methods:[],
    teach_levels: [],
    languages:    "",
    edu_school:   "",
    edu_major:    "",
    edu_degree:   "",
    edu_year:     "",
    careers: [{ company: "", role: "", period: "", desc: "" }],
    certs: [{ name: "", issuer: "", date: "", score: "" }],
    hourly_rate:  "",
    available_time: "",
    sns_url:      "",
    youtube_url:  "",
    agree_terms:  false,
  });

  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const photoInputRef = useRef(null);

  /* 임시저장 복원 — 이 브라우저에 적어 둔 작성 중 프로필이 있으면 이어서 쓴다 */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.form && typeof saved.form === "object") {
        setForm((prev) => ({ ...prev, ...saved.form }));
        if (Number(saved.step) >= 1 && Number(saved.step) <= 4) setStep(Number(saved.step));
        setDraftNotice("임시저장해 둔 내용을 불러왔어요. 이어서 작성해 주세요.");
      }
    } catch (e) {
      /* 저장본이 깨져 있으면 새로 작성 */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ form, step, savedAt: Date.now() }));
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      setDraftNotice(`임시저장했습니다 (${hh}:${mm}). 이 브라우저에 저장되니 다음에 이어서 쓰세요.`);
    } catch (e) {
      setDraftNotice("임시저장에 실패했어요. 브라우저 저장 공간이 부족할 수 있어요.");
    }
  }

  function clearDraft() {
    try { localStorage.removeItem(draftKey); } catch (e) { /* noop */ }
  }

  /* 프로필 사진 — 20MB 원본 → 512px JPEG 로 줄여 업로드 */
  async function handlePhotoPick(e) {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = ""; // 같은 사진을 다시 골라도 동작하게
    if (!file) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const compressed = await compressPhoto(file);
      const uploaded = await base44.integrations.Core.UploadFile({ file: compressed });
      const url = uploaded?.file_url || "";
      if (!url) throw new Error("사진 업로드에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
      setField("photo_url", url);
    } catch (err) {
      setPhotoError(err?.message || "사진 업로드에 실패했어요.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function removePhoto() {
    setField("photo_url", "");
    setPhotoError("");
  }

  function setField(key, value) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function toggleArr(key, val) {
    setForm(prev => ({
      ...prev,
      [key]: prev[key].includes(val)
        ? prev[key].filter(v => v !== val)
        : [...prev[key], val],
    }));
  }

  function addCareer() {
    setForm(prev => ({ ...prev, careers: [...prev.careers, { company: "", role: "", period: "", desc: "" }] }));
  }
  function removeCareer(i) {
    setForm(prev => ({ ...prev, careers: prev.careers.filter((_, idx) => idx !== i) }));
  }
  function setCareer(i, key, val) {
    setForm(prev => {
      const arr = [...prev.careers];
      arr[i] = { ...arr[i], [key]: val };
      return { ...prev, careers: arr };
    });
  }

  function addCert() {
    setForm(prev => ({ ...prev, certs: [...prev.certs, { name: "", issuer: "", date: "", score: "" }] }));
  }
  function removeCert(i) {
    setForm(prev => ({ ...prev, certs: prev.certs.filter((_, idx) => idx !== i) }));
  }
  function setCert(i, key, val) {
    setForm(prev => {
      const arr = [...prev.certs];
      arr[i] = { ...arr[i], [key]: val };
      return { ...prev, certs: arr };
    });
  }

  const submitMutation = useMutation({
    mutationFn: async () => {
      const existing = await base44.entities.InstructorProfile.filter({ user_id: user.id });
      const payload = {
        user_id:        user.id,
        email:          user.email,
        ...form,
        approval_status: "pending",
        submitted_at:   new Date().toISOString(),
      };
      if (existing.length > 0) {
        return base44.entities.InstructorProfile.update(existing[0].id, payload);
      }
      return base44.entities.InstructorProfile.create(payload);
    },
    onSuccess: () => {
      clearDraft();
      setDraftNotice("");
      setSubmitted(true);
    },
  });

  const LEVELS = ["초등3~4", "초등5~6", "중1", "중2", "중3", "고등/수능", "토익", "성인"];

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-24 h-24 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-6">
            <Clock className="w-12 h-12 text-amber-500" />
          </div>
          <h2 className="text-2xl font-black text-primary mb-3">프로필 제출 완료! 📋</h2>
          <p className="text-muted-foreground mb-2">
            강사 프로필이 최고관리자에게 제출되었습니다.
          </p>
          <p className="text-sm text-muted-foreground mb-6">
            승인까지 <strong>1~3 영업일</strong>이 소요됩니다.<br />
            승인 완료 시 이메일로 안내드립니다.
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-700 mb-6">
            ⏳ 승인 대기 중에는 강사 기능을 이용할 수 없습니다.<br />
            승인 후 강사 대시보드가 활성화됩니다.
          </div>
          <Button
            className="rounded-xl bg-primary text-white"
            onClick={() => navigate("/dashboard")}
          >
            메인 대시보드로 이동
          </Button>
        </div>
      </div>
    );
  }

  const stepTitles = [
    "기본 정보", "강사 소개 & 전문 분야", "학력 & 경력", "자격증 & 기타"
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* 헤더 */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 mb-3">
          <BookOpen className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-black text-primary">강사 프로필 작성</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          프로필 작성 후 최고관리자 승인을 받아야 강사 기능을 이용할 수 있습니다.
        </p>
      </div>

      {/* 스텝 인디케이터 */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {[1, 2, 3, 4].map(s => (
          <React.Fragment key={s}>
            <div className={`flex items-center gap-1.5 ${s === step ? "text-primary" : s < step ? "text-green-500" : "text-muted-foreground"}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                s === step ? "border-primary bg-primary text-white"
                : s < step ? "border-green-500 bg-green-500 text-white"
                : "border-muted-foreground"
              }`}>
                {s < step ? "✓" : s}
              </div>
              <span className="text-xs font-medium hidden sm:block">{stepTitles[s - 1]}</span>
            </div>
            {s < 4 && <div className={`flex-1 h-0.5 max-w-8 ${s < step ? "bg-green-500" : "bg-muted"}`} />}
          </React.Fragment>
        ))}
      </div>

      <Card className="rounded-2xl p-6">
        {/* ── 스텝 1: 기본 정보 ── */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-bold text-primary text-lg mb-4">기본 정보</h2>
            {draftNotice && (
              <p className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs font-semibold text-sky-700" data-testid="profile-draft-notice">
                {draftNotice}
              </p>
            )}

            {/* 프로필 사진 — 최대 20MB 원본을 512px JPEG 로 자동 축소해 올린다 */}
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 shrink-0">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-border bg-muted" data-testid="profile-photo-preview">
                  {form.photo_url ? (
                    <img src={form.photo_url} alt="프로필 사진" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-8 w-8 text-muted-foreground" />
                  )}
                </div>
                {form.photo_url && (
                  <button
                    type="button"
                    onClick={removePhoto}
                    aria-label="선택한 사진 지우기"
                    title="선택한 사진 지우기"
                    data-testid="profile-photo-remove"
                    className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow-md transition hover:bg-rose-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">프로필 사진 <span className="text-muted-foreground/70">(선택)</span></label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoPick}
                  className="hidden"
                  data-testid="profile-photo-input"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoBusy}
                  className="rounded-xl gap-1.5"
                  data-testid="profile-photo-upload"
                >
                  {photoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {photoBusy ? "사진 처리 중…" : form.photo_url ? "사진 바꾸기" : "사진 올리기"}
                </Button>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  최대 20MB 사진까지 올릴 수 있어요. 자동으로 512px JPEG 로 줄여 저장합니다.
                </p>
                {photoError && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600" data-testid="profile-photo-error">{photoError}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">이름 *</label>
                <Input value={form.full_name} onChange={e => setField("full_name", e.target.value)} placeholder="홍길동" className="rounded-xl" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">생년월일 *</label>
                <Input type="date" value={form.birth_date} onChange={e => setField("birth_date", e.target.value)} className="rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">성별</label>
                <Select value={form.gender} onValueChange={v => setField("gender", v)}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="선택" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">남성</SelectItem>
                    <SelectItem value="female">여성</SelectItem>
                    <SelectItem value="other">기타</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">국적</label>
                <Input value={form.nationality} onChange={e => setField("nationality", e.target.value)} placeholder="대한민국" className="rounded-xl" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">연락처 *</label>
              <Input value={form.phone} onChange={e => setField("phone", e.target.value)} placeholder="010-0000-0000" className="rounded-xl" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">주소</label>
              <Input value={form.address} onChange={e => setField("address", e.target.value)} placeholder="서울특별시 강남구..." className="rounded-xl" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">사용 가능 언어</label>
              <Input value={form.languages} onChange={e => setField("languages", e.target.value)} placeholder="한국어, 영어, 일본어..." className="rounded-xl" />
            </div>
          </div>
        )}

        {/* ── 스텝 2: 소개 & 전문 분야 ── */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-bold text-primary text-lg mb-4">강사 소개 & 전문 분야</h2>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">자기소개 *</label>
              <Textarea
                value={form.bio}
                onChange={e => setField("bio", e.target.value)}
                placeholder="강사님의 강의 철학, 경험, 특징 등을 자유롭게 작성해 주세요..."
                rows={5}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">소개 영상 URL (선택)</label>
              <Input value={form.intro_video} onChange={e => setField("intro_video", e.target.value)} placeholder="https://youtube.com/..." className="rounded-xl" />
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-2 block font-semibold">전문 분야 (복수 선택) *</label>
              <div className="flex flex-wrap gap-2">
                {SPECIALTIES.map(sp => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => toggleArr("specialties", sp)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      form.specialties.includes(sp)
                        ? "bg-primary text-white border-primary"
                        : "border-border text-muted-foreground hover:border-primary/50"
                    }`}
                  >{sp}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-2 block font-semibold">수업 방식</label>
              <div className="flex flex-wrap gap-2">
                {TEACH_METHODS.map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleArr("teach_methods", m)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      form.teach_methods.includes(m)
                        ? "bg-secondary text-white border-secondary"
                        : "border-border text-muted-foreground hover:border-secondary/50"
                    }`}
                  >{m}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-2 block font-semibold">가르칠 수 있는 학년</label>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map(lv => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => toggleArr("teach_levels", lv)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      form.teach_levels.includes(lv)
                        ? "bg-accent text-white border-accent"
                        : "border-border text-muted-foreground hover:border-accent/50"
                    }`}
                  >{lv}</button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── 스텝 3: 학력 & 경력 ── */}
        {step === 3 && (
          <div className="space-y-6">
            <h2 className="font-bold text-primary text-lg mb-4">학력 & 경력</h2>

            <div>
              <h3 className="text-sm font-bold text-primary mb-3 flex items-center gap-2">
                <Award className="w-4 h-4" /> 최종 학력
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">학교명</label>
                  <Input value={form.edu_school} onChange={e => setField("edu_school", e.target.value)} placeholder="○○대학교" className="rounded-xl" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">전공</label>
                  <Input value={form.edu_major} onChange={e => setField("edu_major", e.target.value)} placeholder="영어영문학" className="rounded-xl" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">학위</label>
                  <Select value={form.edu_degree} onValueChange={v => setField("edu_degree", v)}>
                    <SelectTrigger className="rounded-xl"><SelectValue placeholder="선택" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">고등학교 졸업</SelectItem>
                      <SelectItem value="college">전문대 졸업</SelectItem>
                      <SelectItem value="bachelor">학사</SelectItem>
                      <SelectItem value="master">석사</SelectItem>
                      <SelectItem value="phd">박사</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">졸업연도</label>
                  <Input value={form.edu_year} onChange={e => setField("edu_year", e.target.value)} placeholder="2018" className="rounded-xl" />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-primary flex items-center gap-2">
                  <Clock className="w-4 h-4" /> 경력사항
                </h3>
                <Button type="button" variant="outline" size="sm" className="rounded-xl gap-1 text-xs" onClick={addCareer}>
                  <Plus className="w-3 h-3" /> 추가
                </Button>
              </div>
              <div className="space-y-3">
                {form.careers.map((c, i) => (
                  <div key={i} className="border border-border rounded-xl p-3 relative">
                    <button
                      type="button"
                      onClick={() => removeCareer(i)}
                      className="absolute top-2 right-2 text-muted-foreground hover:text-red-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <div className="grid grid-cols-2 gap-2 mb-2">
                      <Input value={c.company} onChange={e => setCareer(i, "company", e.target.value)} placeholder="기관/회사명" className="rounded-xl text-sm" />
                      <Input value={c.role} onChange={e => setCareer(i, "role", e.target.value)} placeholder="직책/역할" className="rounded-xl text-sm" />
                    </div>
                    <Input value={c.period} onChange={e => setCareer(i, "period", e.target.value)} placeholder="2020.03 ~ 2023.02" className="rounded-xl text-sm mb-2" />
                    <Textarea value={c.desc} onChange={e => setCareer(i, "desc", e.target.value)} placeholder="업무 내용..." rows={2} className="rounded-xl text-sm" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── 스텝 4: 자격증 & 기타 ── */}
        {step === 4 && (
          <div className="space-y-6">
            <h2 className="font-bold text-primary text-lg mb-4">자격증 & 기타 정보</h2>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-primary flex items-center gap-2">
                  <Award className="w-4 h-4" /> 자격증 / 시험 점수
                </h3>
                <Button type="button" variant="outline" size="sm" className="rounded-xl gap-1 text-xs" onClick={addCert}>
                  <Plus className="w-3 h-3" /> 추가
                </Button>
              </div>
              <div className="space-y-3">
                {form.certs.map((c, i) => (
                  <div key={i} className="border border-border rounded-xl p-3 relative">
                    <button type="button" onClick={() => removeCert(i)} className="absolute top-2 right-2 text-muted-foreground hover:text-red-500">
                      <X className="w-4 h-4" />
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={c.name} onChange={e => setCert(i, "name", e.target.value)} placeholder="자격증명 (예: TOEIC 900)" className="rounded-xl text-sm" />
                      <Input value={c.issuer} onChange={e => setCert(i, "issuer", e.target.value)} placeholder="발급기관" className="rounded-xl text-sm" />
                      <Input value={c.date} onChange={e => setCert(i, "date", e.target.value)} placeholder="취득일 (2022-05)" className="rounded-xl text-sm" />
                      <Input value={c.score} onChange={e => setCert(i, "score", e.target.value)} placeholder="점수 (선택)" className="rounded-xl text-sm" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">시간당 수업료 (원)</label>
                  <Input value={form.hourly_rate} onChange={e => setField("hourly_rate", e.target.value)} placeholder="30000" className="rounded-xl" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">수업 가능 시간</label>
                  <Input value={form.available_time} onChange={e => setField("available_time", e.target.value)} placeholder="평일 저녁, 주말 오전" className="rounded-xl" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">SNS / 개인 사이트</label>
                <Input value={form.sns_url} onChange={e => setField("sns_url", e.target.value)} placeholder="https://instagram.com/..." className="rounded-xl" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">유튜브 채널</label>
                <Input value={form.youtube_url} onChange={e => setField("youtube_url", e.target.value)} placeholder="https://youtube.com/..." className="rounded-xl" />
              </div>
            </div>

            <div className="bg-muted rounded-xl p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.agree_terms}
                  onChange={e => setField("agree_terms", e.target.checked)}
                  className="mt-0.5 accent-primary"
                />
                <span className="text-xs text-muted-foreground leading-relaxed">
                  제출한 정보는 영고 강사 승인 심사에 사용되며, 허위 정보 제출 시 승인이 취소될 수 있습니다.
                  개인정보 수집 및 이용에 동의합니다. <strong className="text-primary">*필수</strong>
                </span>
              </label>
            </div>
          </div>
        )}

        {/* 버튼 */}
        <div className="flex gap-3 mt-6">
          {step > 1 && (
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setStep(s => s - 1)}>
              이전
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="rounded-xl gap-1.5"
            onClick={saveDraft}
            data-testid="profile-draft-save"
          >
            <Save className="w-4 h-4" /> 임시저장
          </Button>
          {step < 4 ? (
            <Button
              className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white"
              onClick={() => setStep(s => s + 1)}
              disabled={
                (step === 1 && (!form.full_name || !form.birth_date || !form.phone)) ||
                (step === 2 && (form.specialties.length === 0 || !form.bio))
              }
            >
              다음 단계
            </Button>
          ) : (
            <Button
              className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white"
              onClick={() => submitMutation.mutate()}
              disabled={!form.agree_terms || submitMutation.isPending}
            >
              {submitMutation.isPending ? "제출 중..." : "프로필 제출하기 →"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}