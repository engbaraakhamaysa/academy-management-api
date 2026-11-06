# Academy MVP API

All feature endpoints are under `/academies/:academyId`, require a verified Bearer token and a membership loaded from the database. Both roles can operate the academy except staff management, which requires a manager. Unknown records in an authorized academy return 404; unauthorized academy access returns 403. JSON validation rejects unknown fields. Amounts are ILS decimal strings with two fractional digits. Independently operated branches must be provisioned as separate academies.

## Staff and first manager

Provision each new academy and its first manager with `npm run db:provision-manager`. Set `ACADEMY_NAME`, `MANAGER_EMAIL`, and `MANAGER_PASSWORD` through the environment (read the password with `read -s`, never commit it). This transaction creates a new academy and a new user; existing emails are refused without changing their password. The command prints only the academy ID. Provisioning uses `DATABASE_URL`, so select the intended database deliberately.

Managers use `POST /accountants` with `{ "email": "...", "password": "12+ characters" }` to create a new account and membership, `POST /accountant-memberships` with `{ "email": "existing@example.test" }` to add an existing account, and `DELETE /accountants/:userId` to remove an accountant membership. Global user accounts/passwords and manager memberships cannot be changed through these endpoints. Removal takes effect immediately and does not affect memberships in other academies. `GET /memberships` lists academy staff.
