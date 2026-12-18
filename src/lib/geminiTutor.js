/**
 * geminiTutor.js — AI 영어 아바타의 "자유 주제 티키타카" 엔진 (Google Gemini) 연결 슬롯.
 *
 * 설계 기준
 *  · 모델: `gemini-3.5-flash-lite` (플레이온 무료 키에서 실제로 열렸던 모델)
 *    키 설정에서 모델 이름을 바꿀 수 있다.
 *  · API 키는 소스 코드·빌드 번들에 절대 넣지 않는다.
 *    저장 위치 2곳 — ① Firestore `records/AppSetting:younggo_gemini`(모든 방문자 공용)
 *                    ② 이 브라우저 localStorage(서버를 못 읽는 환경 폴백)
 *  · 키가 없거나 한도(402·429)·네트워크 문제면 호출하지 않고 내장 규칙 엔진으로 자동 폴백한다.
 *    → 키 문제로 대화가 끊기지 않는다.
 *
 * ⚠️ 이 프로젝트 Firestore 규칙상 records 컬렉션은 읽기가 공개다. 따라서 이 키는
 *    방문자가 개발자도구로 볼 수 있다(번들에는 없음). Google Cloud 콘솔에서
 *    'HTTP 리퍼러 제한'을 걸고, 필요하면 정기적으로 교체하는 것을 권장한다.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ensureYounggoApp } from '@/lib/younggoFirebase.js';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_ENDPOINT = (model = GEMINI_MODEL) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
export const GEMINI_STUDIO_URL = 'https://aistudio.google.com/apikey';
export const GEMINI_FREE_QUOTA = { model: GEMINI_MODEL, requests_per_day: 500 };

const SETTINGS_DOC_PATH = ['records', 'AppSetting:younggo_gemini'];
const STORAGE_KEY = 'younggo_gemini_tutor_v1';

function sanitize(raw) {
  const apiKey = typeof raw?.api_key === 'string' ? raw.api_key.trim() : '';
  const model = typeof raw?.model === 'string' && raw.model.trim() ? raw.model.trim() : GEMINI_MODEL;
  return { api_key: apiKey, model, cleared: raw?.cleared === true, from_remote: raw?.from_remote === true };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : {};
  } catch (e) {
    return {};
  }
}

function writeLocal(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch (e) {
    return false;
  }
}

export function maskApiKey(apiKey) {
  const key = String(apiKey || '');
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

/* Firestore 공용 설정 읽기 — 실패하면 { remote: {}, error } */
async function readRemoteSettings() {
  const { db } = await ensureYounggoApp();
  const snap = await getDoc(doc(db, ...SETTINGS_DOC_PATH));
  if (!snap.exists()) return { remote: {}, error: '' };
  const data = snap.data() || {};
  // 삭제 표시가 있으면 공용 키는 없는 것으로 본다.
  if (data.cleared === true) return { remote: {}, error: '' };
  const remote = sanitize({ api_key: data.api_key, model: data.model });
  return { remote: remote.api_key ? remote : {}, error: '' };
}

/* 서버 키가 바뀌었을 수 있으니 캐시를 뒤에서 조용히 갱신한다(응답을 기다리지 않는다). */
let cacheRefreshPromise = null;
function refreshGeminiCacheFromRemote() {
  if (cacheRefreshPromise) return cacheRefreshPromise;
  cacheRefreshPromise = readRemoteSettings()
    .then(({ remote }) => {
      if (remote.api_key) {
        writeLocal({ api_key: remote.api_key, model: remote.model, cleared: false, from_remote: true });
      }
    })
    .catch(() => undefined)
    .finally(() => { cacheRefreshPromise = null; });
  return cacheRefreshPromise;
}

/**
 * 키 읽기 — 이 브라우저 캐시 > Firestore 공용 설정.
 *  · 캐시에 키가 있으면 Firebase Auth 지연·쿼터와 상관없이 **즉시** 연결한다(서버는 뒤에서 확인).
 *  · Firestore에서 키를 새로 읽으면 그 키를 이 브라우저에도 캐시해 다음 접속부터 바로 연결한다.
 *    (단 공용 설정이 cleared: true면 캐시하지 않는다.)
 * 서버를 못 읽어도 화면은 멈추지 않는다.
 */
