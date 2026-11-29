#!/usr/bin/env bash
# Build WITHOUT API keys and publish dist/ to the gh-pages branch.
# Real keys must never ship in a public bundle: Vite inlines VITE_* values.
set -euo pipefail
cd "$(dirname "$0")/.."
VITE_SARVAM_API_KEY= VITE_LLM_API_KEY= npm run build
if grep -rqE "sk_[a-z0-9]{6,}_|gsk_[A-Za-z0-9]{20,}|xai-[A-Za-z0-9]{10,}|sk-ant-" dist; then
  echo "Refusing to deploy: an API key was found in dist/" >&2
  exit 1
fi
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q && git checkout -q -b gh-pages && git add -A && git commit -qm "Deploy Janam build"
git push -q -f "$(cd .. && git remote get-url origin)" gh-pages
rm -rf .git
echo "Deployed to gh-pages."
