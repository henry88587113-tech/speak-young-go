import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Gamepad2, Video, Bot, PhoneCall, Repeat, CheckCircle2, ArrowRight,
  BookOpen, Mic, Sparkles, Clock, ShieldCheck, PlayCircle, Users,
  GraduationCap, Star, ChevronRight, MessageCircle, Loader2, FileText, Send,
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";
import { captureSalesRef, submitSalesLead, findRepName } from "@/lib/salesLead";

/**
 * StudyPage — 영고 개인레슨 영어 신청 페이지 (#/study)
 *
 * 흐름
 *  1) 영업사원 링크(?ref=kim01)로 들어오면 코드를 저장해 둔다(게임·교재를 구경하고 와도 유지).
 *  2) 소개 영상(public/videos/younggo-study-guide.mp4) — 파일이 없으면 단계 카드가 대신 보인다.
 *  3) 5대 구성 · 4단계 흐름 · 교재/게임 체험 링크 · 요금제 · FAQ
 *  4) 전화상담 신청 → playon-academy sales_leads(통합 영업센터) + 영고 Firestore 백업
 */

const VIDEO_SRC = "./videos/younggo-study-guide.mp4";
const POSTER_SRC = "./videos/younggo-study-guide-poster.png";

const CORE = [
  {
    icon: Gamepad2,
    title: "영고 학습게임",
    en: "PLAY",
    desc: "15종 게임으로 매일 10분, 놀 듯이 예습합니다. 단어·문장·패턴·발음을 몸으로 익혀요.",
    color: "from-[#0f2740] to-[#1d3f66]",
    tag: "매일 예습",
  },
  {
    icon: Video,
    title: "영어강사 LIVE 수업",
    en: "LIVE CLASS",
    desc: "원어민·한국인 강사의 1:1 또는 소수정예 라이브 수업. 배운 표현을 그 자리에서 씁니다.",
    color: "from-[#00875f] to-[#00c896]",
    tag: "1:1 · 그룹",
  },
  {
    icon: Bot,
    title: "AI 아바타 실시간 회화",
    en: "AI SPEAKING",
    desc: "사람 같은 AI 아바타와 24시간 대화. 남 보기 부끄러울 때, 새벽에도 말할 수 있어요.",
    color: "from-[#1f4fd1] to-[#4f7cf7]",
    tag: "24시간",
  },
  {
    icon: PhoneCall,
    title: "전화영어 Speaking",
    en: "PHONE",
    desc: "이동 중 10분이면 충분합니다. 정해진 시간에 전화가 오고, 바로 입을 엽니다.",
    color: "from-[#a86500] to-[#f59e0b]",
    tag: "10분",
  },
  {
    icon: Repeat,
    title: "반복학습 & 실전 말하기",
    en: "REPEAT",
    desc: "틀린 표현과 오답을 자동으로 다시 만나고, 주간 말하기 미션으로 실제 상황에서 씁니다.",
    color: "from-[#6d28d9] to-[#a855f7]",
    tag: "자동 복습",
  },
];

const FLOW = [
  { step: "01", icon: Gamepad2, title: "예습 · 게임", desc: "오늘 배울 표현을 게임으로 먼저 만납니다. (10분)" },
  { step: "02", icon: Video, title: "LIVE 수업", desc: "강사와 1:1 또는 그룹으로 배운 표현을 듣고 바로 말합니다." },
  { step: "03", icon: Bot, title: "말하기 실전", desc: "AI 아바타·전화영어로 강사 없이도 입을 여는 연습을 반복합니다." },
  { step: "04", icon: Repeat, title: "반복 · 기록", desc: "오답과 표현을 자동 복습하고, 학습 리포트로 변화를 확인합니다." },
];

