/**
 * tutorUtterance 수집기 단위 검사 — '말 중간 끊김'이 실제로 막히는지 확인한다.
 * 실행: node qa-gate/utterance.test.mjs
 *
 * 가짜 SpeechRecognition 으로 안드로이드 크롬의 실제 동작을 흉내 낸다.
 *  · 0.6초 숨 고르기 → 브라우저가 세션을 스스로 끝내고 그때까지 들린 조각을 '최종 결과'로 준다
 *  · 문장을 이어 말하면 새 세션이 열린다
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const bundlePath = join(tmpdir(), 'tutorUtterance.bundle.mjs');
execFileSync(`${root}node_modules/.bin/esbuild`, [
  `${root}src/lib/tutorUtterance.js`,
  '--bundle', '--format=esm', '--platform=neutral', `--outfile=${bundlePath}`,
], { stdio: 'pipe' });

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/* ── 가짜 브라우저 ── */
const sessions = [];
class FakeRecognition {
  constructor() {
    this.aborted = false;
    this.lang = '';
    this.continuous = false;
    this.interimResults = false;
    sessions.push(this);
  }
  start() { this.started = true; }
  abort() { this.aborted = true; }
  /** 브라우저가 결과를 주는 순간 */
  emit(results, resultIndex = 0) {
    this.onresult?.({
      resultIndex,
      results: results.map((t, i) => Object.assign([{ transcript: t }], { isFinal: i === results.length - 1 })),
    });
  }
  end() { this.onend?.({}); }
}
globalThis.window = { SpeechRecognition: FakeRecognition };

const { createUtteranceCollector } = await import(`file://${bundlePath}`);

function makeListener(extra = {}) {
  const heard = [];
  const finals = [];
  const errors = [];
  const listener = createUtteranceCollector({
    onHeard: (t) => heard.push(t),
    onUtterance: (t, why) => finals.push({ t, why }),
    onError: (m, c) => errors.push(c),
    ...extra,
  });
  return { listener, heard, finals, errors };
}

/* ── 1) 0.6초 숨 고르기로 문장이 끊기지 않는다 ── */
{
  const { listener, heard, finals } = makeListener();
  listener.start();
  const s1 = sessions.at(-1);
  s1.emit(['I went to the beach with']);
  await sleep(600);                 // ← 숨 고르기(예전에는 여기서 전송됐다)
  assert.equal(finals.length, 0, '숨 고르기에 벌써 보내면 안 된다');
  s1.end();                         // 브라우저가 세션을 끝냈다
  await sleep(300);                 // 수집기가 조용히 다시 켠다
  const s2 = sessions.at(-1);
  assert.notEqual(s2, s1, '세션이 끊기면 다시 켜야 한다');
  s2.emit(['my family on Sunday']);
  await sleep(1000);
  assert.equal(finals.length, 0, '이어 말하는 중에는 아직 보내지 않는다');
  assert.equal(heard.at(-1), 'I went to the beach with my family on Sunday', '들린 말이 한 문장으로 이어져야 한다');
  await sleep(900);                 // 침묵 1.6초 경과
  assert.equal(finals.length, 1, '말이 끝나면 한 번만 보낸다');
  assert.equal(finals[0].t, 'I went to the beach with my family on Sunday');
  assert.equal(finals[0].why, 'silence');
  listener.stop();
}

/* ── 2) 마지막 결과를 반복해서 받아도 문장이 두 번 들어가지 않는다 ── */
{
  const { listener, heard } = makeListener();
  listener.start();
  const s = sessions.at(-1);
  s.emit(['Hello']);                       // 중간 결과
  s.emit(['Hello']);                       // 같은 말이 최종 결과로 다시 온다
  await sleep(50);
  assert.equal(heard.at(-1), 'Hello');
  listener.stop();
}

/* ── 3) [말 끝 · 보내기] 는 침묵을 기다리지 않는다 ── */
{
  const { listener, finals } = makeListener();
  listener.start();
  sessions.at(-1).emit(['Can we talk about food']);
  await sleep(200);
  assert.equal(listener.flush(), true);
  assert.equal(finals.length, 1);
  assert.equal(finals[0].why, 'manual');
  assert.equal(finals[0].t, 'Can we talk about food');
  listener.stop();
}

/* ── 4) 아무 말도 없는데 [말 끝] 을 누르면 계속 듣는다 ── */
{
  const { listener, finals } = makeListener();
  listener.start();
  assert.equal(listener.flush(), false);
  assert.equal(finals.length, 0);
  assert.equal(listener.active, true);
  listener.stop();
}

/* ── 5) 스피커 잔향은 문장에 들어가지 않는다 ── */
{
  const { listener, heard, finals } = makeListener({ isEcho: (t) => /sounds great/i.test(t) });
  listener.start();
  const s = sessions.at(-1);
  s.emit(['That sounds great, what about you']);
  await sleep(100);
  assert.equal(heard.length, 0, '잔향은 화면에도 문장에도 남지 않는다');
  s.emit(['I like pizza']);
  await sleep(100);
  assert.equal(heard.at(-1), 'I like pizza');
  listener.stop();
}

/* ── 6) AI 가 말하는 중(isBlocked)에는 인식기를 열지 않는다 ── */
{
  let blocked = true;
  const before = sessions.length;
  const { listener } = makeListener({ isBlocked: () => blocked });
  listener.start();
  assert.equal(sessions.length, before, '막혀 있으면 세션을 열지 않는다');
  blocked = false;
  await sleep(400);
  assert.equal(sessions.length, before + 1, '막힘이 풀리면 다시 듣는다');
  assert.equal(sessions.at(-1)?.started, true);
  listener.stop();
}

/* ── 7) 마이크 권한 거부는 즉시 멈추고 알린다 ── */
{
  const { listener, errors } = makeListener();
  listener.start();
  sessions.at(-1).onerror?.({ error: 'not-allowed' });
  assert.equal(listener.active, false);
  assert.equal(errors[0], 'not-allowed');
}

console.log('✅ tutorUtterance 수집기 검사 7건 통과 — 숨 고르기로 문장이 끊기지 않는다');
