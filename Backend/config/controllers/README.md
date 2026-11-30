# Controllers

Controllers implement the work for API requests: they validate input, call
Supabase or an AI provider, and send an HTTP response. Route files connect
endpoints to these functions; authentication and route-level limits are
configured in the routes and middleware.

## Controller responsibilities

- `authcontroller.js` — registration, login, password recovery, and reading or
  updating the authenticated user's profile.
- `adminController.js` — platform overview, user/business/booking/experience/
  membership lists, and audited moderation or membership-role changes.
- `aiController.js` — validates date-plan preferences, calls the configured AI
  provider, and checks the returned plan before responding.
- `bookingRuleController.js` — creates booking rules, lists rules for a
  business, and approves draft rules with the required business role.
- `businesscontroller.js` — lists businesses associated with the signed-in
  user through their memberships.
- `favoriteController.js` — lists, saves, and removes a user's saved
  experiences.
- `itineraryController.js` — validates, reads, saves, and clears a user's
  itinerary.

Controllers that access the database import the shared Supabase client with
`require('../supabase')`, relative to this directory. The AI controller calls
an external provider using settings from the backend environment.
