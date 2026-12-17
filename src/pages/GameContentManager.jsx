import React, { useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { checkTeacherQuestionBatch } from "@/lib/teacherQuestionCheck";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BookOpen, Upload, Plus, Trash2, Search, AlertCircle,
  CheckCircle2, FileText, Copy, ChevronDown, ChevronUp, Brain, Image as ImageIcon
} from "lucide-react";

// ─── 상수 ────────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { id: "english", label: "🌍 영어교재게임 (일반인용)" },
  { id: "school",  label: "🏫 학교교재게임 (초/중/고)" },
];

const LEVELS = [
  { id: "beginner",     label: "초급자" },
  { id: "intermediate", label: "중급자" },
  { id: "advanced",     label: "고급자" },
];

const GRADES = [
  { id: "elem34",  label: "초등 3~4 학년" },
  { id: "elem56",  label: "초등 5~6 학년" },
  { id: "middle1", label: "중학교 1 학년" },
  { id: "middle2", label: "중학교 2 학년" },
  { id: "middle3", label: "중학교 3 학년" },
  { id: "high",    label: "고등/수능" },
  { id: "toeic",   label: "토익" },
  { id: "adult",   label: "성인/일반" },
];

// 학교교재게임은 학습자 화면(SchoolGames)의 학년 탭과 1:1로 맞는 7개만 쓴다.
// '성인/일반'(adult)은 학교 탭에 없어서, 저장되면 어떤 학습자도 볼 수 없는 문제가 된다.
const SCHOOL_GRADES = GRADES.filter(g => g.id !== "adult");
const DEFAULT_SCHOOL_GRADE = SCHOOL_GRADES[0].id; // elem34

const GAME_TYPES = [
  { id: "image-click",    label: "🖼️ 이미지 클릭" },
  { id: "card-flip",      label: "🃏 카드 뒤집기" },
  { id: "typing",         label: "⌨️ 타이핑 연습" },
  { id: "spelling",       label: "🔤 스펠링 조합" },
  { id: "fill-blank",     label: "📝 빈칸 채우기" },
  { id: "sentence-order", label: "📖 문장 나열" },
  { id: "pattern",        label: "🔄 패턴 변환" },
  { id: "timed-quiz",        label: "⏱️ 시간제한 퀴즈" },
  { id: "pattern-expansion", label: "📈 문장 확장 훈련" },
];

