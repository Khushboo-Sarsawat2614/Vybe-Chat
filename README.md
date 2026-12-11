# VYBE — Your Conversations. Your Mood. Your Universe.

VYBE is a futuristic, mood-reactive real-time social communication platform built with React, TypeScript, Tailwind CSS, Framer Motion, Node.js, Express, Socket.io, PostgreSQL (Prisma), and Redis.

## Architecture Overview

- **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS + Framer Motion + Zustand + TanStack Query. Implements the **Living UI** design engine with 9 dynamic themes, 7 mood atmospheres, custom animated cursor, code-split routes, and automatic silent JWT refresh rotation.
- **Backend (`backend/`)**: Express + TypeScript + Socket.io + Prisma + `ioredis` + `@socket.io/redis-adapter`. Enforces Helmet headers, strict CORS, Zod request validation, bcrypt password hashing, refresh token family reuse detection, per-IP and per-user rate limiting, and authenticated Socket.io connections.
- **Database (`backend/prisma/schema.prisma`)**: Full PostgreSQL schema covering users, profiles, devices, sessions, login attempts, themes, moods, friendships, streaks, conversations, messages, reactions, attachments, read receipts, notifications, stories, polls, achievements, reports, and audit logs.
- **Infrastructure (`docker-compose.yml`, `nginx/nginx.conf`)**: Containerized PostgreSQL 16, Redis 7, backend API/Socket server, frontend static server, and Nginx reverse proxy with WebSocket upgrades.

## Quick Start

1. Copy `.env.example` to `.env` (and `frontend/.env.example` to `frontend/.env` if customizing Vite variables).
2. Start PostgreSQL & Redis (via Docker or local services):
   ```bash
   docker compose up -d postgres redis
   ```
3. Install dependencies and run database setup:
   ```bash
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   ```
4. Start development servers:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/v1`

## Production Deployment (Docker Compose + Nginx)

```bash
cp .env.example .env
# Update JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, COOKIE_SECRET, and DB credentials
docker compose up -d --build
```
