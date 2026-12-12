#!/usr/bin/env bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "[1/3] Building frontend..."
cd "$ROOT_DIR/frontend"
npm install
npm run build

echo "[2/3] Building backend..."
cd "$ROOT_DIR/backend"
npm install
npm run build

echo "[3/3] Starting unified server on port ${PORT:-9019}..."
node dist/index.js