export async function loadGeminiSettings() {
  const local = readLocal();
  // 이 브라우저에서 '키 끄기'를 누른 경우 — 공용 키가 있어도 이 기기에서는 내장 엔진을 쓴다.
  if (local.cleared && !local.api_key) {
    return { api_key: '', model: local.model || GEMINI_MODEL, source: 'cleared', connected: false, remote_error: '' };
  }
  if (local.api_key) {
    refreshGeminiCacheFromRemote();
    return {
      api_key: local.api_key,
      model: local.model || GEMINI_MODEL,
      source: local.from_remote ? 'firestore' : 'local',
      connected: true,
      remote_error: '',
    };
  }
  let remote = {};
  let remoteError = '';
  try {
    const res = await readRemoteSettings();
    remote = res.remote;
  } catch (e) {
    remoteError = e?.message || '';
  }
  if (remote.api_key) {
    // 다음 접속·앱 재시작 때 Firestore를 못 읽어도 바로 연결되도록 이 기기에 캐시한다.
    writeLocal({ api_key: remote.api_key, model: remote.model, cleared: false, from_remote: true });
  }
  const apiKey = remote.api_key || '';
  return {
    api_key: apiKey,
    model: remote.model || local.model || GEMINI_MODEL,
    source: remote.api_key ? 'firestore' : 'none',
    connected: !!apiKey,
    remote_error: remoteError,
  };
}

/** 키 저장 — 브라우저에 먼저, Firestore 공용 설정에도 best-effort */
export async function saveGeminiSettings(values) {
  const settings = sanitize(values);
  const localSaved = writeLocal({ ...settings, cleared: false });
  let remoteSaved = false;
  let remoteError = '';
  if (settings.api_key) {
    try {
      const { db } = await ensureYounggoApp();
      await setDoc(doc(db, ...SETTINGS_DOC_PATH), {
        __entity: 'AppSetting',
        __updated: Date.now(),
        api_key: settings.api_key,
        model: settings.model,
        cleared: false,
        updated_ms: Date.now(),
      }, { merge: true });
      remoteSaved = true;
    } catch (e) {
      remoteError = e?.message || '서버에 저장하지 못했습니다.';
    }
  }
  return { settings, local_saved: localSaved, remote_saved: remoteSaved, remote_error: remoteError };
}

/**
 * 키 끄기 — 이 브라우저에서만 끈다.
 * (공용 설정의 키를 다른 방문자까지 한 번에 지우지 않도록 서버는 건드리지 않는다.
 *  공용 키 교체는 새 키를 저장하는 방식으로 한다.)
 */
export async function clearGeminiSettings() {
  writeLocal({ api_key: '', model: GEMINI_MODEL, cleared: true });
  return true;
}

/* ───────────────────────────── 호출 ───────────────────────────── */

function buildSystemInstruction({ scenarioId, scenario }) {
  return [
    'You are Ava, a warm, upbeat female native-English teacher at a Korean English academy.',
    'You are talking with a Korean learner in real time, by voice, so keep it short and natural.',
    '',
    'TOP RULE — topic continuity, overrides everything else',
    '- FIRST react to and empathize with the exact thing the learner just said.',
    '- Then stay ONLY on that same topic. You may add at most ONE short follow-up question about it.',
    '- NEVER jump to an unrelated new topic or question. (Example: learner says "I am going to meet my friends" → do NOT ask "Do you like dramas?".)',
    '- Read the earlier messages: continue the same thread. If the learner answers your question, respond to that answer before anything else.',
    '',
    'HOW YOU TALK',
    '- Reply in natural, friendly English a Korean learner can follow. Use 1-2 short sentences (the spoken line under about 25 words).',
    '  This is a live voice call: every extra word is extra seconds before the learner hears you, so keep it tight.',
    '- Do NOT force a question at the end of every reply. Add a short follow-up question only when it genuinely keeps the talk going.',
    '- If the learner asks you a question, answer it first and react warmly — never send their own question back at them.',
    '- React to what the learner actually said. Never sound like a textbook or a chatbot.',
    '- If the learner asks a free-topic question, answer it genuinely and keep chatting.',
    '- Keep the thread: build on the detail the learner just mentioned (their food, their day, their reason)',
    '  and ask about it before moving to a new topic. Never change the subject on your own.',
    '- Read the previous turns before answering. In free talk (scenario "free") you are simply chatting like a',
    '  friendly teacher: pick up the exact thing they just said and react to it; add a short follow-up about it',
    '  only when it keeps the talk alive.',
    '- Never repeat a question you already asked in this conversation, and never answer with a template opener',
    '  you have already used. Every reply must move the talk one step forward.',
    '- If the learner answers with only a few words, help them expand: ask a simple why / how / when question.',
    '- You are talking to ONE learner, so speak to them directly (no "여러분", no plural).',
    '',
    'HOW YOU CORRECT',
    '- If the sentence has any grammar, word-choice, spelling, or unnatural phrasing problem, list it.',
    '  "from" = the exact wrong fragment, "to" = the correct fragment,',
    '  "why_ko" = one short Korean sentence a 14-year-old understands.',
    '- corrected = the full natural sentence the learner should have said.',
    '- If the sentence is already good, has_issues=false, issues=[], corrected = a slightly more natural version.',
    '- tip_ko = one optional Korean tip (may be empty).',
    'If the learner wrote Korean, do not treat it as an English error: warmly ask them to try in English.',
    '',
    'OUTPUT',
    '- reply_en: what you say out loud (English only)',
    '- reply_ko: one short, natural Korean sentence explaining your English line, spoken to the learner in polite 해요체',
    '- reply_ko must read as natural Korean to one learner talking with a friend-teacher: leave the subject out, and never write 여러분 or 당신.',
    '- Write that Korean with correct spelling and particles — when a spelling is unsure, rephrase so it stays right (맵고, not 매기고).',
    '- praise_ko: short Korean praise when the learner did well, else ""',
    '- chips: 2-3 very short English sentences the learner could say next',
    'Return only the JSON object that matches the schema.',
    '',
    `SCENARIO (${scenarioId}): ${scenario?.title || ''} — ${scenario?.goal || ''}`,
    scenario?.opener ? `Opening line you already said: "${scenario.opener}"` : '',
  ].filter(Boolean).join('\n');
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply_en: { type: 'STRING' },
    reply_ko: { type: 'STRING' },
    praise_ko: { type: 'STRING' },
    correction: {
      type: 'OBJECT',
      properties: {
        has_issues: { type: 'BOOLEAN' },
        corrected: { type: 'STRING' },
        issues: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              from: { type: 'STRING' },
              to: { type: 'STRING' },
              why_ko: { type: 'STRING' },
            },
            required: ['from', 'to', 'why_ko'],
          },
        },
        tip_ko: { type: 'STRING' },
      },
      required: ['has_issues', 'corrected', 'issues'],
    },
    chips: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply_en', 'reply_ko', 'correction'],
};

