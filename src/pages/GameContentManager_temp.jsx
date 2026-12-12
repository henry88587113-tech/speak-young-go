import React, { useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BookOpen, Upload, Plus, Trash2, Search, AlertCircle,
  CheckCircle2, FileText, Copy, ChevronDown, ChevronUp, Brain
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