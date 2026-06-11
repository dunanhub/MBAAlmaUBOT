# Event Assistant Platform

Unified platform for a 2-day event:

- Telegram Bot for participants.
- Admin Dashboard for organizers.
- NestJS REST API.
- PostgreSQL + Prisma.
- Gemini-only AI analytics.

## Structure

```text
apps/
  api/          NestJS API, Telegram bot module, Prisma schema, Gemini AI module
  dashboard/    Next.js admin dashboard
```

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment files:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/dashboard/.env.example apps/dashboard/.env.local
```

3. Start PostgreSQL:

```bash
docker compose up -d postgres
```

4. Prepare database:

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run seed
```

5. Start services:

```bash
npm run dev:api
npm run dev:dashboard
```

API runs on `http://localhost:3001/api`.
Dashboard runs on `http://localhost:3000`.

## Required Environment

Backend:

- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `TELEGRAM_BOT_TOKEN`

Dashboard:

- `NEXT_PUBLIC_API_URL`

## Core Flows

- Dashboard manages program, speakers, sessions, questions and analytics.
- Telegram Bot shows program and speakers, receives answers, and stores them in PostgreSQL.
- Multi-session questions first ask the participant which parallel session they attended.
- Gemini analytics runs on grouped answers and stores cached reports in `AiReport`.
