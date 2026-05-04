---
name: admin-runtime-testing
description: Gotchas and recovery steps when running or runtime-testing the Saxony Smart Campus admin (Next.js 14) and backend (NestJS). Covers app-router directory shadowing and the response-envelope contract between backend pagination and frontend unwrappers.
---

# Admin runtime testing — gotchas

When the admin Next.js app appears broken (404 on every route, list pages crash with `Cannot read properties of undefined (reading 'map'/'length')`), check these two things first before deeper debugging.

## 1. Stray `admin/app/` directory shadows `admin/src/app/`

**Symptom**: Every route returns 404 even though `admin/src/app/<route>/page.tsx` clearly exists.

**Root cause**: Next.js 14 App Router resolves routes from `<root>/app` *or* `<root>/src/app`, and **prefers the root `app/`** even if it's empty. A stray empty `admin/app` directory (often left over from `npx create-next-app` scaffolding before the source moved into `src/`) silently shadows the real source.

**Detection**:

```bash
find admin -maxdepth 2 -name app -type d
# If you see BOTH admin/app and admin/src/app, you have the bug.
```

**Fix**:

```bash
rmdir admin/app                 # only removes if empty — safer than rm -rf
rm -rf admin/.next              # nuke the dev cache or stale routes will linger
pnpm --filter admin dev         # restart dev server
```

**Don't** do `rm -rf admin/app` blindly — if you ever intentionally move source into a root `app/`, you'd lose work. The empty `rmdir` is intentional.

## 2. Pagination response envelope mismatch

**Symptom**: Any list page (`/students`, `/doctors`, `/rooms`, `/subjects`, `/sections`, `/at-risk`) crashes at render with `Cannot read properties of undefined (reading 'map')` or `Cannot read properties of undefined (reading 'length')`.

**Root cause**: The NestJS backend's `TransformInterceptor` + `paginate()` helper returns:

```json
{
  "success": true,
  "data": [/* items array */],
  "meta": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }
}
```

The legacy `unwrap<Paginated<T>>(api.get(...))` helper extracts `r.data.data` (the items array) but pages then access `.items`/`.total` on it, which is undefined.

**Fix**: Use `unwrapPaginated<T>()` from `admin/src/lib/api.ts`, which reshapes into `{ items, total, page, pageSize, totalPages }`:

```ts
import { api, unwrapPaginated } from '@/lib/api';

const q = useQuery({
  queryKey: ['students'],
  queryFn: () => unwrapPaginated<Student>(api.get('/students')),
});
q.data?.items.map(...);   // correct
q.data?.total;            // correct
```

**Endpoints that return bare arrays** (`/schedule`, `/schedule/conflicts`) should NOT use `unwrapPaginated`. They use `unwrap<T[]>` directly:

```ts
const slotsQ = useQuery({
  queryKey: ['schedule'],
  queryFn: () => unwrap<Slot[]>(api.get('/schedule')),
});
slotsQ.data?.length;      // correct (it IS the array)
```

## 3. Quick local-stack health check

Before concluding the app is broken, verify the stack:

```bash
# Docker
docker ps --format '{{.Names}}\t{{.Status}}'
# expect: smart-campus-postgres, smart-campus-redis, smart-campus-minio all healthy

# Backend health
curl -s http://localhost:3000/api/v1/health
# expect: {"success":true,"data":{"status":"ok"}}

# Login (returns RS256 JWTs)
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@saxony-egypt.edu","password":"ChangeMe!2025"}'
```

## 4. Local validation gates before pushing

The CI on this repo has been intermittently blocked by the GitHub billing lock (`BlobNotFound` on logs = runner never started). When CI is environmentally blocked, gate pushing on these locally:

```bash
# Backend
pnpm --filter backend test       # 50 tests must pass
pnpm --filter backend exec tsc --noEmit
pnpm --filter backend build

# Admin
pnpm --filter admin exec tsc --noEmit
pnpm --filter admin build        # next build must succeed
```

All four green = safe to push and proceed with runtime testing under the test-planning rules' infra-failure exception.

## 5. Default seeded values (development)

- University tenant: Saxony Egypt University (slug `saxony-egypt`)
- Admin login: `admin@saxony-egypt.edu` / `ChangeMe!2025`
- Demo room: Lecture Hall A (with GPS coordinates and 50m radius)
- Demo subject: present
- Backend port: `3000`
- Admin port: `3001`
- Postgres: `localhost:5432` db `smart_campus` user `campus` pw `campus`
- Redis: `localhost:6379`
- MinIO: `localhost:9000` (console `9001`) keys `campusminio` / `campusminio`
