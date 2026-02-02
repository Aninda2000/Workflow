#!/usr/bin/env bash
# Deploy to staging: build and run with docker-compose (staging profile)
set -e
cd "$(dirname "$0")/.."
echo "Building backend..."
cd backend && npm run build && cd ..
echo "Starting staging stack..."
docker-compose -f docker-compose.yml --env-file .env.staging up -d --build
echo "Staging deploy triggered. Check: docker-compose ps"
