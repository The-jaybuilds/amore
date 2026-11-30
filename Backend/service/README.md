# Services

This folder contains reusable backend operations that are called by
controllers.

- `passwordResetEmail.js` sends reset links through the configured SMTP server.
  SMTP settings and message sender are read from environment variables; this
  file does not store credentials.

The password reset controller stores only a hash of each reset token in Redis
through [../config/redis.js](../config/redis.js). See the
[controller guide](../config/controllers/README.md) for the full request flow.
