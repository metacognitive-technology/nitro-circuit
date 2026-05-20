#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  TURBO RACE — VPS build script
#  Produces a self-contained deploy/dist/ folder ready to copy to any VPS.
#  Usage: bash deploy/build.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR/.."
DIST="$SCRIPT_DIR/dist"

echo ""
echo "╔══════════════════════════════════════╗"
echo "║   TURBO RACE — VPS Build (port 3004) ║"
echo "╚══════════════════════════════════════╝"
echo ""

# ── 1. Install all workspace dependencies ──────────────────────────────────
echo "▶  Installing workspace dependencies..."
cd "$ROOT"
pnpm install --frozen-lockfile

# ── 2. Build the Vite frontend ─────────────────────────────────────────────
echo "▶  Building frontend (Vite)..."
cd "$ROOT/artifacts/3d-game"
NODE_ENV=production npx vite build --config vite.config.prod.ts
echo "   Done → artifacts/3d-game/dist/public/"

# ── 3. Bundle the API + WebSocket server (esbuild → single .cjs file) ──────
echo "▶  Bundling server (esbuild)..."
cd "$ROOT/artifacts/api-server"
NODE_ENV=production pnpm run build
echo "   Done → artifacts/api-server/dist/index.cjs"

# ── 4. Assemble the deploy package ─────────────────────────────────────────
echo "▶  Assembling deploy/dist/ ..."
rm -rf "$DIST"
mkdir -p "$DIST/logs"

# Bundled Node.js server
cp "$ROOT/artifacts/api-server/dist/index.cjs" "$DIST/server.cjs"

# Built frontend static files (served by the server at /)
cp -r "$ROOT/artifacts/3d-game/dist/public" "$DIST/public"

# PM2 process config (optional but recommended)
cp "$SCRIPT_DIR/ecosystem.config.cjs" "$DIST/ecosystem.config.cjs"

# Minimal package.json
cat > "$DIST/package.json" <<'JSON'
{
  "name": "turbo-race",
  "version": "1.0.0",
  "description": "TURBO RACE — 3D multiplayer racing game",
  "main": "server.cjs",
  "scripts": {
    "start": "PORT=3004 NODE_ENV=production node server.cjs",
    "pm2": "pm2 start ecosystem.config.cjs"
  }
}
JSON

# ── 5. Summary ──────────────────────────────────────────────────────────────
echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║   Build complete!  →  deploy/dist/                   ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║   server.cjs       bundled Node.js server            ║"
echo "║   public/          built Vite frontend               ║"
echo "║   ecosystem.config.cjs   PM2 config                  ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
echo "Next: copy deploy/dist/ to your VPS and follow README.md"
echo ""
