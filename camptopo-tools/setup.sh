#!/bin/sh
# One-time setup: node deps + headless Chromium. Python needs: mapbox-vector-tile, Pillow (python3 -m pip install ...)
cd "$(dirname "$0")" && npm install --no-audit --no-fund && npx playwright install chromium-headless-shell
python3 -c "import mapbox_vector_tile, PIL" || echo "missing python deps: python3 -m pip install --user mapbox-vector-tile pillow"