const EXPERIENCE = [
  {
    to: "/webzine",
    icon: BookOpen,
    title: "웹진 플립북 교재",
    desc: "실제 책을 넘기듯 보는 영고 교재. 어떤 내용을 배우는지 신청 전에 그대로 확인하세요.",
    cta: "교재 넘겨 보기",
  },
  {
    // 상단 메뉴의 「듣기 교재」와 같은 화면(/listening-textbooks).
    // 예전에는 /listen-and-repeat(내 이미지·PDF로 듣기)로 잘못 연결돼 있었다.
    to: "/listening-textbooks",
    icon: Mic,
    title: "듣고 따라 말하기 교재",
    desc: "영고 듣기 교재로 원어민 발음을 듣고 그대로 따라 말해 보세요. 발음·억양이 바로 잡힙니다.",
    cta: "듣기 교재 보기",
  },
  {
    to: "/games",
    icon: Gamepad2,
    title: "영어 학습게임 15종",
    desc: "단어·문장·패턴·발음 게임을 지금 바로 플레이. 레벨테스트도 무료입니다.",
    cta: "게임 플레이",
  },
  {
    to: "/ai-tutor",
    icon: Bot,
    title: "원어민 AI 아바타 회화",
    desc: "사람 같은 아바타와 실시간 영어 대화. 부담 없이 지금 말해 보세요.",
    cta: "AI와 대화하기",
  },
];

const PERSONAL = [
  {
    name: "PERSONAL 60",
    spec: "60분 × 월 4회",
    hours: "월 4시간",
    price: "199,000",
    desc: "처음 시작하는 분께 가장 무난한 1:1",
    benefits: [
      "1:1 원어민·한국인 강사 LIVE 수업 60분",
      "영고 학습게임 15종 무제한",
      "AI 아바타 실시간 회화 무제한",
      "전화영어 Speaking 주 2회",
      "웹진·듣기 교재 전체 이용",
      "학습 리포트 & 주간 피드백",
    ],
    featured: false,
  },
  {
    name: "PERSONAL 90",
    spec: "90분 × 월 4회",
    hours: "월 6시간",
    price: "299,000",
    desc: "말하기를 확실히 늘리고 싶은 분",
    benefits: [
      "1:1 LIVE 수업 90분 (심화 Speaking)",
      "PERSONAL 60 혜택 전부 포함",
      "AI 아바타 회화 + 발음 코칭",
      "전화영어 Speaking 주 3회",
      "1:1 맞춤 커리큘럼 설계",
      "월간 성취 리포트 & 상담",
    ],
    featured: true,
  },
];

const GROUP = [
  {
    name: "BASIC",
    spec: "주 1회 · 월 4회",
    hours: "월 6시간",
    price: "129,000",
    desc: "부담 없이 시작하는 그룹 스피킹",
    featured: false,
  },
  {
    name: "STANDARD",
    spec: "주 2회 · 월 8회",
    hours: "월 12시간",
    price: "229,000",
    desc: "가장 많이 선택하는 주 2회",
    featured: true,
  },
  {
    name: "PREMIUM",
    spec: "주 3회 · 월 12회",
    hours: "월 18시간",
    price: "329,000",
    desc: "주 3회, 가장 빠르게 늘고 싶은 분",
    featured: false,
  },
];

const GROUP_BENEFITS = [
  "90분 소수정예 그룹 Speaking 수업",
  "영고 학습게임 15종 무제한",
  "AI 아바타 실시간 회화 무제한",
  "웹진·듣기 교재 전체 이용",
  "주간 말하기 미션 & 피드백",
  "학습 리포트 제공",
  "수강생 커뮤니티·랭킹 참여",
];

const PROGRAMS = [
  "아직 고민 중 (추천 받고 싶어요)",
  "1:1 PERSONAL 60 (월 199,000원)",
  "1:1 PERSONAL 90 (월 299,000원)",
  "GROUP SPEAKING BASIC (월 129,000원)",
  "GROUP SPEAKING STANDARD (월 229,000원)",
  "GROUP SPEAKING PREMIUM (월 329,000원)",
];

const CALL_TIMES = ["오전 10~12시", "오후 2~5시", "오후 5~7시", "저녁 7~9시"];

