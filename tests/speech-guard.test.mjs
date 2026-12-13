/**
 * tutorSpeech '발화 중 인식 차단' 시험 — 인식기(createRecognizer)가
 * AI 가 말하는 동안에는 어떤 onresult 도 넘기지 않는지 확인한다.
 *
 *   node --test tests/speech-guard.test.mjs
 *
 * tutorSpeech.js 는 './voiceTts' 를 확장자 없이 import 하므로 Node 가 바로 읽지 못한다.
 * esbuild 로 번들해서 시험한다(아래 before 훅이 자동으로 만든다).
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '.tmp');
const bundlePath = path.join(outDir, 'tutorSpeech.bundle.mjs');

let speech;

before(async () => {
  mkdirSync(outDir, { recursive: true });
  const esbuild = path.join(here, '..', 'node_modules', '.bin', 'esbuild');
  execFileSync(esbuild, [
    path.join(here, '..', 'src', 'lib', 'tutorSpeech.js'),
    '--bundle', '--format=esm', '--platform=browser', `--outfile=${bundlePath}`,
  ], { stdio: 'pipe' });
  speech = await import(`file://${bundlePath}`);
});

after(() => {
  try { rmSync(outDir, { recursive: true, force: true }); } catch (e) { /* noop */ }
});

/** 최소한의 브라우저 흉내 — speakTutor 가 '말하는 중' 상태로 머무는 데만 필요하다 */
function installBrowserStubs({ fetchNeverResolves = true } = {}) {
  class FakeAudio {
    constructor() { this.listeners = {}; this.currentTime = 0; this.duration = 0; }
    setAttribute() {}
    removeAttribute() {}
    load() {}
    pause() {}
    play() { return Promise.resolve(); }
  }
  globalThis.Audio = FakeAudio;
  globalThis.window = { };
  globalThis.fetch = () => (fetchNeverResolves ? new Promise(() => {}) : Promise.reject(new Error('no net')));
  globalThis.URL.createObjectURL = () => 'blob:fake';
  globalThis.URL.revokeObjectURL = () => {};
}

/** SpeechRecognition 대역 — 시험이 직접 결과를 밀어 넣는다 */
function installFakeRecognition() {
  const instances = [];
  class FakeRecognition {
    constructor() { this.onresult = null; this.onend = null; this.onerror = null; instances.push(this); }
    start() {}
    stop() { this.onend?.(); }
    abort() { this.onend?.(); }
    emit(text, isFinal = true) {
      const result = [{ transcript: text }];
      result.isFinal = isFinal;
      this.onresult?.({ resultIndex: 0, results: [result] });
    }
  }
  window.SpeechRecognition = FakeRecognition;
  return instances;
}

test('AI 발화 중에는 onresult 를 절대 처리하지 않고, 발화가 끝나면 처리한다', async () => {
  installBrowserStubs();
  const instances = installFakeRecognition();
  assert.equal(speech.isSpeechActive(), false);

  const received = [];
  const rec = speech.createRecognizer({
    onResult: (text) => received.push(text),
    onEnd: () => {},
    onError: () => {},
  });
  assert.ok(rec, '인식기가 만들어져야 한다');
  assert.equal(instances.length, 1);

  // AI 가 말을 시작한다 — 성우 음성 요청이 끝나지 않는 상태(= 발화 중)
  const handle = speech.speakTutor({ text: 'Hello! I am Ava. What is your name?', onEnd: () => {} });
  assert.equal(speech.isSpeechActive(), true);

  // 스피커 소리가 그대로 들어온 상황
  rec.emit('hello i am ava what is your name', true);
  rec.emit('what is your name', true);
  assert.deepEqual(received, [], '발화 중 인식 결과는 버려져야 한다');

  // 정상적인 학생 발화도 발화 중에는 처리하지 않는다(겹침 방지)
  rec.emit('my name is seongheon', true);
  assert.deepEqual(received, []);

  // 발화 취소 → 이제부터는 결과를 처리한다
  handle.cancel();
  assert.equal(speech.isSpeechActive(), false);
  rec.emit('my name is seongheon', true);
  assert.deepEqual(received, ['my name is seongheon']);
});

test('isBlocked 콜백이 true 인 동안에도 결과를 버린다(페이지 쪽 2중 차단)', () => {
  installBrowserStubs();
  installFakeRecognition();
  let blocked = true;
  const received = [];
  const rec = speech.createRecognizer({
    isBlocked: () => blocked,
    onResult: (text) => received.push(text),
    onEnd: () => {},
  });
  rec.emit('my name is seongheon', true);
  assert.deepEqual(received, []);
  blocked = false;
  rec.emit('my name is seongheon', true);
  assert.deepEqual(received, ['my name is seongheon']);
});

test('stopTutorSpeech 는 발화 표시를 즉시 내린다', () => {
  installBrowserStubs();
  installFakeRecognition();
  speech.speakTutor({ text: 'Hello there, nice to meet you.', onEnd: () => {} });
  assert.equal(speech.isSpeechActive(), true);
  speech.stopTutorSpeech();
  assert.equal(speech.isSpeechActive(), false);
});
