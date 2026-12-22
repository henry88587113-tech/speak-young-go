/**
 * 부팅 멈춤 안전장치 정적 검사 — node --test tests/boot-recovery.test.mjs
 *
 * 2026-12-22 성헌님 제보: 영고 스플래시 "불러오는 중… / Loading…" 에서 멈춤.
 *  · index.html: 6초 타임아웃 → 큰 [🔄 캐시 지우고 다시 열기] 버튼 · 청크 실패 자동 복구(1회)
 *  · sw.js v40: JS/CSS 실패 시 index.html 을 돌려주지 않는다(모듈 자리에 HTML 금지)
 *  · main.jsx: 5초 하드 데드라인 · installChunkLoadRecovery · __ygBoot.done
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('index.html: 6초 타임아웃 안전장치 + 큰 복구 버튼 + 1회 자동 복구 스크립트', () => {
  const html = read('index.html');
  assert.match(html, /BOOT_TIMEOUT_MS\s*=\s*6000/);
  assert.match(html, /data-testid="boot-recovery-btn"/);
  assert.match(html, /id="boot-recovery"/);
  assert.match(html, /캐시 지우고 다시 열기/);
  assert.match(html, /id="boot-spinner"/);
  assert.match(html, /window\.__ygBoot\s*=/);
  assert.match(html, /sessionStorage\.getItem\(RECOVER_KEY\)/);
  assert.match(html, /caches\.delete/);
  assert.match(html, /unregister\(\)/);
  // 6초 전에 스피너는 그대로, 6초 뒤에는 스피너를 숨기고 버튼을 보여 준다
  assert.match(html, /boot-spinner['"]?\);\s*if \(spin\) spin\.style\.display = 'none'/);
  assert.match(html, /boot-recovery['"]?\);\s*if \(box\) box\.style\.display = 'flex'/);
});

test('sw.js v40: 자산 요청 실패 시 index.html 폴백 금지 · 해시 자산 캐시 우선 · 화면 이동만 HTML 폴백', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /const CACHE = 'younggo-v40'/);
  // 예전 버그: .js/.css 실패 → caches.match('./index.html') 폴백이 남아 있으면 안 된다
  const nonNav = sw.split("const isScriptOrStyle")[1] || '';
  assert.ok(nonNav.length > 0);
  assert.ok(!/index\.html/.test(nonNav), '스크립트/스타일 경로에 index.html 폴백이 남아 있으면 안 된다');
  // 화면 이동에서만 index.html 폴백
  assert.match(sw, /NAV_TIMEOUT_MS\s*=\s*6000/);
  assert.match(sw, /caches\.match\('\.\/index\.html'\)/);
  // 모듈 자리에 HTML 이 오면 실패 처리
  assert.match(sw, /isHtmlResponse/);
  assert.match(sw, /Response\.error\(\)/);
  // 해시 빌드 자산은 캐시 우선
  assert.match(sw, /\/assets\//);
  assert.match(sw, /k\.indexOf\(CACHE_PREFIX\) === 0/);
});

test('main.jsx: 5초 하드 데드라인 · installChunkLoadRecovery · __ygBoot.done', () => {
  const main = read('src/main.jsx');
  assert.match(main, /setTimeout\(renderApp,\s*5000\)/);
  assert.match(main, /installChunkLoadRecovery\(\)/);
  assert.match(main, /window\.__ygBoot\?\.done\?\.\(\)/);
  assert.match(main, /8000|4000\)/);
});

test('errorReporter.js: 청크 로드 실패 자동 복구(최대 2회 · 60초 간격 · younggo-* 캐시만 삭제)', () => {
  const src = read('src/lib/errorReporter.js');
  assert.match(src, /export function isChunkLoadError/);
  assert.match(src, /export function installChunkLoadRecovery/);
  assert.match(src, /export function reloadOnceForChunkError/);
  assert.match(src, /export function manualFreshReload/);
  assert.match(src, /CHUNK_RELOAD_MAX = 2/);
  assert.match(src, /CHUNK_RELOAD_GAP_MS = 60 \* 1000/);
  assert.match(src, /k\.indexOf\('younggo-'\) === 0/);
  assert.match(src, /vite:preloadError/);
});

test('ErrorBoundary: 청크 오류는 자동 복구 · 새로고침 버튼은 캐시까지 비우는 완전 새로고침', () => {
  const src = read('src/components/ErrorBoundary.jsx');
  assert.match(src, /isChunkLoadError\(error\)/);
  assert.match(src, /reloadOnceForChunkError\(\)/);
  assert.match(src, /manualFreshReload\(\)/);
});

test('문장 만들기 페이지 · 라우트 · 홈/헤더/내 학습 1클릭 진입', () => {
  const app = read('src/App.jsx');
  assert.match(app, /path="\/sentence-guide"/);
  assert.match(app, /ROLE_SELECT_EXEMPT = .*'\/sentence-guide'/);
  const nav = read('src/components/layout/Navbar.jsx');
  assert.match(nav, /path: "\/sentence-guide"/);
  const landing = read('src/pages/Landing.jsx');
  assert.match(landing, /<SentenceGuideBanner \/>/);
  const page = read('src/pages/SentenceGuidePage.jsx');
  for (const id of ['sentence-guide-page', 'sentence-guide-rule', 'sentence-guide-practice', 'sentence-result', 'sentence-listen', 'sentence-listen-slow', 'sentence-guide-tense', 'sentence-guide-world', 'sentence-world-cta-bottom']) {
    assert.ok(page.includes(`data-testid="${id}"`), `data-testid 누락: ${id}`);
  }
  assert.match(page, /apiRate: slow \? "-25%" : "-6%"/);
  assert.match(page, /rate: slow \? 0\.75 : 0\.95/);
  const card = read('src/components/mypage/YoungGoUnifiedStudyCard.jsx');
  for (const id of ['unified-study-card', 'unified-younggo-games', 'unified-world-verbs', 'unified-sentence-guide-link', 'unified-world-verbs-cta', 'unified-coach-banner']) {
    assert.ok(card.includes(`data-testid="${id}"`), `data-testid 누락: ${id}`);
  }
  assert.match(read('src/pages/LearnerDashboard.jsx'), /<YoungGoUnifiedStudyCard/);
  assert.match(read('src/pages/LearnerReport.jsx'), /<YoungGoUnifiedStudyCard/);
});