const FAQ = [
  {
    q: "영어를 거의 처음인데 따라갈 수 있나요?",
    a: "네. 레벨테스트로 시작점을 잡고, 게임 예습 → 라이브 수업 → AI 회화 순서로 난이도를 올립니다. 기초반은 한국어로 설명하며 진행되고, 알파벳부터 시작하는 분도 있습니다.",
  },
  {
    q: "수업은 어떻게 진행되나요? (Zoom? 전화?)",
    a: "1:1·그룹 수업은 Zoom 또는 영고 화면으로 진행하고, 별도로 전화영어가 정해진 시간에 걸려 옵니다. 카메라가 부담스러우면 음성만으로도 가능합니다.",
  },
  {
    q: "몇 시에 통화가 가능한지 꼭 남겨야 하나요?",
    a: "네, 그 시간에 맞춰 전화드립니다. 직장인은 저녁 7~9시, 주부·학생은 오전이나 오후를 많이 선택합니다. 시간이 자주 바뀌면 상담 때 말씀해 주세요.",
  },
  {
    q: "교재비가 따로 있나요?",
    a: "없습니다. 웹진·듣기 교재 전체가 수강료에 포함되어 있고, 인쇄물이 필요할 때만 개별 요청합니다.",
  },
  {
    q: "초등학생도 들을 수 있나요?",
    a: "가능합니다. 초등 저학년은 게임 비중을 높인 커리큘럼으로 진행하고, 학부모님께 학습 리포트를 보내 드립니다. 상담 때 아이 나이를 알려 주세요.",
  },
  {
    q: "결제와 수강 기간은 어떻게 되나요?",
    a: "월 단위 결제이고, 카드·계좌이체 모두 가능합니다. 수업은 결제일 기준 1개월이며, 횟수를 다 쓰면 다음 달에 다시 시작합니다.",
  },
  {
    q: "환불 규정은 어떻게 되나요?",
    a: "수업 시작 전에는 전액, 시작 후에는 남은 회차 기준으로 환불합니다. 자세한 기준은 상담 때 안내드리고 계약서에 함께 적어 드립니다.",
  },
  {
    q: "체험 수업이 있나요?",
    a: "전화상담 후 첫 수업을 체험으로 진행할 수 있습니다. 위 교재·게임·AI 회화는 결제 없이 지금 바로 써 볼 수 있습니다.",
  },
];

