# Tests

The tests use Node.js's built-in test runner and are run from this directory's
parent with `npm test` (equivalent to `node --test`).

- `adminRoutes.test.js` checks admin authentication/authorization, overview and
  collection responses, safe fields, and validated/audited administrative
  updates. It stubs Supabase and exercises the routes over HTTP.
- `aiController.test.js` checks AI-provider configuration and request/response
  handling with a stubbed network request; it does not need a live provider
  key.
- `bookingRules.test.js` checks booking-rule membership access and supported
  endpoint paths using a stubbed Supabase client.
- `bookingRoutes.test.js` checks that the public seat-count endpoint reports a
  missing marketplace booking SQL migration with `503` instead of an
  empty-but-successful response.
- `partnerBookings.test.js` checks the partner bookings view: unauthenticated
  requests are rejected before any database access, non-members receive `403`
  and no booking data is read, invalid business IDs return `400`, responses are
  allowlisted without customer identifiers, and pending bookings keep their
  `pending` status. Uses a stubbed Supabase client.
- `passwordReset.test.js` checks generic forgot-password responses, hashed
  expiring token storage, one-time password changes, and invalid input using
  stubbed Redis, email, and Supabase services.

These tests verify backend behavior without requiring a live Supabase project.
The password reset tests stub Redis and email delivery; they do not require a
live Redis server or SMTP account. The tests do not apply or validate SQL
scripts against a real database.
