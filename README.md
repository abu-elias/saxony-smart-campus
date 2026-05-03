# Saxony Egypt — Smart Campus System

A B2B SaaS Smart Campus platform for Saxony Egypt University. Digitizes the
core academic operations of a university:

- **Smart attendance** — rotating-HMAC QR codes + GPS verification.
- **Schedule generation** — automated weekly schedule with conflict detection.
- **At-Risk early detection** — proactive academic warnings (Bull queue + FCM).
- **Unified notifications** — push (FCM) + WebSocket fan-out.

## Architecture

```
saxony-smart-campus/
├── backend/   NestJS 10 + Prisma + PostgreSQL + Redis + Socket.io + Bull
├── admin/     Next.js 14 (App Router, RSC) + Tailwind + shadcn/ui
├── mobile/    Flutter 3 (Riverpod + GoRouter + Dio + Hive)
└── docker-compose.yml   Postgres 16, Redis 7, MinIO (S3-compatible)
```

Three roles, three platforms:

| Role           | Platform     | Access                                     |
|----------------|--------------|--------------------------------------------|
| Admin          | Web only     | Full system control                        |
| Doctor         | Mobile only  | Live sessions, scan a student, notify      |
| Student        | Mobile only  | Schedule, scan QR, attendance history      |

> **Hard rule:** there is **no** mobile app for the admin role and there is
> **no** web portal for students or doctors.

## Local development

Prereqs: Node 20+ (use `nvm`), pnpm 9, Docker 27+, Flutter 3 (mobile only).

```bash
# 1. Install JS deps
pnpm install

# 2. Bring up Postgres / Redis / MinIO
docker compose up -d

# 3. Generate RS256 keys + populate .env
cp .env.example .env
./scripts/generate-keys.sh   # writes JWT_ACCESS_PRIVATE_KEY / PUBLIC_KEY into backend/.env

# 4. Run database migrations + seed an admin user
pnpm --filter backend prisma migrate dev
pnpm --filter backend run seed

# 5. Start everything in dev mode
pnpm dev
```

This boots:

- Backend on http://localhost:3000  (Swagger at /api/v1/docs)
- Admin on  http://localhost:3001
- Mobile via `cd mobile && flutter run`

## Tests

```bash
pnpm --filter backend test           # Jest
pnpm --filter backend test:cov       # Coverage thresholds enforced
pnpm --filter admin   test           # Vitest + RTL
cd mobile && flutter test            # flutter_test + mocktail
```

CI enforces these coverage minimums (per the spec):

| Module           | Min coverage |
|------------------|--------------|
| auth             | 90%          |
| attendance       | 90%          |
| at-risk          | 85%          |
| schedule         | 80%          |
| everything else  | 70%          |

## Documentation

- [`docs/api.md`](./docs/api.md) — full REST + WebSocket reference.
- [`docs/security.md`](./docs/security.md) — JWT, 2FA, QR HMAC, GPS, rate limits.
- [`docs/architecture.md`](./docs/architecture.md) — module map + data flow.
- [Backend README](./backend/README.md), [Admin README](./admin/README.md),
  [Mobile README](./mobile/README.md).

## Out of scope (v1.0)

Per the product spec we explicitly **do not** ship in v1.0:

- Grades / exams
- Student web portal
- Parent portal
- AI/ML academic prediction
- ERP / LMS integration
- Payments / tuition
- Library
- Doctor evaluation
- Video conferencing
- Mobile app for admin
