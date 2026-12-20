/**
 * tutorHints.js — 말하기 추천 힌트 3개 (0원 · 규칙 기반 로컬 힌트 은행)
 *
 * 왜 필요한가
 *  · 스피킹맥스(맥스 AI)의 '힌트' 버튼처럼, 초보자가 "뭐라고 말하지?" 하고 멈추지 않도록
 *    지금 AI 질문에 맞는 추천 답변 문장 3개를 보여 준다. 문장을 누르면 바로 전송, 🔊 를 누르면 따라 읽기.
 *  · AI(/api/tutor · Gemini)가 준 chips(추천 답변)가 있으면 그것을 먼저 쓰고,
 *    3개가 안 차면 질문 문장의 핵심어로 아래 힌트 은행에서 채운다. 외부 API 호출 0회.
 */
import { getScenario } from './aiTutor.js';

/* 질문 문장 → 추천 답변 3개 (한국어 뜻 포함) */
const HINT_BANK = [
  {
    re: /what(?:'s| is) your name|your name\b|may i have your name|how do i call you/i,
    hints: [
      { en: 'My name is Jueun.', ko: '제 이름은 주은이에요.' },
      { en: "I'm Jueun.", ko: '저는 주은이에요.' },
      { en: 'You can call me Jueun.', ko: '저를 주은이라고 불러 주세요.' },
    ],
  },
  {
    re: /how are you|how have you been|how(?:'s| is) it going|how do you feel|how was your day|how was school today/i,
    hints: [
      { en: "I'm good, thank you!", ko: '잘 지내요, 고마워요!' },
      { en: "I'm doing great!", ko: '아주 잘 지내요!' },
      { en: 'Not bad! How about you?', ko: '괜찮아요! 너는 어때요?' },
    ],
  },
  {
    re: /nice to meet you|glad to meet you/i,
    hints: [
      { en: 'Nice to meet you, too!', ko: '만나서 반가워요!' },
      { en: 'Glad to meet you!', ko: '만나서 기뻐요!' },
      { en: "It's nice to see you.", ko: '뵈어서 반가워요.' },
    ],
  },
  {
    re: /where are you from|where do you live|where were you born/i,
    hints: [
      { en: "I'm from Korea.", ko: '저는 한국에서 왔어요.' },
      { en: 'I live in Seoul.', ko: '저는 서울에 살아요.' },
      { en: "I'm from Goyang, Korea.", ko: '저는 한국 고양시에서 왔어요.' },
    ],
  },
  {
    re: /how old are you|what grade/i,
    hints: [
      { en: "I'm thirteen years old.", ko: '저는 열세 살이에요.' },
      { en: "I'm a middle school student.", ko: '저는 중학생이에요.' },
      { en: "I'm in the eighth grade.", ko: '저는 중학교 2학년이에요.' },
    ],
  },
  {
    re: /hobby|free time|for fun|what do you (?:like to do|do)|your interest/i,
    hints: [
      { en: 'I like playing soccer.', ko: '저는 축구하는 걸 좋아해요.' },
      { en: 'I enjoy listening to music.', ko: '저는 음악 듣는 걸 즐겨요.' },
      { en: 'I like watching movies.', ko: '저는 영화 보는 걸 좋아해요.' },
    ],
  },
  {
    re: /what did you do|what have you done|how was your (?:weekend|yesterday)/i,
    hints: [
      { en: 'I played soccer with my friends.', ko: '친구들과 축구를 했어요.' },
      { en: 'I studied English at home.', ko: '집에서 영어를 공부했어요.' },
      { en: 'I watched a movie with my family.', ko: '가족과 영화를 봤어요.' },
    ],
  },
  {
    re: /what will you do|what are you going to do|this weekend|tomorrow|your plan|any plans/i,
    hints: [
      { en: "I'm going to meet my friends.", ko: '친구들을 만날 거예요.' },
      { en: 'I will study for the exam.', ko: '시험 공부를 할 거예요.' },
      { en: "I'm going to stay home and rest.", ko: '집에서 쉴 거예요.' },
    ],
  },
  {
    re: /what (?:food|do you like to eat)|lunch|dinner|breakfast|hungry|favorite food/i,
    hints: [
      { en: 'I like pizza.', ko: '저는 피자를 좋아해요.' },
      { en: 'I ate rice and kimchi.', ko: '밥과 김치를 먹었어요.' },
      { en: 'I want to eat noodles.', ko: '국수를 먹고 싶어요.' },
    ],
  },
  {
    re: /weather|rainy|sunny|how(?:'s| is) the weather/i,
    hints: [
      { en: "It's sunny today.", ko: '오늘은 화창해요.' },
      { en: 'I like sunny days.', ko: '저는 맑은 날이 좋아요.' },
      { en: 'It was a little cold.', ko: '조금 추웠어요.' },
    ],
  },
  {
    re: /exam|test|subject|class at school|what did you learn/i,
    hints: [
      { en: 'I have an English exam tomorrow.', ko: '내일 영어 시험이 있어요.' },
      { en: 'My favorite subject is science.', ko: '제가 좋아하는 과목은 과학이에요.' },
      { en: 'I studied English with my friends.', ko: '친구들과 영어를 공부했어요.' },
    ],
  },
  {
    re: /travel|trip|vacation|holiday/i,
    hints: [
      { en: 'I want to travel to Sydney.', ko: '시드니로 여행 가고 싶어요.' },
      { en: 'I like going to the beach.', ko: '저는 바다에 가는 걸 좋아해요.' },
      { en: "I'm going to visit Japan.", ko: '일본에 방문할 거예요.' },
    ],
  },
  {
    re: /what can i get|may i take your order|would you like to (?:drink|order)|coffee|menu/i,
    hints: [
      { en: 'I want a latte, please.', ko: '라테 한 잔 주세요.' },
      { en: 'Can I get an iced americano?', ko: '아이스 아메리카노 한 잔 주시겠어요?' },
      { en: "I'd like a green tea, please.", ko: '녹차 한 잔 주세요.' },
    ],
  },
  {
    re: /passport|flight|boarding|hotel|airport|suitcase/i,
    hints: [
      { en: 'Here is my passport.', ko: '여기 제 여권이요.' },
      { en: "I'm flying to Sydney.", ko: '시드니로 가는 비행기예요.' },
      { en: 'I have one suitcase.', ko: '가방이 하나 있어요.' },
    ],
  },
  {
    re: /how much|pay|total|price|receipt/i,
    hints: [
      { en: 'How much is it?', ko: '얼마예요?' },
      { en: 'Can I pay by card?', ko: '카드로 계산할 수 있나요?' },
      { en: "That sounds good, I'll take it.", ko: '좋아요, 그걸로 할게요.' },
    ],
  },
  {
    re: /project|meeting|update|schedule|deadline|team/i,
    hints: [
      { en: 'We finished the first draft last week.', ko: '지난주에 첫 초안을 끝냈어요.' },
      { en: 'The schedule is on track.', ko: '일정은 순조로워요.' },
      { en: 'We need two more days to review it.', ko: '검토하는 데 이틀 더 필요해요.' },
    ],
  },
  {
    re: /tell me about yourself|introduce yourself|about you/i,
    hints: [
      { en: 'My name is Jueun and I love learning English.', ko: '제 이름은 주은이고 영어 배우는 걸 좋아해요.' },
      { en: "I'm a student who loves learning languages.", ko: '저는 언어 배우기를 좋아하는 학생이에요.' },
      { en: "I'm friendly and hardworking.", ko: '저는 친절하고 열심히 하는 사람이에요.' },
    ],
  },
  {
    re: /experience|strength|weakness|good at|goal/i,
    hints: [
      { en: "I'm good at working with people.", ko: '저는 사람들과 일하는 걸 잘해요.' },
      { en: 'I have two years of experience in customer service.', ko: '고객 서비스 경력이 2년 있어요.' },
      { en: "I'm a fast learner.", ko: '저는 빨리 배우는 편이에요.' },
    ],
  },
];

/* 어느 질문에도 맞지 않을 때 쓰는 마지막 3개 */
const GENERIC_HINTS = [
  { en: "That's a good question!", ko: '좋은 질문이에요!' },
  { en: 'I think so.', ko: '저도 그렇게 생각해요.' },
  { en: 'Can you help me say it in English?', ko: '영어로 어떻게 말하는지 도와줄 수 있어요?' },
];

function normalizeKey(text) {
  return String(text || '').toLowerCase().replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * 지금 AI 질문에 맞는 추천 답변 힌트 3개를 만든다.
 * @param {{chips?:string[], tutorText?:string, scenarioId?:string, max?:number}} input
 * @returns {Array<{en:string, ko:string}>} 정확히 max(기본 3)개
 */
export function buildHints({ chips = [], tutorText = '', scenarioId = 'intro', max = 3 } = {}) {
  const out = [];
  const seen = new Set();
  const push = (item) => {
    if (out.length >= max) return;
    const en = typeof item === 'string' ? String(item).trim() : String(item?.en || '').trim();
    if (!en) return;
    const key = normalizeKey(en);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const ko = typeof item === 'string' ? '' : String(item?.ko || '').trim();
    out.push({ en, ko });
  };

  /* ① AI 가 방금 질문에 맞춰 준 추천 답변(chips)을 먼저 */
  for (const chip of Array.isArray(chips) ? chips : []) push(chip);

  /* ② 질문 핵심어로 힌트 은행 채우기 */
  const text = String(tutorText || '');
  for (const entry of HINT_BANK) {
    if (out.length >= max) break;
    if (!entry.re.test(text)) continue;
    for (const hint of entry.hints) push(hint);
  }

  /* ③ 시나리오 기본 추천 답변 */
  if (out.length < max) {
    const scenario = getScenario(scenarioId);
    for (const chip of scenario?.chips || []) push(chip);
  }

  /* ④ 마지막 안전망 */
  for (const hint of GENERIC_HINTS) push(hint);

  return out.slice(0, max);
}
