#!/usr/bin/env bash

set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/react_manga_app"
BACKEND_PYTHON="$BACKEND_DIR/newEnv/Scripts/python.exe"

if [[ ! -x "$BACKEND_PYTHON" ]]; then
  echo "Backend virtual environment not found at: $BACKEND_PYTHON" >&2
  echo "Create backend/newEnv and install backend/requirements.txt first." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm was not found. Install Node.js and reopen Git Bash." >&2
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Frontend dependencies are missing. Run: cd react_manga_app && npm install" >&2
  exit 1
fi

backend_pid=""
frontend_pid=""

cleanup() {
  trap - INT TERM EXIT
  echo
  echo "Stopping Chapterly development servers..."

  if [[ -n "$frontend_pid" ]]; then
    kill "$frontend_pid" 2>/dev/null || true
  fi
  if [[ -n "$backend_pid" ]]; then
    kill "$backend_pid" 2>/dev/null || true
  fi

  wait "$frontend_pid" 2>/dev/null || true
  wait "$backend_pid" 2>/dev/null || true
}

trap cleanup INT TERM EXIT

echo "Starting Chapterly backend at http://127.0.0.1:8000"
(
  cd "$BACKEND_DIR"
  exec "$BACKEND_PYTHON" -m uvicorn main:app \
    --host 127.0.0.1 \
    --port 8000 \
    --reload
) &
backend_pid=$!

echo "Starting Chapterly frontend at http://localhost:5173"
(
  cd "$FRONTEND_DIR"
  exec npm run dev -- --host 127.0.0.1
) &
frontend_pid=$!

echo
echo "Chapterly is running. Press Ctrl+C to stop both servers."
echo

wait -n "$backend_pid" "$frontend_pid"
