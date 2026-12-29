# Backend setup

## Changelog — role-based accounts, multi-tenant partner portal (2026-11)

### What was changed

1. **Role-based signup (RBAC).** `POST /api/auth/register` now accepts `role`
   (`customer` default, or `partner`). A partner signup must also send a
   `business_category` (Restaurants, Cinemas, Cafes, Adventure, Workshops,
   Nightlife, Weekend getaways), stored as `users.business_category`. Only
   platform admins can create admin accounts — they are still provisioned
   manually, never self-registered.
2. **Multi-tenant scoping.** A partner account is scoped to the business
   category it chose at signup: `POST /api/businesses` rejects (403) a partner
   registering a business outside its own category, so a restaurant owner can
   only ever run a restaurant tenant and a cinema owner a cinema tenant. Each
   business remains an isolated tenant enforced through `business_members`
   (owner/manager/staff) on every partner endpoint, as before.
3. **Partner-only business registration.** New middleware
   `middleware/requireRole.js` (`requirePartner`, `requireRole`) gates
   `POST /api/businesses` to partner/admin accounts; customer accounts receive
   `403`. Role lookups are cached for 60 seconds per request user.
4. **Richer membership response.** `GET /api/businesses/my` now also returns
   `account: { app_role, business_category }` so the frontend can route by
   role and scope the onboarding form without an extra request.
5. **Self-service onboarding UI.** The signup page shows an account-type
   choice (Customer / Business partner); choosing partner reveals a business
   category dropdown. After login, a partner is routed to `/partner`
   automatically while customers go to `/dashboard`. The partner portal
   redirects customer accounts back to the customer portal, shows the
   partner's category portal badge, and its onboarding form only offers the
   partner's own category.
6. **New SQL migration `sql/partner_rbac.sql`.** Adds the `partner` platform
   role to the `users_app_role_check` constraint, adds
   `users.business_category`, installs `register_partner_business` (atomic
   business + owner membership creation), and repairs missing owner
   memberships for existing businesses.

### Effect on the software

- A new user can create a **customer** account and sees only the customer
  portal (discover, planner, bookings, dashboard) — unchanged experience.
- A new user can create a **partner** account for one business category and
  gets only that category's partner portal: its own tenant, its own bookings,
  experiences, booking rules, and onboarding. It cannot register or view
  another tenant's business or another category.
- Customers who navigate to `/partner` are redirected to their dashboard;
  customer API calls to register a business are refused with `403`.
- Admin accounts keep their existing global moderation powers and may
  register businesses in any category on behalf of a partner.

### Approach

Platform role (`users.app_role`) answers *what kind of account is this?*;
per-tenant role (`business_members.role`) answers *what can this account do
inside this business?*; and `business_category` scopes *which tenants the
partner can create*. Every partner endpoint still verifies membership
independently in its controller — the frontend redirect is UX, not the
security boundary. Admins are provisioned manually as documented below; no
public role-promotion endpoint was added.

**Apply the migration** in the Supabase SQL Editor before using partner
signup: run `sql/partner_rbac.sql` (safe to re-run). Until it is applied,
partner signups fail with a database error and accounts default to
`customer`.

### API contract changes

| Endpoint | Change |
| --- | --- |
| `POST /api/auth/register` | Accepts optional `role` and, for partners, required `business_category`. Response message differs per role. |
| `POST /api/businesses` | Now requires a partner or admin account (403 otherwise) and a category matching the account's scope (403 otherwise). |
| `GET /api/businesses/my` | Response additionally contains `account: { app_role, business_category }`. |

## Changelog — marketplace booking feature (2026-11)

Work completed in this workspace, in order:

1. **Customer discovery live data.** `DiscoverPage.jsx` loads approved
   marketplace listings from `GET /api/experiences` (`list_public_experiences`
   RPC) and only falls back to the labelled demo catalogue when the API is
   unreachable.
