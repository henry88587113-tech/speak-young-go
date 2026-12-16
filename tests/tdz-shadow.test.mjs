/**
 * i18n `t` 가림(TDZ) 정적 검사 — node --test tests/tdz-shadow.test.mjs
 *
 * 배경: 게임 타이머를 `const t = setTimeout(...)` 로 선언하면 같은 함수 안의
 *       `t("gc2.timeout")` 번역 호출이 바깥 `useI18n().t` 대신 이 지역 변수를 가리켜
 *       "Cannot access 't' before initialization" 으로 화면이 죽는다(2026-12-16 라이브 3건).
 * 검사: `const/let t = <함수 아님>` 인 지역 변수를 호출(`t(...)`)하는 곳이 있으면 실패.
 *       (i18n 번역 함수 `const { t } = useI18n()` 는 구조분해라 통과)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(js|jsx|mjs)$/.test(ent.name)) out.push(p);
  }
  return out;
}

test('번역 t 를 가리는 지역 변수(t = setTimeout 등)를 호출하는 코드가 없다', () => {
  const hits = [];
  for (const file of walk(ROOT)) {
    const code = fs.readFileSync(file, 'utf8');
    let ast;
    try {
      ast = parse(code, { sourceType: 'module', plugins: ['jsx'] });
    } catch {
      continue;
    }
    traverse(ast, {
      CallExpression(p) {
        if (p.node.callee.type !== 'Identifier' || p.node.callee.name !== 't') return;
        const binding = p.scope.getBinding('t');
        if (!binding) return;
        const declPath = binding.path;
        if (!declPath.isVariableDeclarator()) return;
        if (declPath.get('id').type !== 'Identifier') return; // const { t } = useI18n() 는 제외
        const initType = declPath.get('init').type;
        if (initType === 'ArrowFunctionExpression' || initType === 'FunctionExpression') return;
        const loc = p.node.loc?.start;
        hits.push(`${path.relative(ROOT, file)}:${loc?.line}:${loc?.column}`);
      },
    });
  }
  assert.deepEqual(hits, [], `TDZ 위험(지역 t 호출): ${hits.join(', ')}`);
});
