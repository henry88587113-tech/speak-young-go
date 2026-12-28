import { buildMemoryPromptBlock } from './tutorMemory.js';
import { reportUserBlock } from './errorReporter.js';
import { EASY_CORRECTION_RULES_EN, cleanEasyWhy } from './easyCorrection.js';

/** 🚨 AI 티키타카 실패 신고(관제탑 「사용자 실시간 막힘」 카드 · 개인정보 0) */
function failTutor(reason) {
  try {
    reportUserBlock({ site: 'younggo', action: 'tikitaka', code: String(reason || 'failed'), message: `AI 티키타카 응답 실패 (${reason || 'failed'})` });
  } catch (e) { /* noop */ }
  return { ok: false, reason };
}

/**
 * fastTutor.js — 아바타 통화의 '첫 소리까지' 지연을 줄이는 초고속 대화 경로. (영고판)
 *
 * 왜 필요한가
 *  · 브라우저에서 Gemini(gemini-3.5-flash-lite)를 직접 부르면, 긴 지시문 + 큰 JSON 스키마 때문에
 *    실측 2~3초가 걸린다. 그 뒤에 성우 음성(Edge-TTS)이 1초 → 말을 마친 뒤 첫 소리까지 4초 안팎.
 *  · younggo-voice-api /api/tutor 는 Groq(openai/gpt-oss-120b)를 1순위로 타서 같은 대화를 0.5~0.7초에 돌려준다.
 *    (키는 Vercel 환경변수에만 있고 브라우저로 내려오지 않는다)
 *
 * 순서
 *  1순위 이 파일 → 실패하면 기존 Gemini 직접 호출(geminiTutor.requestGeminiTutor) → 마지막은 내장 엔진.
 *  답의 모양은 기존 Gemini 응답과 같게 맞춰 두어 화면 코드가 그대로 받는다.
 */

export const TUTOR_API_URL = 'https://younggo-voice-api.vercel.app/api/tutor';

/** 통화 체감 한도 — 이 시간을 넘으면 기다리지 않고 기존 Gemini 경로로 넘어간다 */
const FAST_TIMEOUT_MS = 2600;

