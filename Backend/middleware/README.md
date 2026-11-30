# Middleware

Middleware runs between an incoming request and its route handler. It checks
access and either returns an error response or passes control to the next
handler.

- `authMiddleware.js` requires a `Bearer` JWT, verifies it with `JWT_SECRET`,
  and sets `req.authUserId` from the token subject. Routes use it for
  signed-in-user operations.
- `requireAdmin.js` looks up the authenticated user's global `app_role` in
  Supabase and allows the request to continue only for `admin` users. The
  admin routes apply authentication first, then this check.

Business membership roles such as `owner` and `manager` are separate from the
global platform-admin role; feature controllers check membership permissions
where needed.