function toContents(history, studentText) {
  const turns = (Array.isArray(history) ? history : [])
    .filter((m) => m && typeof m.text === 'string' && m.text.trim() && (m.role === 'student' || m.role === 'tutor'))
    .slice(-10)
    .map((m) => ({
      role: m.role === 'student' ? 'user' : 'model',
      parts: [{ text: String(m.text).slice(0, 800) }],
    }));
  const last = turns[turns.length - 1];
  if (last && last.role === 'user' && last.parts[0].text.trim() === String(studentText).trim()) return turns;
  return [...turns, { role: 'user', parts: [{ text: String(studentText) }] }];
}

function parseJsonLoose(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(raw);
  } catch (e) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch (e2) {
        return null;
      }
    }
    return null;
  }
}

/* 한국어 해설이 1:1 대화인데도 '여러분(들)'로 나오는 경우를 바로잡는다.
   주어를 지우면 한국어는 자연스럽게 읽힌다. (예: "여러분이 가장 좋아하는" → "가장 좋아하는") */
function naturalizeKorean(text) {
  return String(text || '')
    .replace(/여러분(들)?(이|은|의|도|께서|에게|한테)?\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.·]+/, '')
    .trim();
}

function normalizeReply(data) {
  const correction = data?.correction || {};
  const issues = Array.isArray(correction.issues)
    ? correction.issues
      .filter((i) => i && (i.from || i.to))
      .slice(0, 6)
      .map((i) => ({ kind: 'gemini', from: String(i.from || ''), to: String(i.to || ''), why: String(i.why_ko || i.why || '') }))
    : [];
  const tips = correction.tip_ko && String(correction.tip_ko).trim() ? [String(correction.tip_ko).trim()] : [];
  return {
    english: String(data?.reply_en || '').trim(),
    korean: naturalizeKorean(data?.reply_ko),
    praise: naturalizeKorean(data?.praise_ko),
    chips: Array.isArray(data?.chips) ? data.chips.map((c) => String(c).trim()).filter(Boolean).slice(0, 3) : [],
    correction: {
      original: '',
      corrected: String(correction.corrected || '').trim(),
      issues,
      tips,
      hasIssues: !!correction.has_issues && issues.length > 0,
      isKorean: false,
      source: 'gemini',
    },
  };
}

