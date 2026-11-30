const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { createHash } = require('node:crypto');
const http = require('node:http');
const Module = require('node:module');
const { after, afterEach, before, test } = require('node:test');
const express = require('express');

const originalModuleLoad = Module._load;
const originalFrontendUrl = process.env.FRONTEND_URL;
const originalPasswordHash = bcrypt.hashSync('ExistingPass123', 12);
const resetTokens = new Map();
const sentEmails = [];
const user = {
  id: 'c9dcb6e0-ef44-4db4-b269-9ca101db8996',
  email: 'person@example.test',
  password_hash: originalPasswordHash,
};

const redisClient = {
  async set(key, value, options) {
    assert.equal(options.EX, 15 * 60);
    resetTokens.set(key, value);
  },
  async del(key) {
    resetTokens.delete(key);
  },
  async eval(_script, { keys }) {
    const value = resetTokens.get(keys[0]) || null;
    resetTokens.delete(keys[0]);
    return value;
  },
};

const supabaseStub = {
  from(table) {
    assert.equal(table, 'users');
    let filters = [];
    let updates;
    const query = {
      select() {
        return this;
      },
      update(values) {
        updates = values;
        return this;
      },
      eq(column, value) {
        filters.push([column, value]);
        return this;
      },
      async maybeSingle() {
        const matches = filters.every(([column, value]) => user[column] === value);
        if (!matches) {
          return { data: null, error: null };
        }
        if (updates) {
          Object.assign(user, updates);
          return { data: { id: user.id }, error: null };
        }
        return { data: { id: user.id, email: user.email }, error: null };
      },
    };
    return query;
  },
};

Module._load = function loadPasswordResetDependencies(request, parent, isMain) {
  if (parent?.filename.endsWith('\\controllers\\authcontroller.js')) {
    if (request === '../supabase') return supabaseStub;
    if (request === '../redis') return { getRedisClient: async () => redisClient };
    if (request === '../../service/passwordResetEmail') {
      return {
        async sendPasswordResetEmail(email, resetUrl) {
          sentEmails.push({ email, resetUrl });
        },
      };
    }
  }
  return originalModuleLoad.call(this, request, parent, isMain);
};

const { requestPasswordReset, resetPassword } = require('../config/controllers/authcontroller');
Module._load = originalModuleLoad;
const authRoutes = require('../routes/authRoutes');
let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

function makeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

afterEach(() => {
  resetTokens.clear();
  sentEmails.length = 0;
  user.password_hash = originalPasswordHash;
  if (originalFrontendUrl === undefined) delete process.env.FRONTEND_URL;
  else process.env.FRONTEND_URL = originalFrontendUrl;
});

test('sends a reset link for an existing account without revealing account existence', async () => {
  process.env.FRONTEND_URL = 'http://localhost:5173';
  const knownResponse = makeResponse();
  await requestPasswordReset({ body: { email: 'PERSON@example.test' } }, knownResponse);

  assert.equal(knownResponse.statusCode, 200);
  assert.match(knownResponse.body.message, /If an account exists/);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].email, user.email);

  const token = new URL(sentEmails[0].resetUrl).searchParams.get('token');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  assert.equal(resetTokens.get(`password-reset:${tokenHash}`), user.id);
  assert.equal(resetTokens.has(`password-reset:${token}`), false);

  const unknownResponse = makeResponse();
  await requestPasswordReset({ body: { email: 'unknown@example.test' } }, unknownResponse);
  assert.equal(unknownResponse.statusCode, 200);
  assert.equal(unknownResponse.body.message, knownResponse.body.message);
  assert.equal(sentEmails.length, 1);
});

test('resets the password once and rejects reuse of the token', async () => {
  process.env.FRONTEND_URL = 'http://localhost:5173';
  const requestResponse = makeResponse();
  await requestPasswordReset({ body: { email: user.email } }, requestResponse);
  const token = new URL(sentEmails[0].resetUrl).searchParams.get('token');

  const resetResponse = makeResponse();
  await resetPassword({ body: { token, password: 'NewPassword123' } }, resetResponse);
  assert.equal(resetResponse.statusCode, 200);
  assert.equal(await bcrypt.compare('NewPassword123', user.password_hash), true);

  const replayResponse = makeResponse();
  await resetPassword({ body: { token, password: 'AnotherPassword123' } }, replayResponse);
  assert.equal(replayResponse.statusCode, 400);
});

test('rejects invalid email, reset tokens, and weak passwords', async () => {
  const emailResponse = makeResponse();
  await requestPasswordReset({ body: { email: 'not-an-email' } }, emailResponse);
  assert.equal(emailResponse.statusCode, 400);
  assert.equal(sentEmails.length, 0);

  const tokenResponse = makeResponse();
  await resetPassword({ body: { token: 'bad-token', password: 'StrongPass123' } }, tokenResponse);
  assert.equal(tokenResponse.statusCode, 400);

  const passwordResponse = makeResponse();
  await resetPassword({
    body: { token: 'A'.repeat(43), password: 'short' },
  }, passwordResponse);
  assert.equal(passwordResponse.statusCode, 400);
});

test('exposes forgot and reset endpoints through the auth router', async () => {
  process.env.FRONTEND_URL = 'http://localhost:5173';
  const requestResponse = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email }),
  });
  assert.equal(requestResponse.status, 200);
  const token = new URL(sentEmails[0].resetUrl).searchParams.get('token');

  const resetResponse = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password: 'RouterPassword123' }),
  });
  assert.equal(resetResponse.status, 200);
  assert.equal(await bcrypt.compare('RouterPassword123', user.password_hash), true);
});
