#!/bin/sh
# One-time setup: node deps. `render` also needs Playwright and its Chromium (`npm ci && npx playwright install
# chromium` at the repository root); `refs` and `compare` need Pillow.
cd "$(dirname "$0")" && npm ci --no-audit --no-fund
python3 -c "import PIL" || echo "missing Python dependency: python3 -m pip install --user pillow"