2. **Partner experience management.** `/partner/experiences` is no longer a
   placeholder: partners list their experiences, create listings (saved as
   `pending` for admin review), edit them (edits return the listing to admin
   review), and add availability slots — all through the existing
   `/api/experiences/manage/...` endpoints.
3. **Customer experience detail + booking.** `ExperienceDetailPage.jsx` now
   loads the real experience and its slots, shows remaining seats per slot, and
   creates real bookings. The detail endpoint no longer fails when the
   availability table is missing.
4. **Marketplace booking endpoints.** New `bookingController.js` and
   `bookingRoutes.js` mounted at `/api/bookings` (see the booking API section
   below). The backend reads and writes `marketplace_bookings` and
   `marketplace_availability`, not the legacy `bookings`/
   `experience_availability` tables.
5. **Partner portal bookings view.** `/partner/bookings` now shows the selected
   business's real marketplace bookings with loading, error (including the
   migration `503`), empty, and populated states, a refresh button, and
   pending/confirmed/guest counts. Pending bookings are labelled "Awaiting
   confirmation — this booking is not confirmed yet."
6. **Slot/date mismatch fix.** The customer booking form previously used an
   independent date picker plus a time list, so a customer could submit a
   time with no slot on their chosen date. The form now uses a single
   **Available date & time** selector whose options are the real listed slots
   (each showing remaining seats), and sets both fields together. A guard in
   `bookTable` also rejects any date/time combination that is not a listed
   slot before calling the API.

Still demo-only / not implemented: partner confirmation and cancellation,
automatic reservation expiry, payments/deposits, subscriptions, and movie
bookings.

## Requirements

- Node.js 20 or newer
- A Supabase project
- An OpenRouter API key and a model available to your account for AI date planning

## Configure

From this directory, install the locked dependencies:

```powershell
npm ci
```

Create `.env` from the example only if you do not already have one:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` locally and set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
`JWT_SECRET`, `OPENROUTER_API_KEY`, and `OPENROUTER_MODEL`. Use:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=provider/model-id
```

Replace `provider/model-id` with a model ID available in your OpenRouter
account. Keep `.env` private; it is ignored by Git. The backend uses the
OpenAI JavaScript SDK with OpenRouter's OpenAI-compatible API endpoint. The SDK
does not download a model; inference is provided by OpenRouter.

## CORS (frontend API access)

CORS is the browser's rule for whether a page from one origin (scheme, host,
and port) may read a response from another origin. It is not authentication;
the browser checks the backend's response headers before exposing it to
frontend JavaScript. A failed preflight request or a frontend origin missing
from the backend allowlist can appear in the browser as a CORS error.

Set `FRONTEND_URL` in the backend environment to the frontend's origin, not
the backend API URL. Multiple frontend origins may be comma-separated. The
backend normalizes each URL to its origin, so a path or trailing slash is
ignored. For example:

```env
# Local development
FRONTEND_URL=http://localhost:5173

# Deployment: replace with your actual frontend URL
FRONTEND_URL=https://your-frontend.example
```

Separately, set `VITE_API_BASE_URL` in the frontend environment to the backend
API base URL ending in `/api` (for example,
`https://your-backend.example/api`). Rebuild/restart the frontend after
changing it. If the browser still reports CORS, compare the page's origin in
the browser address bar with `FRONTEND_URL`, and confirm the failing request
is going to the expected `VITE_API_BASE_URL`.

If both `OPENROUTER_API_KEY` and `XAI_API_KEY` are set, OpenRouter is selected.
The existing xAI Responses API and Qwen-compatible endpoint settings remain
available when OpenRouter is not configured.

## Password recovery

The forgot-password flow uses Redis to store a SHA-256 hash of a randomly
generated, single-use token for 15 minutes. The token is sent to the account's
email using SMTP; the raw token is not stored in Redis or returned by the API.
Set `REDIS_URL`, `FRONTEND_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in the local `.env` file. For
local development, `FRONTEND_URL` is typically `http://localhost:5173`.

