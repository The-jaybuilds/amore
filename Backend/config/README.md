# Configuration

This folder contains shared backend configuration and the code that talks to
external infrastructure.

## Files and flow

- [supabase.js](./supabase.js) reads `SUPABASE_URL` and
  `SUPABASE_SECRET_KEY` from the environment and creates the Supabase client.
- [redis.js](./redis.js) lazily connects to Redis using `REDIS_URL`; the
  password recovery flow uses it for expiring one-time reset tokens.
- [controllers/README.md](./controllers/README.md) explains the request
  handlers.

`server.js` loads environment variables with `dotenv` before importing this
client. Keep credentials in the local `.env` file and do not commit them.
