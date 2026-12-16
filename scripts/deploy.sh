#!/bin/bash
# აწყობს აპს და dist-ს აგზავნის gh-pages ტოტზე (GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE=$(git remote get-url origin)
npm run build
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -qm "Deploy"
git push -f "$REMOTE" gh-pages
rm -rf .git
echo "გამოქვეყნდა."
