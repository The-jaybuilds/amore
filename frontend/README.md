# LoveLogic by Ricoz Innovation

A responsive AI date-concierge frontend prototype: **Meet. Connect. Experience.**
It uses React, Vite, Tailwind CSS, React Router, Lucide icons and Framer Motion,
with local mock data and demo-only reservation flows. Signup and login use the
Ricoz backend API, and signed-in users can update their profile. Signed-in
itineraries and saved experiences use the backend. Signed-in users can generate
personalized date plans with the configured AI provider; guests continue to see a sample plan.
Password recovery uses the backend; Google sign-in and reservations remain
demo-only.

## Run locally

Start the backend from `../Backend` in a separate terminal:

```sh
npm start
```

Before using saved data, run `../Backend/sql/user_itineraries.sql` and
`../Backend/sql/user_saved_experiences.sql` in the Supabase SQL Editor.

Then start the frontend:

```sh
npm install
npm run dev
```

The frontend calls `http://localhost:5000/api` by default. To use another API
URL, set `VITE_API_BASE_URL` to the URL ending in `/api` before starting Vite.
Login tokens are stored for the browser session unless **Keep me signed in** is
selected. The dashboard verifies the token with the backend, redirects signed-out
visitors to login, and provides a logout action.

## Password recovery

The forgot-password form calls `POST /api/auth/forgot-password`. The backend
sends a single-use link through SMTP; the link opens `/reset-password` and
submits the new password to `POST /api/auth/reset-password`. This requires a
reachable Redis service and the SMTP and `FRONTEND_URL` settings described in
`../Backend/README.md`. The API base URL must point to the updated backend and
end in `/api`; after changing `VITE_API_BASE_URL`, rebuild/restart the frontend.

## Business partner workspace

Signed-in users can open `/partner`. The frontend loads the user's businesses
and membership roles from the authenticated `GET /api/businesses/my` endpoint.
When the user belongs to multiple businesses, the partner page lets them switch
the selected business. The current backend also provides authenticated booking
rule creation (`POST /api/booking-rules`) and owner approval
(`PATCH /api/booking-rules/:ruleId/approve`). The Booking Automation page loads
rules with `GET /api/booking-rules/:businessId` and displays owner approval
controls only for draft rules. The backend remains responsible for authorization.

The following backend capabilities are still needed before the partner pages
can become fully operational:

- Business-scoped bookings and experience list/create/update/availability APIs.
- Business registration and membership creation APIs.
- A business-aware booking assistant endpoint for policy suggestions and
  historical booking summaries.

The existing customer date-planning API is not used as a substitute for the
business booking assistant. Booking management and partner metrics remain
unavailable until their business-scoped APIs exist. The booking page's endpoint
notice is informational only; it does not make a request to a bookings route.

## Admin frontend

The protected admin UI is available at `/admin` for authenticated accounts
whose user response includes `app_role: "admin"`. Platform admin is separate
from business owner, manager, and staff membership. The frontend does not
provide an admin-role promotion control.

The admin screens use these backend APIs:

- `GET /api/admin/overview`
- `GET /api/admin/users`
- `GET /api/admin/businesses` and `PATCH /api/admin/businesses/:id/status`
- `GET /api/admin/bookings`
- `GET /api/admin/experiences` and `PATCH /api/admin/experiences/:id/status`
- `GET /api/admin/memberships` and `PATCH /api/admin/businesses/:businessId/members/:userId/role`

The backend migration `Backend/sql/admin_access.sql` must be applied and the
verified admin account provisioned before sign-in exposes the admin route. The
backend currently returns `totalRevenue: null` until its booking amount/date
schema is confirmed. The frontend shows explicit API errors rather than
fabricated data. Backend authorization protects each endpoint; frontend role
checks are only for visibility.

## OpenRouter date planning

The backend sends signed-in users' city, date, time, group size, budget, occasion,
mood, atmosphere, and food preferences to the selected OpenRouter model. It uses
the OpenAI JavaScript SDK with OpenRouter's compatible API. The API key stays on
the backend; never put it in frontend code or commit `Backend/.env`. Add these
values to the existing `Backend/.env` and restart the backend:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=provider/model-id
```

Replace `provider/model-id` with a model ID available in your OpenRouter
account. The SDK does not download the model; OpenRouter provides hosted
inference. AI plans are suggestions only: venue information, prices, and
availability are not verified, and no booking or payment is made.

## Verify

```sh
npm run lint
npm run build
```

Preferences and guest data are stored in browser local storage. Signed-in
itineraries and saved experiences are persisted by the backend. Guest planner
recommendations, restaurant availability, movie schedules, seats, and
confirmations are simulated; no bookings or payments are sent to a service.
Experience photography and web fonts load from Unsplash and Google Fonts.
