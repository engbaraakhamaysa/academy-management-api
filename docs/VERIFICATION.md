# MVP verification and operating notes

Verified on 2026-11-06 with Node.js 24 and PostgreSQL 17. PostgreSQL was provided by the local development container for these checks; native PostgreSQL setup commands are documented in the README, but OS package installation was not performed in this environment. Both reference repositories were inspected and their source files remain unchanged.

## Actual results

- Clean dependency installation with `npm ci`: passed.
- `npm run format:check`: passed (generated migrations and lockfiles excluded).
- `npm run typecheck`: passed.
- `npm test`: **89 of 89 Jasmine/Supertest specs passed** against a separate, newly migrated `academy_mvp_fresh_test` database. The existing compile-then-test workflow and health spec are preserved.
- `git diff --check`: passed.
- All five migrations (`0000` through `0004`) applied successfully to empty PostgreSQL databases. The original migration is unchanged.
- Forward upgrade: applied only the original authentication migration to `academy_mvp_upgrade_test`, inserted a legacy academy, user and manager membership, then applied all MVP migrations. All original records and the membership role survived; the academy received the ILS currency default.
- `npm run db:generate` after all changes: **No schema changes, nothing to migrate**.
- Fixture cleanup after the full suite: zero academies, users, students, receipts, teachers or refunds remained in the fresh test database. Scope-aware teardown also checks that unrelated records survive, and failed fixture setup rolls back transactionally.
- Guarded local demo seed ran twice against `academy_mvp_local`. Both roles logged in and discovered their own academy, with the expected `1000.00` fee / `250.00` applied / `750.00` outstanding. Reports, HTML downloads and cross-academy denial passed.
- The compiled server started with a configured port and returned the expected public `/health` response.
- Manager provisioning succeeded; retrying the same email rolled back the new academy and did not leave partial records.

## Regression coverage

The specs cover successful login for both roles, invalid credentials/input, missing/expired/tampered authentication, manager-only staff actions, role/membership changes and cross-academy reads/writes. Catalog tests exercise both roles, invalid relationships and price/date validation.

Financial tests cover price snapshots, multiple courses, full/partial payments, oldest-first suggestions and adjusted allocation, overpayment rejection, idempotent retries, receipt void audit, transfer history, course-switch rollback, pre-start withdrawal, per-segment half-up rounding and the latest-fee cap. Concurrent requests are tested for final-balance receipt payments, repeated confirmations, credit versus cash-refund double spending, receipt void versus refund, teacher overpayment, repeated teacher-payment retries and daily time limits. Refund and credit dependencies must be settled before receipt voids.

Statement/report tests reconcile internal credit separately from new cash, including a refund recovered in a later month. Documents test authorization, exact amounts, attachment responses, escaped names and retained void audit. CORS tests restrict allowed browser origins and support authenticated preflight.

## Scope and operating limits

The requested MVP features are implemented. Attendance, discounts and scheduled installments remain excluded. HTML documents can be downloaded, printed or saved as PDF through the browser; there is no native server PDF generator. The frontend remains a read-only reference and still needs the integration changes described in [FRONTEND.md](FRONTEND.md).

The currency is fixed to ILS per academy. Withdrawal proration follows the user-confirmed calendar-day rule documented in [API.md](API.md). There are no teacher advances: payments cannot exceed earned outstanding fees. Cohort teacher rates are fixed per assignment. Refund reversal means actual cash has returned to the academy and records that return date. Financial corrections retain audit history; month summaries show current corrected records, not locked accounting periods.

The inherited login limiter uses process-local memory. Configure trusted proxy handling and a shared limiter store before horizontal scaling. Tokens expire after one hour; registration, password reset and refresh/logout token APIs remain outside this feature. Provisioning and seeding are administrative CLI operations. Financial rows have no destructive API deletion; archive catalog records and use audited correction endpoints.
