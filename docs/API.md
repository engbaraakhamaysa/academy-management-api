# Academy MVP API

All feature endpoints are under `/academies/:academyId`, require a verified Bearer token and a membership loaded from the database. Both roles can operate the academy except staff management, which requires a manager. Unknown records in an authorized academy return 404; unauthorized academy access returns 403. JSON validation rejects unknown fields. Amounts are ILS decimal strings with two fractional digits. Independently operated branches must be provisioned as separate academies.

## Identity

`POST /auth/login` is unchanged. `GET /auth/me` requires a verified credential and returns `{user:{id,email},memberships:[{academy:{id,name,currency},role}]}`. Use it for academy selection; users never receive other users' credentials or a global academy list.

## Staff and first manager

Provision each new academy and its first manager with `npm run db:provision-manager`. Set `ACADEMY_NAME`, `MANAGER_EMAIL`, and `MANAGER_PASSWORD` through the environment (read the password with `read -s`, never commit it). This transaction creates a new academy and a new user; existing emails are refused without changing their password. The command prints only the academy ID. Provisioning uses `DATABASE_URL`, so select the intended database deliberately.

Managers use `POST /accountants` with `{ "email": "...", "password": "12+ characters" }` to create a new account and membership, `POST /accountant-memberships` with `{ "email": "existing@example.test" }` to add an existing account, and `DELETE /accountants/:userId` to remove an accountant membership. Global user accounts/passwords and manager memberships cannot be changed through these endpoints. Removal takes effect immediately and does not affect memberships in other academies. `GET /memberships` lists academy staff.

## Students, specialties, courses and cohorts

Each supports `GET /resource?limit=100&offset=0`, `GET /resource/:id`, `POST /resource` and `PATCH /resource/:id`. Lists return `{ "items": [...] }`. UUIDs, creation timestamps, `active`, and academy ownership are server assigned. Archive a record with `active:false` rather than deleting history.

- `/students`: create `{name,phone}`; update either field or `active`.
- `/specialties`: create `{name}`; update `name` or `active`.
- `/courses`: create `{name,specialtyId}`; update either field or `active`.
- `/cohorts`: create `{name,courseId,price,startsOn,endsOn,trainingType}`. Price is a positive decimal string such as `"1250.00"`; dates are ISO calendar dates and `endsOn` is exclusive and later than `startsOn`. Type is `regular` or `intensive`. Updating requires all mutable fields (`name,price,startsOn,endsOn,trainingType`), optionally `active`; the course cannot be changed. Enrollment history will snapshot the terms rather than follow later cohort edits.

## Enrollments and receipts

`POST /enrollments` takes `{studentId,cohortId}`. It snapshots the cohort price, dates and training history. A student can have several courses but only one active enrollment per course. `GET /enrollments?studentId=...` returns items with `fee`, `applied`, `outstanding` and `credit` decimal strings. `GET /enrollments/:id` returns the enrollment.

`GET /receipts/suggestion?studentId=...&amount=1100.00` suggests allocations to the oldest outstanding enrollments (creation order, UUID tie-break). Staff can adjust these before confirmation. `POST /receipts` takes `{requestId,studentId,amount,method,paidOn,allocations?}`. `requestId` is a client-generated UUID idempotency key; reuse the exact payload on retries. `method` is `cash`, `bank` or `card`; `paidOn` is an explicit ISO business date. Optional allocations are `[{enrollmentId,amount}]`, must sum to the payment, belong to that student and academy, and cannot exceed any enrollment balance. Omitting them accepts the current oldest-first suggestion atomically. Balances are rechecked during confirmation, so a stale suggestion can receive 409.

`GET /receipts` supports pagination and optional `studentId`. `GET /receipts/:id` includes allocation details and the immutable UUID-based `receiptNo`. `POST /receipts/:id/void` takes `{reason}`. Both roles may void; reason, actor and timestamp are preserved, allocation history remains, and financial effects are reversed. Already-void receipts return 409. Student row locks serialize confirmations, changes and voids. Reusing an idempotency key with a different payload returns 409; retrying the original returns the same document, even if later voided. Receipts cannot be edited or deleted.

## Transfers, withdrawals and surplus

`POST /enrollments/:id/transfer` and `/switch` take `{requestId,cohortId,effectiveOn,reason}`. A transfer requires a different cohort in the same course, preserves enrollment identity and records old/new cohort snapshots; the fee changes by the new cohort price minus the previous snapshot price. A switch requires a different course, settles the original enrollment using the withdrawal calculation, then creates a new enrollment at the new cohort price, all atomically. Credit remains on the original enrollment until explicitly applied or refunded. `POST /enrollments/:id/withdraw` takes `{requestId,effectiveOn,reason}`. `GET /enrollments/:id/history` exposes snapshots and immutable audited events. Dates cannot precede the latest transfer. Repeated event requests use the same idempotency key and payload.

