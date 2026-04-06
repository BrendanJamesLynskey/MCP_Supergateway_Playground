#!/bin/bash
set -e

# ── MCP Supergateway Playground — Start ──────────────────────────────────────
# Installs deps, builds all servers, and starts three supergateway instances
# plus the web client. No Docker required — just Node.js >= 22.
# ─────────────────────────────────────────────────────────────────────────────

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIDS=()

cleanup() {
  echo ""
  echo "Shutting down..."
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null
  done
  wait 2>/dev/null
  echo "Done."
}
trap cleanup EXIT INT TERM

echo "=== MCP Supergateway Playground ==="
echo "Project root: $ROOT"
echo ""

# ── Install supergateway globally if needed ──────────────────────────────────

if ! command -v supergateway &>/dev/null && ! npx supergateway --help &>/dev/null 2>&1; then
  echo "→ Installing supergateway..."
  npm install -g supergateway
fi

# ── Install & Build servers + web client ─────────────────────────────────────

for dir in servers/tools-server servers/resources-server servers/prompts-server web-client; do
  echo "→ Installing & building $dir..."
  (cd "$ROOT/$dir" && npm install && npm run build)
done

echo ""
echo "=== All packages built ==="
echo ""

# ── Start supergateway instances ─────────────────────────────────────────────

echo "→ Starting supergateway for tools-server on port 8811..."
npx supergateway --stdio "node $ROOT/servers/tools-server/dist/index.js" --port 8811 &
PIDS+=($!)

echo "→ Starting supergateway for resources-server on port 8812..."
npx supergateway --stdio "node $ROOT/servers/resources-server/dist/index.js" --port 8812 &
PIDS+=($!)

echo "→ Starting supergateway for prompts-server on port 8813..."
npx supergateway --stdio "node $ROOT/servers/prompts-server/dist/index.js" --port 8813 &
PIDS+=($!)

# Wait for gateways to be ready
echo "→ Waiting for supergateway instances..."
for port in 8811 8812 8813; do
  for i in $(seq 1 30); do
    if curl -sf "http://localhost:$port/sse" -o /dev/null -m 1 2>/dev/null; then
      echo "  Port $port ready."
      break
    fi
    if [ "$i" -eq 30 ]; then
      echo "  WARNING: Port $port did not respond in time (may still start)."
    fi
    sleep 1
  done
done

# ── Start web client ────────────────────────────────────────────────────────

export TOOLS_GATEWAY_URL="http://localhost:8811"
export RESOURCES_GATEWAY_URL="http://localhost:8812"
export PROMPTS_GATEWAY_URL="http://localhost:8813"

echo "→ Starting web client on port 3000..."
(cd "$ROOT/web-client" && node dist/index.js) &
PIDS+=($!)

sleep 2

echo ""
echo "=== Ready ==="
echo "  Web UI:              http://localhost:3000"
echo "  Tools gateway:       http://localhost:8811/sse"
echo "  Resources gateway:   http://localhost:8812/sse"
echo "  Prompts gateway:     http://localhost:8813/sse"
echo ""
echo "Press Ctrl+C to stop all services."
echo ""

# Wait for any process to exit
wait