function PriceCard({ item, type, onApply, applyLabel }) {
  return (
    <div
      className={`relative rounded-3xl border bg-white p-6 flex flex-col transition-all hover:shadow-xl ${
        item.featured
          ? "border-secondary shadow-lg ring-2 ring-secondary/30"
          : "border-border shadow-sm"
      }`}
    >
      {item.featured && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-black text-white shadow">
          <Star className="h-3 w-3 fill-white" /> 추천
        </span>
      )}
      <div className="flex items-center gap-2">
        <span className={`text-[11px] font-black tracking-wider rounded-lg px-2 py-1 ${type === "personal" ? "bg-primary/8 text-primary" : "bg-accent/10 text-accent"}`}>
          {type === "personal" ? "1:1 PERSONAL" : "GROUP SPEAKING"}
        </span>
      </div>
      <h3 className="mt-3 text-2xl font-black text-primary tracking-tight">{item.name}</h3>
      <p className="text-sm font-semibold text-muted-foreground mt-1">{item.desc}</p>

      <div className="mt-4 rounded-2xl bg-muted/50 px-4 py-3">
        <div className="text-sm font-bold text-foreground">{item.spec}</div>
        <div className="text-xs font-semibold text-muted-foreground mt-0.5">{item.hours} 수업</div>
      </div>

      <div className="mt-4 flex items-end gap-1">
        <span className="text-3xl font-black text-primary tracking-tight">월 {item.price}</span>
        <span className="text-lg font-bold text-primary mb-1">원</span>
      </div>

      {item.benefits && (
        <ul className="mt-4 space-y-2">
          {item.benefits.map((b) => (
            <li key={b} className="flex items-start gap-2 text-sm text-foreground/80 font-medium">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-secondary" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={onApply}
        className={`mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-black transition-colors ${
          item.featured
            ? "bg-secondary text-white hover:bg-secondary/90"
            : "bg-primary text-white hover:bg-primary/90"
        }`}
      >
        {applyLabel} <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function StudyPage() {
  const { t } = useI18n();
  const [refCode, setRefCode] = useState("");
  const [repName, setRepName] = useState("");
  const [videoMissing, setVideoMissing] = useState(false);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    program: PROGRAMS[0],
    callTime: "",
    callTimeCustom: "",
    memo: "",
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [storedOffline, setStoredOffline] = useState(false);

  const applyRef = useRef(null);
  const videoRef = useRef(null); // 소개 영상 + 4단계 카드
  const expRef = useRef(null); // 교재·게임 체험 카드
  const formRef = useRef(null); // 신청서 카드
  const nameRef = useRef(null);

  // 영업사원 링크(?ref=) 코드 — 게임·교재를 구경하고 돌아와도 유지된다.
  useEffect(() => {
    const code = captureSalesRef();
    if (code) {
      setRefCode(code);
      findRepName(code).then((n) => setRepName(n || "")).catch(() => {});
    }
  }, []);

  const scrollTo = (ref) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /**
   * 「수업 신청하기」 — 신청서로 이동하면서 이름 입력칸에 바로 커서를 놓는다.
   *  · 요금제 카드에서 누르면 그 과정이 미리 선택된다.
   *  · 이미 신청을 마친 상태(done)면 새 신청서로 초기화한다.
   */
  const goApply = (program) => {
    if (done) {
      setDone(null);
      setStoredOffline(false);
      setErrors({});
      setForm({ name: "", phone: "", program: program || PROGRAMS[0], callTime: "", callTimeCustom: "", memo: "" });
    } else if (program) {
      setForm((f) => ({ ...f, program }));
    }
    setTimeout(() => scrollTo(applyRef), 30);
    setTimeout(() => {
      const el = nameRef.current;
      if (!el) return;
      try {
        el.focus({ preventScroll: true });
      } catch (e) {
        el.focus();
      }
    }, 450);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const callTimeValue = form.callTime === "직접 입력" ? form.callTimeCustom.trim() : form.callTime;

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = t("study.errName");
    const digits = form.phone.replace(/[^0-9]/g, "");
    if (digits.length < 8) next.phone = t("study.errPhone");
    if (!callTimeValue) next.callTime = t("study.errTime");
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) {
      if (!form.name.trim()) {
        const el = nameRef.current;
        if (el) {
          try {
            el.focus({ preventScroll: true });
          } catch (err) {
            el.focus();
          }
        }
      }
      return;
    }
    setSubmitting(true);
    const res = await submitSalesLead({
      name: form.name,
      phone: form.phone,
      preferredCallTime: callTimeValue,
      program: form.program,
      memo: form.memo,
    });
    setSubmitting(false);
    setDone({
      name: form.name.trim(),
      phone: form.phone.trim(),
      callTime: callTimeValue,
      program: form.program,
    });
    setStoredOffline(!res?.ok);
    setTimeout(() => scrollTo(formRef), 60);
  };

  const resetForm = () => {
    setDone(null);
    setStoredOffline(false);
    setForm({ name: "", phone: "", program: PROGRAMS[0], callTime: "", callTimeCustom: "", memo: "" });
    setErrors({});
  };

  const posterLabel = useMemo(() => (videoMissing ? t("study.videoMissing") : ""), [videoMissing, t]);

  return (
    <div className="bg-background" style={{ wordBreak: "keep-all" }}>
      {/* ─────────── HERO ─────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-[#163356] to-[#0d2240] text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -top-10 left-10 w-80 h-80 bg-secondary rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent rounded-full blur-3xl" />
        </div>
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 sm:pt-16 sm:pb-20">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[12px] font-bold tracking-wide">
              <Sparkles className="h-3.5 w-3.5 text-secondary" />
              YOUNGGO ENGLISH STUDY · {t("study.badge")}
            </span>

            <h1 className="mt-5 text-[30px] leading-[1.15] sm:text-5xl font-black tracking-tight">
              PLAY <span className="text-secondary">→</span> LEARN <span className="text-secondary">→</span> SPEAK
            </h1>
            <p className="mt-3 text-lg sm:text-2xl font-bold text-white/85 max-w-3xl">
              게임으로 배우고, 영어로 직접 말한다!
            </p>
            <p className="mt-4 text-[14.5px] sm:text-base leading-relaxed text-white/70 max-w-2xl">
              {t("study.heroDesc")}
            </p>

            <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => goApply()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-secondary px-6 py-4 text-[15px] font-black text-white shadow-lg shadow-secondary/25 hover:bg-secondary/90 transition-colors"
              >
                <FileText className="h-5 w-5" />
                {t("study.ctaConsult")}
              </button>
              <button
                type="button"
                onClick={() => scrollTo(expRef)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/5 px-6 py-4 text-[15px] font-bold text-white hover:bg-white/10 transition-colors"
              >
                <PlayCircle className="h-5 w-5" />
                {t("study.ctaTry")}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-semibold text-white/65">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-secondary" /> {t("study.consultOnly")}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-secondary" /> 30초면 끝</span>
              <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-secondary" /> 초등~성인</span>
            </div>

            {refCode && (
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11.5px] font-bold text-white/80">
                <GraduationCap className="h-3.5 w-3.5 text-secondary" />
                {repName ? `${repName} 담당자 링크로 접속했습니다` : "담당자 링크로 접속했습니다"}
              </p>
            )}
          </motion.div>
        </div>
      </section>

      {/* ─────────── 소개 영상 + 4단계 ─────────── */}
      <section ref={videoRef} className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 sm:-mt-12 relative">
        <div className="rounded-3xl bg-white shadow-2xl border border-border overflow-hidden">
          <div className="grid lg:grid-cols-5">
            <div className="lg:col-span-3 bg-[#0b1a2b] relative aspect-video lg:aspect-auto lg:min-h-[320px]">
              {!videoMissing ? (
                <video
                  className="h-full w-full object-cover"
                  controls
                  playsInline
                  preload="metadata"
                  poster={POSTER_SRC}
                  src={VIDEO_SRC}
                  onError={() => setVideoMissing(true)}
                >
                  <p className="text-white p-6 text-sm">{t("study.videoMissing")}</p>
                </video>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
                      <PlayCircle className="h-9 w-9 text-white/50" />
                    </div>
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-black text-white">SOON</span>
                  </div>
                  <p className="text-white/70 text-sm font-semibold max-w-xs leading-relaxed">{posterLabel}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["① 게임 예습", "② LIVE 수업", "③ AI·전화 말하기", "④ 반복·기록"].map((s) => (
                      <span key={s} className="rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-[11.5px] font-bold text-white/85">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-2 p-6 sm:p-8">
              <h2 className="text-xl font-black text-primary tracking-tight">{t("study.videoTitle")}</h2>
              <p className="mt-2 text-[13.5px] font-medium text-muted-foreground leading-relaxed">{t("study.videoDesc")}</p>
              <div className="mt-5 space-y-3">
                {FLOW.map((f) => (
                  <div key={f.step} className="flex items-start gap-3">
                    <span className="mt-0.5 w-8 h-8 rounded-xl bg-primary/8 text-primary flex items-center justify-center shrink-0">
                      <f.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-black text-foreground">
                        <span className="text-secondary mr-1.5">{f.step}</span>{f.title}
                      </div>
                      <div className="text-[12px] font-medium text-muted-foreground leading-snug mt-0.5">{f.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── 5대 핵심 구성 ─────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1.5 text-[11.5px] font-black text-secondary">
            <Sparkles className="h-3.5 w-3.5" /> WHY YOUNGGO
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-black text-primary tracking-tight">{t("study.coreTitle")}</h2>
          <p className="mt-3 text-[13.5px] sm:text-sm font-medium text-muted-foreground leading-relaxed">{t("study.coreDesc")}</p>
        </div>

        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CORE.map((c, i) => (
            <div
              key={c.title}
              className={`rounded-3xl border border-border bg-white p-6 shadow-sm hover:shadow-xl transition-shadow ${
                i === 0 ? "sm:col-span-2 lg:col-span-1" : ""
              }`}
            >
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${c.color} flex items-center justify-center shadow-md`}>
                <c.icon className="h-6 w-6 text-white" />
              </div>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-[10.5px] font-black tracking-widest text-muted-foreground">{c.en}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-bold text-muted-foreground">{c.tag}</span>
              </div>
              <h3 className="mt-1.5 text-[17px] font-black text-primary tracking-tight">{c.title}</h3>
              <p className="mt-1.5 text-[13px] font-medium text-muted-foreground leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─────────── 교재·게임 체험 ─────────── */}
      <section ref={expRef} className="mt-14 sm:mt-20 bg-white border-y border-border scroll-mt-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-primary tracking-tight">{t("study.expTitle")}</h2>
              <p className="mt-2 text-[13.5px] font-medium text-muted-foreground max-w-2xl leading-relaxed">{t("study.expDesc")}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-secondary/10 px-3 py-1.5 text-[11.5px] font-black text-secondary">
              <CheckCircle2 className="h-3.5 w-3.5" /> 결제 없이 바로 체험
            </span>
          </div>

          <div className="mt-7 grid sm:grid-cols-2 gap-4">
            {EXPERIENCE.map((x) => (
              <Link
                key={x.to}
                to={x.to}
                className="group rounded-3xl border border-border bg-background p-5 flex gap-4 hover:border-secondary hover:bg-white hover:shadow-lg transition-all"
              >
                <span className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0 group-hover:bg-secondary transition-colors">
                  <x.icon className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-black text-primary tracking-tight">{x.title}</h3>
                  <p className="mt-1 text-[12.5px] font-medium text-muted-foreground leading-relaxed">{x.desc}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-black text-secondary">
                    {x.cta} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────── 요금제 ─────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-primary tracking-tight">{t("study.priceTitle")}</h2>
          <p className="mt-2 text-[13px] font-semibold text-muted-foreground">{t("study.priceDesc")}</p>
        </div>

        <div className="mt-9">
          <div className="flex items-center gap-2 mb-4">
            <MessageCircle className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-black text-primary tracking-tight">1:1 PERSONAL</h3>
            <span className="text-[12px] font-bold text-muted-foreground">1:1 전용 · 60분 / 90분</span>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            {PERSONAL.map((p) => (
              <PriceCard
                key={p.name}
                item={p}
                type="personal"
                applyLabel={t("study.ctaConsult")}
                onApply={() => goApply(`${p.name === "PERSONAL 60" ? "1:1 PERSONAL 60 (월 199,000원)" : "1:1 PERSONAL 90 (월 299,000원)"}`)}
              />
            ))}
          </div>
        </div>

        <div className="mt-12">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-accent" />
            <h3 className="text-lg font-black text-primary tracking-tight">GROUP SPEAKING</h3>
            <span className="text-[12px] font-bold text-muted-foreground">90분 수업 · 소수정예</span>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {GROUP.map((g) => (
              <PriceCard
                key={g.name}
                item={g}
                type="group"
                applyLabel={t("study.ctaConsult")}
                onApply={() => goApply(`GROUP SPEAKING ${g.name} (월 ${g.price}원)`)}
              />
            ))}
          </div>

          <div className="mt-5 rounded-3xl border border-accent/25 bg-accent/5 p-5 sm:p-6">
            <h4 className="text-[14px] font-black text-accent">그룹 공통 혜택 7가지</h4>
            <ul className="mt-3 grid sm:grid-cols-2 gap-2">
              {GROUP_BENEFITS.map((b) => (
                <li key={b} className="flex items-start gap-2 text-[13px] font-medium text-foreground/80">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-accent" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ─────────── FAQ ─────────── */}
      <section className="bg-white border-y border-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <h2 className="text-2xl sm:text-3xl font-black text-primary tracking-tight text-center">{t("study.faqTitle")}</h2>
          <Accordion type="single" collapsible className="mt-6 bg-background rounded-3xl border border-border px-5">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`faq-${i}`} className="border-b last:border-0">
                <AccordionTrigger className="text-left text-[14px] font-bold text-foreground hover:no-underline py-4">
                  <span className="flex items-start gap-2.5">
                    <span className="text-secondary font-black">Q.</span>
                    {f.q}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-[13.5px] leading-relaxed text-muted-foreground font-medium pl-6">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* ─────────── 수업 신청 (신청서) ─────────── */}
      <section ref={applyRef} id="apply" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 scroll-mt-20">
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2">
            <h2 className="text-2xl sm:text-3xl font-black text-primary tracking-tight">{t("study.formTitle")}</h2>
            <p className="mt-2 text-[13.5px] font-medium text-muted-foreground leading-relaxed">{t("study.formDesc")}</p>

            <div className="mt-6 space-y-4">
              {[
                { icon: Clock, title: "연락 가능한 시간에 맞춰 연락", desc: "신청서에 남긴 시간대를 골라 두시면 그때 연락드립니다." },
                { icon: ShieldCheck, title: "상담만 받고 결정해도 됩니다", desc: "등록을 권하는 연락이 아닙니다. 수업료·일정만 확인하세요." },
                { icon: GraduationCap, title: "레벨·목표에 맞춰 과정 추천", desc: "1:1과 그룹 중 어느 쪽이 맞는지 함께 정합니다." },
              ].map((b) => (
                <div key={b.title} className="flex items-start gap-3 rounded-2xl border border-border bg-white p-4">
                  <span className="w-9 h-9 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center shrink-0">
                    <b.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-black text-foreground">{b.title}</div>
                    <div className="text-[12px] font-medium text-muted-foreground mt-0.5 leading-relaxed">{b.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl bg-primary text-white p-5">
              <div className="text-[11.5px] font-bold text-white/60">연락 가능 시간</div>
              <div className="mt-1 flex items-center gap-2 text-xl font-black tracking-tight">
                <Clock className="h-5 w-5 text-secondary" /> 평일 10:00 ~ 21:00
              </div>
              <div className="mt-1 text-[11.5px] font-semibold text-white/60">
                점심시간(12:00~14:00)은 제외입니다. 신청서에 고르신 시간에 맞춰 담당 선생님이 연락드립니다.
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div ref={formRef} className="rounded-3xl border border-border bg-white p-6 sm:p-8 shadow-xl scroll-mt-24">
              {done ? (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center py-6">
                  <div className="w-16 h-16 mx-auto rounded-full bg-secondary/12 flex items-center justify-center">
                    <CheckCircle2 className="h-9 w-9 text-secondary" />
                  </div>
                  <h3 className="mt-4 text-2xl font-black text-primary tracking-tight">{t("study.successTitle")}</h3>
                  <p className="mt-2 text-[13.5px] font-medium text-muted-foreground leading-relaxed">{t("study.successDesc")}</p>
                  <p className="mt-1.5 text-[12px] font-bold text-secondary">{t("study.successShared")}</p>

                  <div className="mt-5 rounded-2xl bg-background border border-border p-4 text-left space-y-1.5">
                    <div className="flex justify-between text-[13px] font-semibold"><span className="text-muted-foreground">이름</span><span className="font-black text-foreground">{done.name}</span></div>
                    <div className="flex justify-between text-[13px] font-semibold"><span className="text-muted-foreground">전화번호</span><span className="font-black text-foreground">{done.phone}</span></div>
                    <div className="flex justify-between text-[13px] font-semibold"><span className="text-muted-foreground">통화 가능</span><span className="font-black text-secondary">{done.callTime}</span></div>
                    <div className="flex justify-between text-[13px] font-semibold"><span className="text-muted-foreground">관심 과정</span><span className="font-black text-foreground text-right max-w-[60%]">{done.program}</span></div>
                  </div>

                  {storedOffline && (
                    <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] font-semibold text-amber-800 text-left">
                      지금 연결이 잠시 불안정해 이 기기에 신청을 보관했습니다. 연결되면 자동으로 전송됩니다.
                    </p>
                  )}

                  <div className="mt-5 flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="flex-1 rounded-xl border border-border px-4 py-3 text-[13.5px] font-black text-foreground hover:bg-muted transition-colors"
                    >
                      {t("study.successAgain")}
                    </button>
                    <Link
                      to="/games"
                      className="flex-1 rounded-xl bg-primary px-4 py-3 text-[13.5px] font-black text-white hover:bg-primary/90 transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      게임 먼저 해 보기 <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              ) : (
                <form onSubmit={submit} noValidate>
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="st-name" className="block text-[12.5px] font-black text-foreground mb-1.5">
                          {t("study.fName")} <span className="text-accent">*</span>
                        </label>
                        <input
                          id="st-name"
                          ref={nameRef}
                          value={form.name}
                          onChange={(e) => set("name", e.target.value)}
                          placeholder="홍길동"
                          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-[14px] font-semibold outline-none focus:border-secondary focus:bg-white focus:ring-4 focus:ring-secondary/10"
                        />
                        {errors.name && <p className="mt-1 text-[11.5px] font-bold text-destructive">{errors.name}</p>}
                      </div>
                      <div>
                        <label htmlFor="st-phone" className="block text-[12.5px] font-black text-foreground mb-1.5">
                          {t("study.fPhone")} <span className="text-accent">*</span>
                        </label>
                        <input
                          id="st-phone"
                          type="tel"
                          inputMode="tel"
                          value={form.phone}
                          onChange={(e) => set("phone", e.target.value)}
                          placeholder="010-1234-5678"
                          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-[14px] font-semibold outline-none focus:border-secondary focus:bg-white focus:ring-4 focus:ring-secondary/10"
                        />
                        {errors.phone && <p className="mt-1 text-[11.5px] font-bold text-destructive">{errors.phone}</p>}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="st-program" className="block text-[12.5px] font-black text-foreground mb-1.5">
                        {t("study.fProgram")}
                      </label>
                      <select
                        id="st-program"
                        value={form.program}
                        onChange={(e) => set("program", e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-4 py-3 text-[14px] font-semibold outline-none focus:border-secondary focus:bg-white"
                      >
                        {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>

                    {/* 통화 가능 시간 — 이 페이지에서 가장 중요한 질문 */}
                    <div className="rounded-2xl border-2 border-secondary/30 bg-secondary/5 p-4">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-black text-primary mb-2.5">
                        <PhoneCall className="h-4 w-4 text-secondary" />
                        {t("study.fTime")} <span className="text-accent">*</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CALL_TIMES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => set("callTime", c)}
                            className={`rounded-xl border px-2 py-2.5 text-[12.5px] font-bold transition-all ${
                              form.callTime === c
                                ? "border-secondary bg-secondary text-white shadow-md shadow-secondary/25"
                                : "border-border bg-white text-foreground/75 hover:border-secondary/60"
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => set("callTime", "직접 입력")}
                        className={`mt-2 w-full rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition-all ${
                          form.callTime === "직접 입력"
                            ? "border-secondary bg-white text-secondary"
                            : "border-border bg-white text-foreground/60 hover:border-secondary/60"
                        }`}
                      >
                        {t("study.fTimeDirect")}
                      </button>
                      {form.callTime === "직접 입력" && (
                        <input
                          value={form.callTimeCustom}
                          onChange={(e) => set("callTimeCustom", e.target.value)}
                          placeholder="예) 평일 오후 6시 30분 이후, 주말 오전"
                          className="mt-2 w-full rounded-xl border border-border bg-white px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-secondary"
                        />
                      )}
                      {errors.callTime && <p className="mt-1.5 text-[11.5px] font-bold text-destructive">{errors.callTime}</p>}
                    </div>

                    <div>
                      <label htmlFor="st-memo" className="block text-[12.5px] font-black text-foreground mb-1.5">
                        {t("study.fMemo")}
                      </label>
                      <textarea
                        id="st-memo"
                        rows={3}
                        value={form.memo}
                        onChange={(e) => set("memo", e.target.value)}
                        placeholder="예) 왕초보입니다. 회사 다니느라 저녁에만 가능해요. / 아이(초4) 수업 문의"
                        className="w-full rounded-xl border border-border bg-background px-4 py-3 text-[13.5px] font-semibold outline-none focus:border-secondary focus:bg-white focus:ring-4 focus:ring-secondary/10 resize-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-5 w-full rounded-2xl bg-secondary px-5 py-4 text-[15.5px] font-black text-white shadow-lg shadow-secondary/25 hover:bg-secondary/90 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                    {submitting ? "보내는 중..." : t("study.fSubmit")}
                  </button>
                  <p className="mt-3 text-center text-[11.5px] font-medium text-muted-foreground">{t("study.fPrivacy")}</p>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