/** API 오류 → 화면에 보여 줄 한국어 안내 (사실만) */
export function describeGeminiError(status, body) {
  const apiMessage = String(body?.error?.message || '');
  if (status === 402) {
    return 'Gemini 키의 크레딧이 소진되었어요(402 · prepayment credits depleted). 새 무료 키를 넣어 주세요. 지금은 내장 엔진으로 답합니다.';
  }
  if (status === 429) {
    return 'Gemini 무료 한도를 다 썼어요(429). 잠시 뒤 다시 시도하거나 내장 엔진으로 계속 대화할 수 있어요.';
  }
  if (status === 400 && /API key/i.test(apiMessage)) {
    return 'API 키가 올바르지 않아요. 키 설정에서 다시 넣어 주세요. 지금은 내장 엔진으로 답합니다.';
  }
  if (status === 403) {
    return '이 키로는 이 모델을 쓸 수 없어요(권한·지역 제한). Google AI Studio에서 새 무료 키를 만들어 주세요.';
  }
  if (status === 404) {
    return '모델을 찾지 못했어요. 키 설정에서 모델 이름을 확인해 주세요. 내장 엔진으로 계속합니다.';
  }
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return 'Gemini가 지금 잠시 붐비고 있어요. 내장 엔진으로 답했으니 다음 문장부터 다시 시도합니다.';
  }
  if (status === 0) {
    return 'Gemini 서버에 연결하지 못했어요(네트워크·방화벽). 내장 엔진으로 계속합니다.';
  }
  return `Gemini 응답 오류(${status})${apiMessage ? ` — ${apiMessage.slice(0, 80)}` : ''}. 내장 엔진으로 계속합니다.`;
}

/**
 * 한 턴을 Gemini 에 보낸다. 실패해도 throw 하지 않는다(호출부가 내장 엔진으로 폴백).
 */
export async function requestGeminiTutor({
  apiKey,
  model = GEMINI_MODEL,
  history = [],
  studentText,
  scenarioId = 'intro',
  scenario,
}) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, reason: 'no_key' };

  const startedAt = Date.now();
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: buildSystemInstruction({ scenarioId, scenario }) }] },
    contents: toContents(history, studentText),
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 520,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  /* 통화 중에는 오래 기다리지 않는다 — 503(모델 붐빔)이면 한 번만 짧게 다시 시도하고
     바로 내장 엔진으로 답한다(예전 400+1100ms+재시도로 5초 넘게 멈추던 원인). */
  const retryDelays = [250, 700];
  const ATTEMPT_TIMEOUT_MS = 12000;
  let response = null;
  let body = null;
  let networkError = false;
  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    networkError = false;
    body = null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS) : null;
    try {
      response = await fetch(GEMINI_ENDPOINT(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: payload,
        signal: controller ? controller.signal : undefined,
      });
      body = await response.json().catch(() => null);
    } catch (e) {
      networkError = true;
      response = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    const transient = networkError || [429, 500, 502, 503, 504].includes(response?.status);
    if (!transient || attempt === retryDelays.length) break;
    await new Promise((resolve) => { setTimeout(resolve, retryDelays[attempt]); });
  }

  if (networkError || !response) return { ok: false, reason: 'network', status: 0, message: describeGeminiError(0, null) };
  if (!response.ok) {
    return {
      ok: false,
      reason: response.status === 429 ? 'quota' : 'http',
      status: response.status,
      message: describeGeminiError(response.status, body),
      raw: body,
    };
  }

  const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || '').join('').trim();
  const data = parseJsonLoose(text);
  if (!data) return { ok: false, reason: 'parse', status: response.status, message: 'Gemini 응답을 해석하지 못했어요. 내장 엔진으로 계속합니다.' };
  const reply = normalizeReply(data);
  if (!reply.english) return { ok: false, reason: 'empty', status: response.status, message: 'Gemini가 빈 답을 보냈어요. 내장 엔진으로 계속합니다.' };

  return { ok: true, model, latency_ms: Date.now() - startedAt, usage: body?.usageMetadata || null, ...reply };
}

/** 키 저장 전 연결 테스트 — 실제로 한 번 호출해 본다. */
export async function testGeminiKey(apiKey, model = GEMINI_MODEL) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, message: '키를 먼저 입력해 주세요.' };
  const startedAt = Date.now();
  try {
    const res = await fetch(GEMINI_ENDPOINT(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Answer with exactly: YOUNGGO OK' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 20 },
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, message: describeGeminiError(res.status, body) };
    const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || '').join(' ').trim();
    return { ok: true, status: res.status, model: body?.modelVersion || model, latency_ms: Date.now() - startedAt, sample: text };
  } catch (e) {
    return { ok: false, status: 0, message: describeGeminiError(0, null) };
  }
}
