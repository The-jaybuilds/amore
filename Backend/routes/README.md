# Routes

Route files define the HTTP endpoints and connect them to controller
functions. The application mounts these route groups in `server.js`; the
prefixes below are the paths used by clients.

| Route file | Prefix | Purpose |
| --- | --- | --- |
| `authRoutes.js` | `/api/auth` | Registration, login, password recovery, and current-user profile |
| `itineraryRoutes.js` | `/api/itinerary` | Read, save, and delete the signed-in user's itinerary |
| `favoriteRoutes.js` | `/api/favorites` | List, add, and remove saved experiences |
| `aiRoutes.js` | `/api/ai` | Generate a date plan |
| `businessRoutes.js` | `/api/businesses` | List businesses for the signed-in user |
| `bookingRuleRoutes.js` | `/api/booking-rules` | Create, list, and approve business booking rules |
| `adminRoutes.js` | `/api/admin` | Platform-admin summaries, lists, and updates |

Most user-specific routes require `authMiddleware`. Admin routes also require
`requireAdmin`; registration, login, password recovery, and AI planning have
rate limits. See the individual route files for the exact HTTP methods and paths, and
[../config/controllers/README.md](../config/controllers/README.md) for what
their handlers do.

Each route imports its handler from `../config/controllers`. Controllers that
access Supabase import the shared client from `../supabase`, relative to the
`config/controllers` directory.
