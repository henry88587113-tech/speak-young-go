#!/usr/bin/env bash
# 배포: main = 소스, gh-pages = 빌드 결과 (GitHub Pages 가 gh-pages 루트를 바라본다)
#   bash scripts/deploy-gh-pages.sh
#
# 배포 전 자동 차단기(qa-gate/gate.mjs)를 먼저 돌린다 — 실패하면 배포하지 않는다.
# 일부러 건너뛰려면: SKIP_GATE=1 bash scripts/deploy-gh-pages.sh
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_ROOT="$(pwd)"

# ── 배포 전 자동 차단기 (문항·오타·NFC·미로 도달성) ────────────────
if [ "${SKIP_GATE:-0}" != "1" ] && [ -f qa-gate/gate.mjs ]; then
  GATE_NODE="$(command -v node || true)"
  if [ -z "$GATE_NODE" ]; then
    for c in /workspace/tools/node-v22.14.0-linux-x64/bin/node /workspace/.local/node-v22.12.0-linux-x64/bin/node; do
      [ -x "$c" ] && GATE_NODE="$c" && break
    done
  fi
  if [ -z "$GATE_NODE" ]; then
    echo "⚠️  node 를 찾지 못해 배포 전 검사를 건너뜁니다." >&2
  else
    echo "🛡️  배포 전 검사(qa-gate/gate.mjs) 실행…"
    if ! "$GATE_NODE" qa-gate/gate.mjs; then
      echo "❌ 배포 전 검사 실패 — 배포를 중단합니다. (건너뛰려면 SKIP_GATE=1)" >&2
      exit 1
    fi
  fi
fi

NODE_BIN="$(command -v node || true)"
[ -z "$NODE_BIN" ] && NODE_BIN=/workspace/tools/node-v22.14.0-linux-x64/bin/node
export PATH="$(dirname "$NODE_BIN"):$PATH"

echo "🔨 빌드…"
npm run build

TMP="${DEPLOY_TMP:-$(pwd)/../.deploy-syg-tmp}"
REMOTE_URL="$(git remote get-url "${REMOTE:-origin}")"
rm -rf "$TMP"
git clone -q --depth=1 --branch gh-pages "$REMOTE_URL" "$TMP" 2>/dev/null || {
  mkdir -p "$TMP"
  cd "$TMP"
  git init -q -b gh-pages
  git remote add origin "$REMOTE_URL"
  cd - >/dev/null
}
cd "$TMP"
# 이전 배포의 해시 자산은 지우지 않는다(캐시된 HTML 이 사라진 청크를 가리키면 흰 화면이 난다).
cp -r "$REPO_ROOT/dist/." .
touch .nojekyll
git add -A
if git diff --cached --quiet; then
  echo "변경 없음 — gh-pages 최신 상태"
  exit 0
fi
git -c user.name="henry88587113-tech" -c user.email="henry88587113@gmail.com" \
  commit -qm "${DEPLOY_MSG:-deploy: 실시간 오류 수집·버그 신고 버튼} · $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push -q origin HEAD:gh-pages
echo "deployed -> https://henry88587113-tech.github.io/speak-young-go/"