The confirmed withdrawal rule uses calendar days, includes each segment's start and excludes exit. The first segment accrues from the original cohort start (even for late enrollment); later segments accrue from the transfer date, through the earlier of exit or the cohort's recorded exclusive end. Each segment uses its recorded price divided by its recorded calendar-day duration, rounds half up to cents, and contributes zero for nonpositive elapsed time. The sum is capped at the fee after the latest transfer. Withdrawal before the original start with no transfers costs zero. Cohort edits do not alter these snapshots. No discounts or scheduled installments are applied.

`POST /credit-transfers` takes `{requestId,studentId,fromEnrollmentId,toEnrollmentId,amount}`. The source must have surplus and the target must have outstanding balance for the same student and academy. This is an internal ledger movement, never a cash receipt. `POST /credit-transfers/:id/reverse` takes `{reason}`; spent credit on the target must be recovered first. `GET /credit-transfers/:id` reads the audited movement.

`POST /refunds` takes `{requestId,studentId,enrollmentId,amount,paidOn,reason}` and records an **actual cash refund**, with its voucher ID. It consumes only available surplus. `GET /refunds/:id` reads it. `POST /refunds/:id/reverse` takes `{reason,returnedOn}` and must only be used when the cash has actually been returned to the academy. This preserves the original refund and records the recovery separately for reporting. Reversals cannot precede the refund date. Receipt voiding conservatively requires all active outgoing credits and all paid refunds on its allocated enrollments to be reversed first. Both roles can perform these workflows, with actor and timestamps retained.

## Teachers and expenses

`/teachers` supports the same create/list/read/patch conventions as students (`{name,phone}`), including archival. Cohorts may have no teachers or several. `POST /cohort-teachers` takes `{teacherId,cohortId,hourlyRate}`; the agreed rate is fixed per assignment. `GET /cohort-teachers` supports `cohortId` and `teacherId` filters plus pagination.

`POST /teaching-time` takes `{requestId,teacherId,assignmentId,taughtOn,minutes}`. Integer minutes must be 1–1440, within cohort dates, with at most 1440 posted minutes per teacher per day across assignments. Earned pay snapshots the rate and rounds each time entry half up to cents. `POST /teacher-payments` takes `{requestId,teacherId,amount,paidOn,method}` and records actual payment of earned fees; advances beyond outstanding earnings are refused. `GET /teacher-payments/:id` reads the voucher. `GET /teachers/:id/statement` returns `teacher`, `currency`, time and payment history, and `earned`, `paid`, `outstanding` totals. Teacher locks serialize earnings, payments and corrections.

`POST /teaching-time/:id/void` and `/teacher-payments/:id/void` take `{reason}`. Time already covered by payments cannot be voided until the dependent payments are corrected. Void a payment only for a genuine entry correction/cancelled payment; it restores the outstanding amount and retains the original audit record.

`POST /expenses` takes `{requestId,amount,paidOn,method,category,description}`. `GET /expenses` is paginated; `GET /expenses/:id` reads a record. `POST /expenses/:id/void` takes `{reason}` for an entry correction. Expenses and teacher payments have separate records and cannot be mistaken for student receipts or internal credit movements. Creation writes for receipts, credits, refunds, time, teacher payments and expenses use request UUIDs for retry safety; void/reversal endpoints reject a second completed action with 409. Academies have an immutable ILS currency enforced by the schema in this MVP.

## Statements, reports and documents

`GET /students/:id/statement` returns the student, enrollment balances, receipt allocations, credit and refund history, cohort snapshots and settlement events. `totals` contains `fee`, `applied`, `outstanding`, and `credit`. Credit and outstanding are shown separately until explicitly allocated. `GET /reports/outstanding?limit=100&offset=0` lists students with positive outstanding balances, including any separate credit they hold. `GET /teachers/:id/statement` is described above. Statements use a consistent database snapshot.

`GET /reports/monthly?month=2026-01` returns `receipts`, `receiptsByMethod`, `refunds`, `refundReturns`, `teacherPayments`, `expenses`, and `netCashMovement`, all decimal strings. It reports all payment methods, not only physical cash. Dates use the supplied ISO business dates. Net movement equals receipts plus refund returns minus refunds, teacher payments and expenses. Internal credit and fee adjustments never count as new cash. Original cash refunds are counted in their original month, even if recovered in a later month; `refundReturns` counts recoveries in the return month. Voided corrections are excluded; historical summaries reflect current corrected records rather than locked accounting periods.

The following return printable HTML with A4 print styles, escaped text and no scripts:

- `GET /receipts/:id/document` — student receipt, with allocation details and void audit when applicable.
- `GET /refunds/:id/document` — refund voucher, including any later recovery.
- `GET /teacher-payments/:id/document` — teacher payment voucher.

Add `?download=true` for an HTML attachment. Open a downloaded document and use the browser's print dialog to print or save as PDF. Native server-generated PDFs are not required to print these documents. Fetch with authorization before opening the resulting Blob URL; never put the Bearer token in a URL. Documents require the same academy membership as JSON endpoints and have `Cache-Control: no-store`.
