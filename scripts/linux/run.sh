#!/usr/bin/env bash
# Start the Python API and the Node BFF on 127.0.0.1. Ctrl+C stops both.
# Run `make setup build` first.
#
#   API_PORT (8000)  BFF_PORT (8080)  DASHBOARD_UI (chartjs | react)  DB_PATH (./orderbook.db)
set -euo pipefail
cd "$(dirname "$0")/../.."

API_PORT="${API_PORT:-8000}"
export BFF_PORT="${BFF_PORT:-8080}"
export DASHBOARD_UI="${DASHBOARD_UI:-chartjs}"
export DB_PATH="${DB_PATH:-$PWD/orderbook.db}"
export PYTHON_API_URL="http://127.0.0.1:${API_PORT}"

for needed in .venv/bin/uvicorn services/bff/dist/server.js; do
  if [ ! -e "$needed" ]; then
    echo "missing $needed. Run: make setup build" >&2
    exit 1
  fi
done

pids=()
cleanup() {
  trap - EXIT INT TERM
  if [ "${#pids[@]}" -gt 0 ]; then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
}
trap cleanup EXIT
trap 'exit 0' INT TERM

.venv/bin/uvicorn app.api:app --host 127.0.0.1 --port "$API_PORT" &
pids+=("$!")
node services/bff/dist/server.js &
pids+=("$!")

# Stop everything if either process ends (bash 3 on macOS has no `wait -n`).
while kill -0 "${pids[0]}" 2>/dev/null && kill -0 "${pids[1]}" 2>/dev/null; do
  sleep 1
done
echo "a process stopped, shutting down" >&2
exit 1