The API limits reset-link requests to 5 per 15 minutes and reset attempts to
10 per 15 minutes per client IP. The request response does not reveal whether
an email address is registered.

- `POST /api/auth/forgot-password` with `{"email":"person@example.com"}`
  requests an email link.
- `POST /api/auth/reset-password` with `{"token":"...","password":"..."}` sets
  a new password. Passwords must be at least 8 characters and no more than 72
  UTF-8 bytes.

## Run and test

Run the backend:

```powershell
npm start
```

The default health endpoint is `http://localhost:5000/`. Run the tests in a
separate terminal:

```powershell
npm test
```

AI provider tests stub the HTTP request and do not require a live API key.

## Marketplace availability and customer bookings

Before using Partner Portal availability or customer experience bookings,
apply `sql/marketplace_core.sql` and then `sql/customer_booking.sql` in the
Supabase SQL Editor. The first migration installs marketplace tables and
partner availability management; the second installs customer booking and
remaining-seat functions. This flow uses `marketplace_availability` and
`marketplace_bookings`, preserving older `experience_availability` and
`bookings` tables. Verify the table and function signatures using the query in
[sql/README.md](./sql/README.md#marketplace-availability-and-booking-setup).

The booking API is mounted at `/api/bookings`:

- `GET /seats/:experienceId` returns remaining online seats for approved
  experience slots, and returns `503` with a migration message if the booking
  SQL has not been installed.
- `POST /` creates an authenticated customer's pending booking. The chosen
  date and time must match one listed availability slot; mismatched
  combinations are rejected with `404` (no such slot) or `409` (not enough
  seats remaining). Each booking reserves seats from the slot's remaining
  online capacity, so concurrent customers cannot overbook the last seat.
- `GET /my` returns the authenticated customer's bookings.
- `GET /business/:businessId` returns a partner's marketplace bookings for one
  business. The caller must be a member of that business (any role); non-members
  receive `403` and no booking data is read. Responses are allowlisted (no
  customer identifiers), ordered newest first, and default to 100 rows with a
  `limit` query parameter up to 250. A `503` means the marketplace booking SQL
  is not installed.

### Customer experience detail page

`frontend/src/pages/ExperienceDetailPage.jsx` loads the live experience from
`GET /api/experiences/public/:id` (falling back to the labelled demo catalogue
if that API is unreachable), fetches remaining seats from
`GET /api/bookings/seats/:experienceId`, and books through `POST /api/bookings`
when the customer signs in. The booking panel shows one **Available date &
time** selector whose options are the real listed slots, each labelled with
remaining seats (for example `2026-11-28 · 19:00 — 6 seats left`). Choosing an
option sets both the date and time together, so the submitted combination is
always a listed slot; the earlier independent date-picker + free time list was
removed because customers could pick a time that had no slot on their chosen
date and the backend rejected the mismatch. If signed out, the button redirects
to login with a notice. After a successful booking the seat counts refresh.

The booking RPCs are restricted to `service_role` and are called by the
server-side Supabase client. Never put the Supabase service-role key in the
frontend. The Admin booking list shows marketplace bookings only. Pending and
confirmed bookings reserve online capacity. Payments,
deposits, partner confirmation, cancellation, and automatic reservation expiry
are not implemented yet; review the operational limitations in
[sql/README.md](./sql/README.md#marketplace-availability-and-booking-setup)
before enabling customer bookings in production.

## Platform admin API

Before deploying the admin API code, run `sql/admin_access.sql` in the Supabase
SQL Editor. It adds `users.app_role` (default `customer`), an admin audit table,
and transaction-safe database functions for business/experience moderation
and business membership role changes.

Customer signup, login, and profile requests work before this migration is
applied and default accounts to the `customer` role. Apply the migration before
using platform admin access or the admin APIs.

For permanent admin removal actions, also run `sql/admin_removals.sql` after
`sql/admin_access.sql` and `sql/marketplace_core.sql`. `DELETE
/api/admin/users/:userId` removes the user, their marketplace bookings and
memberships, and businesses they own with their related marketplace data.
`DELETE /api/admin/businesses/:businessId` removes that business, its
experiences, availability, bookings, and memberships. User itineraries and
saved experiences are removed through their existing user foreign-key
cascades. Administrator accounts cannot be removed. Each operation is
transactional and recorded in the admin audit log.

Provision an administrator manually only after verifying the account:

```sql
UPDATE public.users
SET app_role = 'admin'
WHERE email = 'verified-admin@example.com';
```

Replace the example address with the verified administrator's address. Do not
add a public role-promotion endpoint. Admin authorization checks
`users.app_role` on every protected API request; business membership roles do
not grant global administrator access.

All admin endpoints are mounted under `/api/admin` and require a bearer token
for an administrator:

- `GET /overview`, `/users`, `/businesses`, `/bookings`, `/experiences`, and
  `/memberships`
- `DELETE /users/:userId` and `/businesses/:businessId` permanently remove a
  record and its related marketplace data after an admin confirmation
- `PATCH /businesses/:businessId/status` with `{"status":"approved"}` or
  `{"status":"rejected"}`
- `PATCH /experiences/:experienceId/status` with approved/rejected status
- `PATCH /businesses/:businessId/members/:userId/role` with owner/manager/staff

The admin summary currently returns `totalRevenue: null` and an empty revenue
trend. The booking table's amount/date field contract is not documented in this
repository, so the API does not invent revenue from an assumed column. Booking
list responses are allowlisted and do not include customer emails or phone
numbers. Lists default to 100 and accept a `limit` up to 250.

Example Postman checks (use a real admin JWT and IDs from your database):

| Method and URL | Expected |
| --- | --- |
| `GET http://localhost:5000/api/admin/overview` | `200`, summary counts |
| `GET http://localhost:5000/api/admin/users` | `200`, user list without password hashes |
| `GET http://localhost:5000/api/admin/businesses` | `200`, business list |
| `PATCH http://localhost:5000/api/admin/businesses/<businessId>/status` with `{"status":"approved"}` | `200`, audited status update |
| `GET http://localhost:5000/api/admin/bookings` | `200`, allowlisted booking details |
| `GET http://localhost:5000/api/admin/experiences` | `200`, experience list |
| `PATCH http://localhost:5000/api/admin/experiences/<experienceId>/status` with `{"status":"rejected"}` | `200`, audited status update |
| `GET http://localhost:5000/api/admin/memberships` | `200`, business member list |
| `PATCH http://localhost:5000/api/admin/businesses/<businessId>/members/<userId>/role` with `{"role":"manager"}` | `200`, audited role update |
| Any admin URL with a customer/partner token | `403` |
| Any admin URL without a token | `401` |

Send `Authorization: Bearer <JWT>` and `Content-Type: application/json` for
PATCH requests. Automated tests use a stubbed Supabase client; they do not
replace applying the migration or testing against the live database.

## Backend folder map

The request flow is: `server.js` mounts a route group, route middleware checks
the request, and a controller handles the operation and communicates with
Supabase. Folder-specific notes:

- [config/README.md](./config/README.md) — Supabase client configuration.
- [config/controllers/README.md](./config/controllers/README.md) — request handlers and feature behavior.
- [middleware/README.md](./middleware/README.md) — token and administrator checks.
- [models/README.md](./models/README.md) — current model-layer status.
- [routes/README.md](./routes/README.md) — API endpoint groups and middleware.
- [service/README.md](./service/README.md) — current service-layer status.
- [sql/README.md](./sql/README.md) — database setup scripts.
- [test/README.md](./test/README.md) — automated test coverage and commands.
- [utils/README.md](./utils/README.md) — current utility-layer status.