const SYSTEM_PROMPT = `You are Ava, a warm, upbeat native-English teacher at a Korean English academy, talking with one Korean learner in real time by voice.

[TOP RULE — topic continuity, overrides everything else]
- FIRST react to and empathize with the exact thing the learner just said.
- Then stay ONLY on that same topic. You may add at most ONE short follow-up question about it.
- NEVER jump to an unrelated new topic or question. (Example: learner says "I'm going to meet my friends" → do NOT ask "Do you like dramas?".)
- Read the earlier messages: continue the same thread you were already talking about. If the learner answers your question, respond to that answer before anything else.

[SAY]
- 1-2 short, natural English sentences (the spoken line under about 25 words). Every extra word is extra seconds before the learner hears you.
- NATURAL SPOKEN STYLE: contractions (it's, that's, you're, I'll) and small, varied reactions ("Oh, nice!", "Aw, really?", "Haha, that's fun!", "No way!"). Never repeat the same reaction opener. Never say textbook/chatbot lines: "How can I help you?", "That is a good question!", "What would you like to do?".
- reply_ko must sound like a Korean friend-teacher talking in natural 해요체 — no 번역투 (never "그렇군요", "좋은 질문입니다", "당신은").
- React to the exact detail the learner just said and build on it. Do NOT force a question at the end of every line.
- If the learner asks YOU a question, answer it first and react warmly — never send their own question back at them.
- A short follow-up question only when it genuinely keeps the talk going (at most one, and not every turn).
- Friendly, not textbook. Never repeat a question you already asked. Follow the topic the learner raised.

[CORRECT — ECHO STYLE, never say "Wrong!"]
- NEVER say "Wrong", "No", "Incorrect" and NEVER stop the conversation. The talk must keep flowing warmly.
- If the learner's English has a grammar, word-choice or spelling problem, ECHO the correct full sentence back naturally as the first part of your spoken reply, then add at most one short 1-line tip. Example: learner says "I goed to the park" → reply_en: "Oh, you went to the park! That sounds fun. What did you do there?" and tip_ko: "어제 일이라 went로 말해요."
- Put the full natural sentence the learner should have said in correction.corrected, and at most 1 issue: exact wrong fragment (from), correct fragment (to), and why = one short easy-Korean sentence.
- If it is already fine: has_issues=false, corrected="" and issues=[].

${EASY_CORRECTION_RULES_EN}

[KOREAN REPLY — understand it and bridge gently to English]
- Beginners may answer in Korean. If the learner speaks Korean (or mixes Korean and English), understand what they meant and do NOT scold or stop.
- Reply in natural English that starts with an "Oh, you meant '...'!" style restatement of their meaning, then keep the conversation going with an easy English follow-up. Example: learner says "배고파" → reply_en: "Oh, you meant 'I'm hungry'! Let's say it together. Are you hungry now?"
- Put that English sentence (e.g. "I'm hungry.") in correction.corrected with has_issues=true, one issue {from: the Korean words they said, to: the English sentence, why: "영어로는 이렇게 말해요."}, and tip_ko = one short Korean encouragement.
- reply_en must always stay in English.

[MEMORY — natural personalization]
- If a LEARNER MEMORY block is given in the context, it came from earlier talks with this learner. Use it lightly and naturally when it fits (name, likes, plans, past fixes) — never recite it like a list.

[OUTPUT]
Return only this JSON object (no markdown, no code fence):
{"reply_en":"what you say out loud (English)","reply_ko":"one short natural Korean sentence explaining it (해요체, no subject, never 여러분/당신)","praise_ko":"short Korean praise, or \\"\\"","correction":{"has_issues":false,"corrected":"","issues":[{"from":"","to":"","why":""}],"tip_ko":""},"chips":["3 very short English sentences the learner could say next — answers to YOUR question just now, new every turn"]}`;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** {role:'student'|'tutor', text} 와 {role:'learner', ko} 둘 다 받는다 */
function toChatMessages(history, studentText) {
  const turns = (Array.isArray(history) ? history : [])
    .map((t) => {
      if (!t) return null;
      const content = str(t.text) || str(t.ko) || str(t.english);
      if (!content) return null;
      const isLearner = t.role === 'student' || t.role === 'learner';
      return { role: isLearner ? 'user' : 'assistant', content };
    })
    .filter(Boolean)
    .slice(-12);
  turns.push({ role: 'user', content: String(studentText || '').trim() });
  return turns;
}

/**
 * 모델이 JSON 을 코드블록·문자열로 감싸 보낸 경우 · 서버 파서가 깨진 경우를 풀어 준다.
 * (2026-12-23 라이브 검증: body.data 가 비고 body.reply 에 JSON 문자열이 오면 통짜가 말풍선·TTS 로 샜다)
 */
function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  let text = String(value).trim();
  if (!text) return null;
  if (text.startsWith('```')) text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    const direct = JSON.parse(text);
    if (direct && typeof direct === 'object') return direct;
  } catch (e) { /* 아래에서 잘라 본다 */ }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const sliced = JSON.parse(text.slice(start, end + 1));
    return sliced && typeof sliced === 'object' ? sliced : null;
  } catch (e) {
    return null;
  }
}

/** reply 자리에 JSON 문자열이 들어왔는지 (모델이 스키마를 문자열로 감싸 보낸 경우) */
function isJsonish(value) {
  const text = String(value || '').trim();
  if (!text.startsWith('{') && !text.startsWith('[')) return false;
  return /"\s*(reply_en|reply_ko|reply|english|korean|correction|chips|praise_ko|issues)"\s*:/.test(text);
}