// 게임별 붙여넣기 형식
const PASTE_FORMATS = {
  "image-click": {
    label: "🖼️ 이미지 클릭",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "card-flip": {
    label: "🃏 카드 뒤집기",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "typing": {
    label: "⌨️ 타이핑 연습",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "spelling": {
    label: "🔤 스펠링 조합",
    format: "한국어뜻, 영어단어, 힌트, 한글발음\n예시:\n사랑, love, l 로 시작 4 글자, 러브",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "fill-blank": {
    label: "📝 빈칸 채우기",
    format: "빈칸문장 (___표시), 정답, 한국어해석, 한글발음\n예시:\nI ___ to school., go, 나는 학교에 가., 고우",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "sentence-order": {
    label: "📖 문장 나열",
    format: "문제, 정답, 뜻, 발음기호, 예문, 예문번역, 힌트\n예시:\nI go to school, I go to school, 나는 학교에 가요, /aɪ goʊ tə skuːl/, I go to school., 나는 학교에 가요., i\nShe eats a snack, She eats a snack, 그녀는 과자를 먹어요, /ʃiː iːts ə snæk/, She eats a snack., 그녀는 과자를 먹어요., s",
    columns: ["question", "answer", "hint", "pronunciation", "example", "example_translation", "korean_pronunciation"],
  },
  "pattern": {
    label: "🔄 패턴 변환",
    format: "한국어문장, 영어패턴문장, 패턴설명, 한글발음\n예시:\n나는 사과를 좋아해., I like apples., I like+ 명사 패턴, 아이 라잌 애플즈",
    columns: ["question", "answer", "hint", "korean_pronunciation"],
  },
  "timed-quiz": {
    label: "⏱️ 시간제한 퀴즈",
    format: "한국어뜻, 영어단어, 발음기호, 한글발음, 예문 (영어), 예문번역 (한국어)\n예시:\n사랑, love, /lʌv/, 러브, I love my family., 나는 가족을 사랑해.",
    columns: ["question", "answer", "pronunciation", "korean_pronunciation", "example", "example_translation"],
  },
  "pattern-expansion": {
    label: "📈 문장 확장 훈련",
    format: "1 단계 (한국어), 1 단계 (영어), 2 단계 (한국어), 2 단계 (영어), 3 단계 (한국어), 3 단계 (영어), 4 단계 (한국어), 4 단계 (영어), 5 단계 (한국어), 5 단계 (영어)\n예시:\n나는 먹는다., I eat., 나는 밥을 먹는다., I eat rice., 나는 식당에서 밥을 먹는다., I eat rice at a restaurant., 나는 친구랑 식당에서 밥을 먹는다., I eat rice at a restaurant with my friend., 나는 어제 친구랑 식당에서 밥을 먹었다., I ate rice at a restaurant with my friend yesterday.",
    columns: ["step1_ko", "step1_en", "step2_ko", "step2_en", "step3_ko", "step3_en", "step4_ko", "step4_en", "step5_ko", "step5_en"],
  },
};

// ─── CSV 파서 (따옴표 안의 쉼표 처리) ────────────────────────────────────────
function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') { current += '"'; i++; }
        else { inQuotes = false; }
      } else { current += char; }
    } else {
      if (char === '"') { inQuotes = true; }
      else if (char === ',') { result.push(current.trim()); current = ""; }
      else { current += char; }
    }
  }
  result.push(current.trim());
  return result;
}

// ─── 안정적 question_id 생성 (index 비의존, 전체 내용 기반) ──────────────────
function generateQuestionId(gameType, category, level, grade, question, answer) {
  const normalize = (s) => (s || "").toLowerCase().replace(/[^a-z0-9가-힣]/gi, "");
  const content = `${gameType}_${category}_${level}_${grade || "adult"}_${normalize(question)}_${normalize(answer)}`;
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = ((hash << 5) - hash) + content.charCodeAt(i);
    hash |= 0;
  }
  return `${gameType.replace(/-/g, "")}_${level}_${grade || "adult"}_${Math.abs(hash).toString(36)}`;
}

// ─── PatternExpansion 전용 question_id 생성 (5단계 전체 데이터 기반) ──────────
const PE_STEP_FIELDS = ["step1_ko","step1_en","step2_ko","step2_en","step3_ko","step3_en","step4_ko","step4_en","step5_ko","step5_en"];

function generatePatternExpansionQuestionId(gameType, category, level, grade, stepFields) {
  const normalize = (s) => (s || "").toLowerCase().replace(/[^a-z0-9가-힣]/gi, "");
  const parts = PE_STEP_FIELDS.map(f => normalize(stepFields[f] || ""));
  const content = `${gameType}_${category}_${level}_${grade || "adult"}_${parts.join("_")}`;
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = ((hash << 5) - hash) + content.charCodeAt(i);
    hash |= 0;
  }
  return `${gameType.replace(/-/g, "")}_${level}_${grade || "adult"}_${Math.abs(hash).toString(36)}`;
}

