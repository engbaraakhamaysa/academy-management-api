# Academy management API

Express 5 and TypeScript API using PostgreSQL 17 and Drizzle. Node.js 22+ and npm are required; Docker Compose supplies local PostgreSQL.

## Local setup

```sh
npm ci
cp .env.example .env
# Generate AUTH_SECRET, then put the generated value in the ignored .env file:
openssl rand -hex 32
docker compose up -d --wait
docker compose exec postgres createdb -U postgres academy_test
npm run db:migrate
NODE_ENV=test npm run db:migrate
npm run typecheck
npm test
```

`DATABASE_URL` selects the application database. Tests require `TEST_DATABASE_URL`, whose database name must end in `_test` and differ from the application database. Tests never fall back to `DATABASE_URL`. Apply migrations to both databases before testing. Jasmine compiles TypeScript before discovering specs under `dist/spec/` and `dist/src/modules/`. `GET /health` remains public. Use `npm run db:generate` after changing the schema, review the generated SQL, then run `npm run db:migrate`.

The Compose database uses passwordless trust authentication bound to loopback for local development only. Use authenticated database access and TLS for deployment. Keep `.env`, database passwords, seed passwords and signing keys out of source control. `AUTH_SECRET` must contain at least 32 bytes; the server validates it on startup. Serve the API over HTTPS when deployed.

## Local accounts

Choose a local password without saving it in source or shell history:

```sh
read -r -s -p 'Local seed password (12+ characters): ' LOCAL_SEED_PASSWORD
export LOCAL_SEED_PASSWORD
NODE_ENV=development npm run db:seed
unset LOCAL_SEED_PASSWORD
npm run dev
```

Seeding is transactional and repeatable; rerunning it resets these local accounts' password to the supplied value. It requires `NODE_ENV=development`, a loopback `DATABASE_URL` without query parameters, a database name ending in `_local`, and `LOCAL_SEED_DATABASE` equal to that name. Production, test, remote and undesignated targets are rejected before database access. The default local database is `academy_local`; existing installations should create it or explicitly designate another disposable database ending in `_local`.

| Academy | ID                                     | Manager email              | Accountant email              |
| ------- | -------------------------------------- | -------------------------- | ----------------------------- |
| One     | `10000000-0000-4000-8000-000000000001` | `manager.one@example.test` | `accountant.one@example.test` |
| Two     | `10000000-0000-4000-8000-000000000002` | `manager.two@example.test` | `accountant.two@example.test` |

Each account belongs only to its corresponding academy. Roles are per membership, so one user can have different roles in different academies. The database enforces a unique user/academy pair and the two allowed roles.

## API examples

These examples use Bash, curl and jq. Enter the chosen seed password; keep the returned token private.

```sh
read -r -s -p 'Password: ' LOGIN_PASSWORD
export LOGIN_PASSWORD
TOKEN=$(node --input-type=module -e 'console.log(JSON.stringify({email:"manager.one@example.test",password:process.env.LOGIN_PASSWORD}))' |
  curl --silent --fail http://localhost:3000/auth/login \
    -H 'Content-Type: application/json' --data-binary @- | jq -r '.accessToken')
unset LOGIN_PASSWORD
ACADEMY=10000000-0000-4000-8000-000000000001
curl http://localhost:3000/health
curl -H "Authorization: Bearer $TOKEN" "http://localhost:3000/academies/$ACADEMY"
curl -H "Authorization: Bearer $TOKEN" "http://localhost:3000/academies/$ACADEMY/memberships"
# 403: the same manager has no membership in academy Two
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/academies/10000000-0000-4000-8000-000000000002
unset TOKEN
```

`POST /auth/login` accepts only `email` and `password`. Email is case insensitive; passwords are verified with salted scrypt hashes. Successful responses contain `accessToken`, `tokenType: "Bearer"`, and `expiresIn: 3600`, with `Cache-Control: no-store`. Unknown emails and wrong passwords receive the same generic `401`. Invalid login input receives `400`.

`GET /academies/:academyId` returns `{ "academy": { "id": "…", "name": "…" }, "role": "manager" }` (or `accountant`). `GET /academies/:academyId/memberships` returns `{ "memberships": [{ "userId": "…", "email": "…", "role": "manager" }] }` and requires manager access. Repeat login with `accountant.one@example.test`: academy One returns `200`, its memberships endpoint returns `403`, and academy Two returns `403`.

Both protected endpoints return `401` for absent, invalid, tampered or expired credentials, and `403` for missing membership. Insufficient role also returns `403`. Malformed academy UUIDs return `400` after authentication. The signed credential carries identity only; membership and role are loaded from PostgreSQL on every request, so membership removal and role changes apply immediately. All membership queries constrain the selected academy. Responses never include password hashes, passwords or signing secrets. Unexpected errors return a generic `500`. Shared error middleware logs a generated request ID, HTTP method, route template, error category, allowlisted operational error code and source locations. The same request ID is returned in `X-Request-Id`. Error messages, raw stacks, SQL, request bodies, headers, parameter values, URLs and connection strings are excluded.

Tests cover both role logins, invalid input and credentials, authentication failures, same-academy access, cross-academy denial, manager listing, accountant denial, and database role/membership changes. Fixtures use random identities in the separate test database. Each spec creates its own fixtures; shared teardown deletes only those owned IDs after every test. Fixture setup is transactional so partial failures roll back without leaving records behind. This feature does not provide registration, password reset, refresh tokens or logout/revocation; credentials expire after one hour. Rotate the signing secret to invalidate all credentials.

Login attempts are limited to 30 per client IP per 15 minutes, including successful and invalid-input attempts. Excess attempts receive `429` with `{ "error": "Too many login attempts" }` and a `Retry-After` header. The in-memory limiter is per process and resets on restart. Express does not trust forwarded IP headers; configure a trusted proxy and a shared limiter store before running multiple instances behind a proxy.
