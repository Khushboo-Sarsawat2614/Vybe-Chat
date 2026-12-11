# VYBE Production Deployment Guide

## 1. Prerequisites
- Docker & Docker Compose v2+ (or managed PostgreSQL 16 + Redis 7 + Node.js 22+)
- Domain with TLS certificate (managed by cloud load balancer, Cloudflare, or Certbot + Nginx)

## 2. Environment Secrets
Copy `.env.example` to `.env` and generate cryptographically random secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Required production settings:
- `NODE_ENV=production`
- `DATABASE_URL=postgresql://...`
- `REDIS_URL=redis://...` (`REDIS_OPTIONAL=false`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (64+ hex chars each, distinct)
- `COOKIE_SECRET` (32+ chars)
- `COOKIE_SECURE=true` (when served over HTTPS)
- `CORS_ORIGINS=https://your-vybe-domain.com`
- `FRONTEND_URL=https://your-vybe-domain.com`

## 3. Docker Compose Deployment (Single VM / VPS)
```bash
docker compose up -d --build
```
Services started:
- `postgres` (PostgreSQL 16 with persistent volume & healthcheck)
- `redis` (Redis 7 with AOF persistence & healthcheck)
- `backend` (Runs `npx prisma migrate deploy && node dist/server.js`, exposes `/api/v1/health`)
- `frontend` (Static Vite production bundle served by Nginx)
- `nginx` (Reverse proxy routing `/api/` and WebSocket `/socket.io/` to `backend:4000`, SPA `/` to `frontend:80`)

## 4. Cloud Platform Deployment (Railway / Render / Fly.io / AWS ECS)
1. Provision managed **PostgreSQL** and **Redis** instances.
2. Deploy `backend/Dockerfile` as the API/WebSocket service with sticky sessions or Redis adapter (`@socket.io/redis-adapter` is built-in for multi-instance horizontal scaling).
3. Run migrations on release: `npm run prisma:deploy --workspace=backend`.
4. Deploy `frontend/Dockerfile` (or static `frontend/dist` to Cloudflare Pages / Vercel / CloudFront CDN) with `VITE_API_URL` and `VITE_SOCKET_URL` pointing to your API origin.
5. Monitor `/api/v1/health` and `/admin` (`ADMIN` role required) for PostgreSQL, Redis, memory, and rate-limit telemetry.