// PatternExpansion 행의 10개 step 필드가 모두 비어있지 않은지 검증
function validatePatternExpansionRow(obj) {
  return PE_STEP_FIELDS.every(f => obj[f] && obj[f].trim().length > 0);
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────
export default function GameContentManager() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();

  const [activeCategory, setActiveCategory] = useState("english");
  const [activeGame,     setActiveGame]     = useState("typing");
  const [activeLevel,    setActiveLevel]    = useState("beginner");
  const [activeGrade,    setActiveGrade]    = useState(DEFAULT_SCHOOL_GRADE);
  const [searchTerm,     setSearchTerm]     = useState("");
  const [showAddForm,    setShowAddForm]    = useState(false);
  const [showPaste,      setShowPaste]      = useState(false);
  const [showCSV,        setShowCSV]        = useState(false);
  const [pasteText,      setPasteText]      = useState("");
  const [pasteResult,    setPasteResult]    = useState(null);
  const [deleteConfirm,  setDeleteConfirm]  = useState(null);
  const [imageEditTarget, setImageEditTarget] = useState(null);
  const [imageEditValue,  setImageEditValue]  = useState("");
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const editImageFileRef = useRef(null);

  // 저장에 실제로 쓰는 학년 — 영어교재게임은 항상 adult, 학교교재게임은 고른 학년(없으면 초등 3~4).
  const effectiveGrade = activeCategory === "school"
    ? (SCHOOL_GRADES.some(g => g.id === activeGrade) ? activeGrade : DEFAULT_SCHOOL_GRADE)
    : "adult";

  const changeCategory = (next) => {
    setActiveCategory(next);
    // 학교교재 탭으로 바꿀 때 학년이 비어 있으면(예전 adult) 초등 3~4로 맞춰 준다.
    if (next === "school" && !SCHOOL_GRADES.some(g => g.id === activeGrade)) {
      setActiveGrade(DEFAULT_SCHOOL_GRADE);
    }
  };

  const openImageEdit = (record) => {
    setImageEditTarget(record);
    setImageEditValue(record.image_url || "");
  };

  const handleEditImageUpload = async (file) => {
    if (!file) return;
    setUploadingEditImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setImageEditValue(file_url);
    } catch (e) {
      alert("이미지 업로드 실패: " + (e?.message || e));
    } finally {
      setUploadingEditImage(false);
    }
  };

  // 단일 추가 폼
  const [form, setForm] = useState({
    question: "", answer: "", hint: "",
    example: "", example_translation: "", pronunciation: "",
    image_url: "",
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageFileRef = useRef(null);

  const handleImageUpload = async (file) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setForm(p => ({ ...p, image_url: file_url }));
    } catch (e) {
      alert("이미지 업로드 실패: " + (e?.message || e));
    } finally {
      setUploadingImage(false);
    }
  };

  const fileInputRef = useRef(null);

  // ── 쿼리
  const { data: contents = [], isLoading } = useQuery({
    queryKey: ["game-contents", activeCategory, activeGame, activeLevel, effectiveGrade],
    queryFn: () => base44.entities.GameContent.filter({
      category:  activeCategory,
      game_type: activeGame,
      level:     activeLevel,
      ...(activeCategory === "school" ? { grade: effectiveGrade } : {}),
      is_active: true,
    }),
  });

  // 전체 콘텐츠 (중복 체크용)
  const { data: allContents = [] } = useQuery({
    queryKey: ["game-contents-all"],
    queryFn:  () => base44.entities.GameContent.list(),
  });

  // ── 뮤테이션
  const addMutation = useMutation({
    mutationFn: (data) => base44.entities.GameContent.create(data),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["game-contents"] });
      queryClient.invalidateQueries({ queryKey: ["game-contents-all"] });
      setForm({ question:"", answer:"", hint:"", example:"", example_translation:"", pronunciation:"", image_url:"" });
      setShowAddForm(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.GameContent.update(id, { is_active: false }),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["game-contents"] });
      setDeleteConfirm(null);
    },
  });

  const updateImageMutation = useMutation({
    mutationFn: ({ id, image_url }) => base44.entities.GameContent.update(id, { image_url }),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["game-contents"] });
      setImageEditTarget(null);
      setImageEditValue("");
    },
  });

  const bulkAddMutation = useMutation({
    mutationFn: async (items) => {
      const results = { success: 0, duplicate: 0, error: 0 };
      const batchIds = new Set();
      for (const item of items) {
        // 동일 batch 내부 중복 체크
        if (batchIds.has(item.question_id)) { results.duplicate++; continue; }
        // 기존 DB 중복 체크
        const isDuplicate = allContents.some(c =>
          c.game_type === item.game_type &&
          c.question_id === item.question_id
        );
        if (isDuplicate) { batchIds.add(item.question_id); results.duplicate++; continue; }
        try {
          await base44.entities.GameContent.create(item);
          batchIds.add(item.question_id);
          results.success++;
        } catch { results.error++; }
      }
      return results;
    },
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ["game-contents"] });
      queryClient.invalidateQueries({ queryKey: ["game-contents-all"] });
      setPasteResult(results);
      setPasteText("");
    },
  });

  // ── 단일 추가
  function handleAdd() {
    if (!form.question || !form.answer) return;
    const qid = generateQuestionId(activeGame, activeCategory, activeLevel, effectiveGrade, form.question, form.answer);
    const isDuplicate = allContents.some(c =>
      c.game_type === activeGame && c.question_id === qid
    );
    if (isDuplicate) { alert(`"${form.answer}" 는 이미 등록된 문제입니다!`); return; }
    addMutation.mutate({
      ...form,
      question_id: qid,
      category:   activeCategory,
      game_type:  activeGame,
      level:      activeLevel,
      grade:      effectiveGrade,
      is_active:  true,
      created_by: user?.id,
    });
  }

  // ── 저장 전 자동 검사(교사 업로드 안전망) ──────────────────────
  //  빈 보기·정답 누락·언어 혼용·보기 중복은 저장 전에 알려 주고 막는다.
  function guardQuestionBatch(rows) {
    const { ok, errors, warnings } = checkTeacherQuestionBatch(rows);
    if (warnings.length > 0) console.warn("[문항 자동검수 경고]", warnings);
    if (!ok) {
      const shown = errors.slice(0, 12).join("\n");
      const more = errors.length > 12 ? `\n… 외 ${errors.length - 12}건` : "";
      alert(`저장 전 자동검사에서 걸렸어요. 아래 문항을 고쳐 주세요:\n\n${shown}${more}`);
      return false;
    }
    if (warnings.length > 0) {
      const proceed = window.confirm(`알림 ${warnings.length}건이 있어요. 그래도 저장할까요?\n\n${warnings.slice(0, 5).join("\n")}`);
      if (!proceed) return false;
    }
    return true;
  }

  // ── 텍스트 붙여넣기 파싱
  function parsePasteText() {
    const fmt     = PASTE_FORMATS[activeGame];
    const lines   = pasteText.trim().split("\n").filter(l => l.trim() && !l.startsWith("#") && !l.startsWith("예시"));
    const items   = [];
    const errors  = [];

    lines.forEach((line, i) => {
      const parts = parseCSVLine(line);
      if (parts.length < 2) { errors.push(`${i+1}번 줄: 형식 오류 - "${line}"`); return; }
      const obj = { category: activeCategory, game_type: activeGame, level: activeLevel,
        grade: effectiveGrade, is_active: true, created_by: user?.id };
      fmt.columns.forEach((col, ci) => { obj[col] = parts[ci] || ""; });
      if (activeGame === "pattern-expansion") {
        if (!validatePatternExpansionRow(obj)) { errors.push(`${i+1}번 줄: 5단계 데이터 누락 (10개 값 모두 필요)`); return; }
        obj.question_id = generatePatternExpansionQuestionId(activeGame, activeCategory, activeLevel, effectiveGrade, obj);
      } else {
        if (!obj.question || !obj.answer) { errors.push(`${i+1}번 줄: 문제/정답 없음`); return; }
        obj.question_id = generateQuestionId(activeGame, activeCategory, activeLevel, effectiveGrade, obj.question, obj.answer);
      }
      items.push(obj);
    });

    if (errors.length > 0) {
      alert("형식 오류:\n" + errors.join("\n"));
      return;
    }
    if (items.length === 0) { alert("등록할 데이터가 없습니다."); return; }
    // 저장 전 자동 검사 — 빈 보기·정답 누락·언어 혼용·보기 중복을 먼저 막는다.
    if (!guardQuestionBatch(items)) return;
    bulkAddMutation.mutate(items);
  }

  // ── CSV 파일 파싱
  function handleCSVUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text  = ev.target.result;
      const lines = text.split("\n").filter(l => l.trim());
      const fmt   = PASTE_FORMATS[activeGame];
      const items = [];
      lines.slice(1).forEach((line, i) => { // 첫 줄 헤더 스킵
        const parts = parseCSVLine(line);
        if (parts.length < 2) return;
        const obj = { category: activeCategory, game_type: activeGame, level: activeLevel,
          grade: effectiveGrade, is_active: true, created_by: user?.id };
        fmt.columns.forEach((col, ci) => { obj[col] = parts[ci] || ""; });
        if (activeGame === "pattern-expansion") {
          if (validatePatternExpansionRow(obj)) {
            obj.question_id = generatePatternExpansionQuestionId(activeGame, activeCategory, activeLevel, effectiveGrade, obj);
            items.push(obj);
          }
        } else if (obj.question && obj.answer) {
          obj.question_id = generateQuestionId(activeGame, activeCategory, activeLevel, effectiveGrade, obj.question, obj.answer);
          items.push(obj);
        }
      });
      if (items.length > 0 && guardQuestionBatch(items)) bulkAddMutation.mutate(items);
      else if (items.length === 0) alert("등록할 수 있는 문항이 없습니다. (문제·정답 확인)");
    };
    reader.readAsText(file, "UTF-8");
  }

  // ── 필터링
  const filtered = contents.filter(c =>
    !searchTerm ||
    (c.question || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.answer   || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentFmt = PASTE_FORMATS[activeGame];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-8 flex-wrap">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <BookOpen className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">게임 교재 관리</h1>
          <p className="text-sm text-muted-foreground">게임 문제를 업로드하고 관리하세요 · 게임당 10 문항 자동 선출</p>
        </div>
        <div className="ml-auto flex gap-2 flex-wrap">
          <Button onClick={() => setShowCSV(true)} variant="outline" className="rounded-xl gap-2">
            <Upload className="w-4 h-4" /> CSV 업로드
          </Button>
          <Button onClick={() => setShowPaste(true)} variant="outline" className="rounded-xl gap-2">
            <Copy className="w-4 h-4" /> 텍스트 붙여넣기
          </Button>
          <Button onClick={() => setShowAddForm(true)} className="rounded-xl bg-primary text-white gap-2">
            <Plus className="w-4 h-4" /> 문제 추가
          </Button>
        </div>
      </div>

      {/* 카테고리 탭 */}
      <Tabs value={activeCategory} onValueChange={changeCategory}>
        <TabsList className="mb-6">
          {CATEGORIES.map(c => (
            <TabsTrigger key={c.id} value={c.id} className="text-sm">{c.label}</TabsTrigger>
          ))}
        </TabsList>

        {CATEGORIES.map(cat => (
          <TabsContent key={cat.id} value={cat.id}>
            <div className="flex flex-wrap gap-3 mb-6">

              {/* 학교교재: 학년 선택 */}
              {activeCategory === "school" && (
                <Select value={activeGrade} onValueChange={setActiveGrade}>
                  <SelectTrigger className="rounded-xl w-44">
                    <SelectValue placeholder="학년 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {SCHOOL_GRADES.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* 레벨 선택 */}
              <div className="flex gap-2">
                {LEVELS.map(lv => (
                  <button key={lv.id} onClick={() => setActiveLevel(lv.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                      activeLevel === lv.id ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
                    }`}>
                    {lv.label}
                  </button>
                ))}
              </div>

              {/* 게임 종류 선택 */}
              <Select value={activeGame} onValueChange={setActiveGame}>
                <SelectTrigger className="rounded-xl w-44">
                  <SelectValue placeholder="게임 선택" />
                </SelectTrigger>
                <SelectContent>
                  {GAME_TYPES.map(g => (
                    <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* 검색 */}
              <div className="flex items-center gap-2 flex-1 min-w-40 border border-border rounded-xl px-3">
                <Search className="w-4 h-4 text-muted-foreground" />
                <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  placeholder="문제/정답 검색..."
                  className="flex-1 bg-transparent text-sm py-2 outline-none text-foreground" />
              </div>
            </div>

            {/* 현재 선택 상태 & 통계 */}
            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <span className="text-sm font-semibold text-primary">
                {GAME_TYPES.find(g => g.id === activeGame)?.label} ·{" "}
                {LEVELS.find(l => l.id === activeLevel)?.label}
                {activeCategory === "school" && ` · ${SCHOOL_GRADES.find(g => g.id === effectiveGrade)?.label}`}
              </span>
              <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                filtered.length >= 10 ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
              }`}>
                총 {filtered.length}문항
                {filtered.length > 0 && filtered.length < 10 && ` (게임에는 그대로 출제되고, 모자란 ${10 - filtered.length}문항은 기본 문제로 채워집니다)`}
              </span>
              {filtered.length >= 10 && (
                <span className="text-xs px-3 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
                  ✓ 게임 실행 가능
                </span>
              )}
              {filtered.length === 0 && (
                <span className="text-xs px-3 py-1 rounded-full bg-red-100 text-red-700 font-semibold">
                  이 조건에는 문제가 없어 기본 문제로 게임이 열립니다
                </span>
              )}
            </div>

            {/* 문제 목록 */}
            <Card className="rounded-2xl overflow-hidden">
              <div className="divide-y max-h-[600px] overflow-y-auto">
                {isLoading ? (
                  <div className="p-8 text-center text-muted-foreground">불러오는 중...</div>
                ) : filtered.length === 0 ? (
                  <div className="p-12 text-center">
                    <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                    <p className="text-sm font-semibold text-primary mb-1">등록된 문제가 없습니다</p>
                    <p className="text-xs text-muted-foreground">위의 버튼으로 문제를 추가해주세요</p>
                  </div>
                ) : filtered.map((c, idx) => (
                  <div key={c.id} className="p-4 flex items-start gap-4 hover:bg-muted/30">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-primary">{c.question}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">→ {c.answer}</span>
                        {c.pronunciation && <span className="text-xs text-muted-foreground">{c.pronunciation}</span>}
                        {c.hint && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">힌트: {c.hint}</span>}
                      </div>
                      {c.example && (
                        <p className="text-xs text-muted-foreground mt-1">
                          예문: {c.example}
                          {c.example_translation && ` — ${c.example_translation}`}
                        </p>
                      )}
                    </div>
                    {c.game_type === "image-click" && (
                      <button onClick={() => openImageEdit(c)} title="이미지 관리"
                        className="text-muted-foreground hover:text-primary transition-colors flex-shrink-0 p-1">
                        <ImageIcon className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => setDeleteConfirm(c)}
                      className="text-muted-foreground hover:text-red-500 transition-colors flex-shrink-0 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      {/* ── 단일 문제 추가 다이얼로그 ── */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" /> 문제 직접 추가
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">문제 (한국어) *</label>
                <Input value={form.question} onChange={e => setForm(p=>({...p,question:e.target.value}))}
                  placeholder="예: 사랑" className="rounded-xl" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">정답 (영어) *</label>
                <Input value={form.answer} onChange={e => setForm(p=>({...p,answer:e.target.value}))}
                  placeholder="예: love" className="rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">힌트 (선택)</label>
                <Input value={form.hint} onChange={e => setForm(p=>({...p,hint:e.target.value}))}
                  placeholder="예: 감정" className="rounded-xl" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">발음기호 (선택)</label>
                <Input value={form.pronunciation} onChange={e => setForm(p=>({...p,pronunciation:e.target.value}))}
                  placeholder="예: /lʌv/" className="rounded-xl" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">예문 (영어)</label>
              <Input value={form.example} onChange={e => setForm(p=>({...p,example:e.target.value}))}
                placeholder="예: I love you." className="rounded-xl" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">예문 번역 (한국어)</label>
              <Input value={form.example_translation} onChange={e => setForm(p=>({...p,example_translation:e.target.value}))}
                placeholder="예: 나는 너를 사랑해." className="rounded-xl" />
            </div>
            {activeGame === "image-click" && (
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground mb-1 block">이미지 URL (선택)</label>
                <div className="flex gap-2">
                  <Input value={form.image_url} onChange={e => setForm(p=>({...p,image_url:e.target.value}))}
                    placeholder="https://... 또는 업로드" className="rounded-xl flex-1" />
                  <input ref={imageFileRef} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); e.target.value = ""; }} />
                  <Button type="button" variant="outline" className="rounded-xl shrink-0"
                    onClick={() => imageFileRef.current?.click()} disabled={uploadingImage}>
                    {uploadingImage ? "업로드 중..." : "업로드"}
                  </Button>
                </div>
                {form.image_url && (
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-border">
                    <img src={form.image_url} alt="미리보기" className="w-full h-full object-cover"
                      onError={(e) => { e.target.style.display = "none"; }} />
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowAddForm(false)}>취소</Button>
              <Button className="flex-1 rounded-xl bg-primary text-white"
                onClick={handleAdd} disabled={!form.question || !form.answer || addMutation.isPending}>
                {addMutation.isPending ? "추가 중..." : "추가하기"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── 텍스트 붙여넣기 다이얼로그 ── */}
      <Dialog open={showPaste} onOpenChange={v => { setShowPaste(v); if (!v) { setPasteResult(null); setPasteText(""); } }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Copy className="w-5 h-5" /> 텍스트 붙여넣기 대량 등록
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* 현재 선택 */}
            <div className="bg-muted rounded-xl p-3 text-sm">
              <span className="font-semibold text-primary">등록 위치: </span>
              {CATEGORIES.find(c => c.id === activeCategory)?.label} ·{" "}
              {GAME_TYPES.find(g => g.id === activeGame)?.label} ·{" "}
              {LEVELS.find(l => l.id === activeLevel)?.label}
              {activeCategory === "school" && ` · ${SCHOOL_GRADES.find(g => g.id === effectiveGrade)?.label}`}
            </div>
            {activeCategory === "school" && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                <b>학교교재게임은 학년까지 맞아야 학습자 화면에 나옵니다.</b><br />
                지금 저장 위치는 <b>{SCHOOL_GRADES.find(g => g.id === effectiveGrade)?.label}</b> 입니다.
                다른 학년에 올리려면 목록 위의 학년 선택을 먼저 바꿔 주세요.
                학교교재는 <b>학년</b>으로 출제되므로, 위의 초급·중급·고급 선택과 상관없이 그 학년 학생 모두에게 나옵니다.
              </div>
            )}

            {/* 붙여넣기 형식 안내 */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-blue-700">
                  {currentFmt.label} 붙여넣기 형식
                </span>
                <button onClick={() => navigator.clipboard?.writeText(currentFmt.format)}
                  className="ml-auto text-xs text-blue-600 hover:underline">
                  형식 복사 →
                </button>
              </div>
              <pre className="text-xs text-blue-800 whitespace-pre-wrap leading-relaxed bg-white rounded-lg p-2">
                {currentFmt.format}
              </pre>
              <p className="text-xs text-blue-600 mt-2">
                💡 AI 에게 위 형식으로 만들어달라고 하세요! 쉼표 (,) 로 구분해서 붙여넣기 하면 자동 등록됩니다.
              </p>
            </div>

            <Textarea value={pasteText} onChange={e => setPasteText(e.target.value)}
              placeholder="여기에 텍스트를 붙여넣으세요..."
              className="rounded-xl h-48 font-mono text-sm" />

            {/* 결과 */}
            {pasteResult && (
              <div className={`rounded-xl p-3 ${pasteResult.error > 0 ? "bg-amber-50 border border-amber-200" : "bg-green-50 border border-green-200"}`}>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm font-bold text-green-700">
                    등록 완료! 성공 {pasteResult.success}개 · 중복 제외 {pasteResult.duplicate}개 · 오류 {pasteResult.error}개
                  </span>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => { setShowPaste(false); setPasteResult(null); setPasteText(""); }}>닫기</Button>
              <Button className="flex-1 rounded-xl bg-primary text-white"
                onClick={parsePasteText} disabled={!pasteText.trim() || bulkAddMutation.isPending}>
                {bulkAddMutation.isPending ? "등록 중..." : `붙여넣기 등록`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── CSV 업로드 다이얼로그 ── */}
      <Dialog open={showCSV} onOpenChange={setShowCSV}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" /> CSV 파일 업로드
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted rounded-xl p-3 text-xs text-muted-foreground">
              <p className="font-bold text-primary mb-1">CSV 열 순서:</p>
              <p>{PASTE_FORMATS[activeGame].columns.join(", ")}</p>
              <p className="mt-1">첫 번째 줄은 헤더로 자동 스킵됩니다.</p>
            </div>
            <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleCSVUpload} />
            <Button onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-xl bg-primary text-white gap-2" disabled={bulkAddMutation.isPending}>
              <Upload className="w-4 h-4" />
              {bulkAddMutation.isPending ? "업로드 중..." : "CSV 파일 선택"}
            </Button>
            {pasteResult && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-3">
                <span className="text-sm font-bold text-green-700">
                  성공 {pasteResult.success}개 · 중복 제외 {pasteResult.duplicate}개
                </span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── 이미지 관리 다이얼로그 (image-click 전용) ── */}
      <Dialog open={!!imageEditTarget} onOpenChange={() => { setImageEditTarget(null); setImageEditValue(""); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5" /> 이미지 관리
            </DialogTitle>
          </DialogHeader>
          {imageEditTarget && (
            <div className="space-y-3">
              <div className="bg-muted rounded-xl p-3 space-y-1">
                <div className="text-sm font-semibold text-primary">{imageEditTarget.question}</div>
                <div className="text-xs text-muted-foreground">→ {imageEditTarget.answer}</div>
                <div className="text-xs text-muted-foreground">
                  {CATEGORIES.find(c => c.id === imageEditTarget.category)?.label} ·{" "}
                  {LEVELS.find(l => l.id === imageEditTarget.level)?.label}
                  {imageEditTarget.category === "school" && ` · ${GRADES.find(g => g.id === imageEditTarget.grade)?.label}`}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground mb-1 block">이미지 URL</label>
                <div className="flex gap-2">
                  <Input value={imageEditValue} onChange={e => setImageEditValue(e.target.value)}
                    placeholder="https://... 또는 업로드" className="rounded-xl flex-1" />
                  <input ref={editImageFileRef} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleEditImageUpload(f); e.target.value = ""; }} />
                  <Button type="button" variant="outline" className="rounded-xl shrink-0"
                    onClick={() => editImageFileRef.current?.click()} disabled={uploadingEditImage}>
                    {uploadingEditImage ? "업로드 중..." : "업로드"}
                  </Button>
                </div>
                {imageEditValue && (
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-border">
                    <img src={imageEditValue} alt="미리보기" className="w-full h-full object-cover"
                      onError={(e) => { e.target.style.display = "none"; }} />
                  </div>
                )}
              </div>
              {updateImageMutation.isError && (
                <p className="text-xs text-red-500">저장 실패: 다시 시도해주세요</p>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 rounded-xl"
                  onClick={() => { setImageEditTarget(null); setImageEditValue(""); }}>
                  취소
                </Button>
                <Button className="flex-1 rounded-xl bg-primary text-white"
                  onClick={() => updateImageMutation.mutate({ id: imageEditTarget.id, image_url: imageEditValue })}
                  disabled={updateImageMutation.isPending}>
                  {updateImageMutation.isPending ? "저장 중..." : "저장"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── 삭제 확인 다이얼로그 ── */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-red-600">문제 삭제</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted rounded-xl p-3">
              <p className="text-sm font-semibold text-primary">{deleteConfirm?.question}</p>
              <p className="text-xs text-muted-foreground">{deleteConfirm?.answer}</p>
            </div>
            <p className="text-sm text-muted-foreground">이 문제를 삭제하시겠습니까?</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setDeleteConfirm(null)}>취소</Button>
              <Button className="flex-1 rounded-xl bg-red-500 hover:bg-red-600 text-white"
                onClick={() => deleteMutation.mutate(deleteConfirm.id)} disabled={deleteMutation.isPending}>
                삭제
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}