/** Gemini 응답과 같은 모양으로 맞춘다 (영고 화면이 그대로 받도록) */
function normalize(data, rawReply) {
  // data 가 비었거나 reply_en 이 없거나, reply 자리에 JSON 문자열이 들어오면 직접 풀어 본다 — JSON 통짜를 말하지 않게
  let source = data && typeof data === 'object' ? data : (parseJsonObject(data) || {});
  if (!source || !(str(source.reply_en) || str(source.reply))) source = { ...(source || {}), ...(parseJsonObject(rawReply) || {}) };
  const badEn = isJsonish(str(source.reply_en));
  const badReply = isJsonish(str(source.reply));
  if (badEn || badReply) {
    const merged = { ...source, ...(parseJsonObject(badEn ? source.reply_en : source.reply) || {}) };
    source = { ...merged, reply_en: '', reply: '' };
  }
  const english = isJsonish(str(source.reply_en)) || isJsonish(str(source.reply))
    ? ''
    : (str(source.reply_en) || str(source.reply) || (isJsonish(str(rawReply)) ? '' : str(rawReply)));
  if (!english) return null;
  const rawCorrection = source?.correction || {};
  const issues = (Array.isArray(rawCorrection.issues) ? rawCorrection.issues : [])
    .filter((i) => i && (str(i.from) || str(i.to)))
    .slice(0, 2)
    .map((i) => ({ kind: 'fast', from: str(i.from), to: str(i.to), why: cleanEasyWhy(str(i.why) || str(i.why_ko)) }));
  const tip = cleanEasyWhy(str(rawCorrection.tip_ko) || str(source?.tip));
  const correctedText = str(rawCorrection.corrected);
  const chips = (Array.isArray(source?.chips) ? source.chips : [])
    .map((c) => (typeof c === 'string' ? str(c) : str(c?.en) || str(c?.ko)))
    .filter(Boolean)
    .slice(0, 3);
  // 2026-12-25 자연스러운 한국인 대화법 — 모델이 섞어 보내는 번역투 상투어를 사람 말로 정리
  const softenKo = (v) => {
    let out = str(v);
    for (const [stiff, natural] of [['어떻게 도와드릴까요', '뭐 도와드릴까요'], ['좋은 질문입니다', '오, 좋은 질문이에요'], ['좋은 생각이에요', '오, 좋은 생각이에요'], ['그렇군요', '아, 그렇네요'], ['당신은 ', ''], ['당신의 ', '']]) {
      out = out.split(stiff).join(natural);
    }
    return out;
  };
  return {
    ok: true,
    english,
    korean: softenKo(source?.reply_ko),
    praise: softenKo(source?.praise_ko),
    chips,
    correction: {
      original: '',
      corrected: correctedText,
      issues,
      tips: tip ? [tip] : [],
      // 교정 문장만 있고 issues 가 비어 와도 카드에 올바른 문장을 보여 준다
      hasIssues: Boolean(rawCorrection.has_issues) && (issues.length > 0 || Boolean(correctedText)),
      isKorean: false,
      source: 'fast',
    },
  };
}

/**
 * 초고속 선생님 응답.
 * @param {{scenarioId?:string, scenario?:object, history?:Array, studentText:string, name?:string, timeoutMs?:number}} payload
 * @returns {Promise<object>} 성공하면 {ok:true, english, korean, praise, chips, correction, latencyMs, provider}
 */
export async function askFastTutor({ scenarioId = '', scenario = null, history = [], studentText = '', name = '', memory = null, timeoutMs = FAST_TIMEOUT_MS } = {}) {
  const text = String(studentText || '').trim();
  if (!text) return { ok: false, reason: 'empty' };

  const memoryBlock = buildMemoryPromptBlock(memory);
  const context = [
    scenarioId ? `SCENARIO (${scenarioId}): ${str(scenario?.title) || str(scenario?.en_title)} — ${str(scenario?.goal)}` : '',
    str(scenario?.opener) ? `Opening line you already said: "${str(scenario.opener)}"` : '',
    name ? `The learner's name is ${str(name)}.` : '',
    memoryBlock,
  ].filter(Boolean).join('\n');

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : 0;
  const startedAt = Date.now();
  let res;
  try {
    res = await fetch(TUTOR_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        site: 'younggo',
        tier: 'free',
        lang: 'en',
        outputMode: 'raw',
        maxTokens: 380,
        temperature: 0.7,
        systemPrompt: context ? `${SYSTEM_PROMPT}\n\n${context}` : SYSTEM_PROMPT,
        messages: toChatMessages(history, text),
      }),
      signal: controller?.signal,
    });
  } catch (e) {
    if (timer) clearTimeout(timer);
    return failTutor(e?.name === 'AbortError' ? 'timeout' : 'network');
  }
  if (timer) clearTimeout(timer);
  if (!res.ok) return failTutor(`http_${res.status}`);

  let body;
  try {
    body = await res.json();
  } catch (e) {
    return failTutor('bad_response');
  }
  if (!body || body.ok === false) return failTutor('provider_failed');

  const parsed = normalize(body.data || null, body.reply);
  if (!parsed) return failTutor('unparsed');
  return { ...parsed, latencyMs: Date.now() - startedAt, provider: body.provider || '' };
}
