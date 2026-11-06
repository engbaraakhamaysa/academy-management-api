# Connecting the existing Lovable frontend

The reference frontend is `engbaraakhamaysa/pixel-perfect-mirror-0353`. Its current `src/components/layout/AppState.tsx` keeps students/payments in memory from `src/data/mockData.ts`; most management pages are placeholders. No frontend files were changed by this backend implementation. The backend's feature folders follow patterns from the read-only `usage-metering-service` reference.

## Authentication, origins and academy selection

Configure a frontend API base URL (for example `VITE_API_URL=http://localhost:3000` for browser-only calls). For cross-origin development, set the backend's `FRONTEND_ORIGIN` to the exact frontend origin shown by its dev server, such as `http://localhost:5173`, without a trailing slash. Restart the API after changing it. Only that origin gets CORS headers; authorization is still required. A same-origin reverse proxy is also supported and needs no CORS setting. Keep `DATABASE_URL` and `AUTH_SECRET` exclusively on the backend, never in Vite environment variables.

1. `POST /auth/login` with `{email,password}`. Keep `accessToken` in memory and send `Authorization: Bearer ...`. The response format is unchanged: `{accessToken,tokenType,expiresIn}`. After one hour, prompt for login again; refresh tokens are outside this MVP.
2. `GET /auth/me` returns `{user:{id,email},memberships:[{academy:{id,name,currency},role}]}`. Let the user choose one of these academies. Independently operated branches must be separate academy records.
3. Use `/academies/${academyId}` as the prefix for every feature request. Key React Query caches by authenticated identity and academy, and clear them when switching academy or logging out. Never reuse another academy's cached records.
4. The selected academy endpoint still returns `{academy:{id,name},role}`. It and every protected endpoint reload membership/role from the database. Hide staff management controls for accountants, but always handle server 403 responses.

Example browser helper (adapt it to the frontend's state/query layer):

```ts
async function api(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.error);
  }
  return response.status === 204 ? undefined : response.json();
}
```

Handle statuses distinctly in application state: 400 input/relationship failure, 401 login required, 403 membership/role denial, 404 unknown record in the selected academy, 409 duplicate/conflicting financial state, 413 body too large, 429 login throttled, and 500 unexpected failure (capture the `X-Request-Id` for diagnostics). Re-fetch balances/suggestions after a 409. The API returns simple `{error:string}` error objects; it does not expose stack traces or field-level validation internals. Receipt, credit, refund, teaching-time, teacher-payment and expense creation, plus transfer/withdrawal/switch POSTs, use a body `requestId` UUID: create it once per user confirmation and retain the exact payload/key across network retries. Void/reversal endpoints instead take a reason, preserve their audit trail, and return 409 if already completed. Use a new key for an intentionally changed action.

## Replace mock workflows

| Current frontend                             | Backend workflow                                                                                                                                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mockStudents`, `Student.courseId`           | Load `/students` (`items` envelope). Replace the single-course field with enrollments: one student can have multiple courses. Student statements provide combined fee/applied/outstanding/credit totals.                                           |
| Add student dialog                           | `POST /students` with name/phone, choose a course and one of its cohorts, then `POST /enrollments`. Keep the created student ID if enrollment fails and retry enrollment; do not recreate the student.                                             |
| `mockCourses`, course-level price/duration   | Load `/specialties`, `/courses`, `/cohorts`. Pricing, start/end dates and regular/intensive type belong to the cohort. Lists are paginated (`limit`, `offset`); filter loaded cohorts by `courseId`.                                               |
| Add payment dialog                           | Select a student, load `/enrollments?studentId=...`, enter an amount, fetch `/receipts/suggestion`, show and allow adjustments, then `POST /receipts` with the confirmed allocations and a request UUID.                                           |
| `mockPayments` and generated `R-1048` values | Read `/receipts`; use the server-generated immutable receipt UUID/`receiptNo`. A receipt may cover several enrollments, so render allocation lines instead of a single `courseName`.                                                               |
| Enrollment placeholder                       | Use `/enrollments`, transfer, withdrawal and course-switch endpoints; display fee changes and available credit from the returned events/statement. Refunds record actual cash leaving the academy. Credit application is a separate operation.     |
| Users placeholder                            | Managers use `/memberships`, `/accountants` and `/accountant-memberships`. Do not expose manager creation or global password changes in the staff UI.                                                                                              |
| Teacher/expense screens                      | Use `/teachers`, `/cohort-teachers`, `/teaching-time`, `/teacher-payments`, `/expenses` and teacher statements. Cohort teachers are optional and may be multiple.                                                                                  |
| Reports/dashboard mock statistics            | Use `/reports/monthly`, `/reports/outstanding` and student/teacher statements. Cash receipts, cash refunds/recoveries, teacher payments and expenses are separate totals. Sum all paginated outstanding rows when a whole-academy total is needed. |
| Overdue/scheduled installment widgets        | Remove or clearly mark unsupported. There is no scheduled installment, overdue count or monthly expected-collection contract in this MVP. Attendance and discounts are also excluded.                                                              |

All monetary values are **decimal strings**, such as `"125.50"`, in ILS. Do not calculate authoritative balances with JavaScript floating-point arithmetic or send JSON numbers. Keep input values as strings and use a decimal-aware formatter for presentation. Dates are explicit ISO calendar business dates (`YYYY-MM-DD`), not browser-local timestamps. Cohort end dates are exclusive. Minutes are integers. See [API.md](API.md) for field lists and the agreed withdrawal calculation.

## Printing and downloads

Fetch `/receipts/:id/document`, `/refunds/:id/document`, or `/teacher-payments/:id/document` with the Bearer header. For an HTML attachment add `?download=true`. Convert the response to a Blob, create an object URL, and open or download that URL; revoke it when finished. Never put a credential in the query string. The document includes A4 print styles; the user can print or save as PDF in their browser. If using a popup, open a blank window synchronously from the click handler before awaiting the fetch, then navigate it to the Blob URL.

The API supplies HTML downloads, not native server-generated PDF files. Statements and summaries are JSON for frontend rendering. Reversed/void documents remain accessible and clearly show their status and audit details.
