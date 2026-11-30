const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Module = require('node:module');
const { afterEach, test } = require('node:test');

const originalModuleLoad = Module._load;
const originalJwtSecret = process.env.JWT_SECRET;
const password = 'ValidPassword123';
const user = {
  id: 'a7f33a6c-4ded-4c50-a1dc-183f7f850e19',
  full_name: 'Test User',
  email: 'person@example.test',
  password_hash: bcrypt.hashSync(password, 4),
  city: 'Mumbai',
  created_at: '2026-01-01T00:00:00.000Z',
};
let missingRoleColumn = true;
let queryError = null;
let selectedColumns = [];

const supabaseStub = {
  from(table) {
    assert.equal(table, 'users');
    let columns = '';
    let updates = null;
    let inserted = null;
    const query = {
      select(value) {
        columns = value;
        return this;
      },
      eq() {
        return this;
      },
      update(values) {
        updates = values;
        return this;
      },
      insert(values) {
        inserted = values;
        return this;
      },
      async maybeSingle() {
        return execute();
      },
      async single() {
        return execute();
      },
    };

    function execute() {
      selectedColumns.push(columns);
      if (queryError) {
        return { data: null, error: queryError };
      }
      if (missingRoleColumn && columns.split(',').includes('app_role')) {
        return {
          data: null,
          error: { code: '42703', message: 'column users.app_role does not exist' },
        };
      }
      const row = { ...user, ...(inserted || {}), ...(updates || {}) };
      return {
        data: Object.fromEntries(columns.split(',').map((field) => [field, row[field]])),
        error: null,
      };
    }

    return query;
  },
};

Module._load = function loadAuthControllerDependencies(request, parent, isMain) {
  if (parent?.filename.endsWith('\\controllers\\authcontroller.js') && request === '../supabase') {
    return supabaseStub;
  }
  return originalModuleLoad.call(this, request, parent, isMain);
};

const {
  getCurrentUser,
  loginUser,
  registerUser,
  updateCurrentUser,
} = require('../config/controllers/authcontroller');
Module._load = originalModuleLoad;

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

afterEach(() => {
  missingRoleColumn = true;
  queryError = null;
  selectedColumns = [];
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

test('logs in customers when the optional app_role migration has not been applied', async () => {
  process.env.JWT_SECRET = 'test-jwt-secret';
  const response = makeResponse();

  await loginUser({
    body: { email: ' PERSON@example.test ', password },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.app_role, 'customer');
  assert.equal(jwt.verify(response.body.token, process.env.JWT_SECRET).sub, user.id);
  assert.equal(selectedColumns.length, 2);
  assert.equal(selectedColumns[0].includes('app_role'), true);
  assert.equal(selectedColumns[1].includes('app_role'), false);
});

test('registers customers when the optional app_role migration has not been applied', async () => {
  const response = makeResponse();

  await registerUser({
    body: {
      full_name: 'New User',
      email: 'new@example.test',
      password,
      city: 'Mumbai',
    },
  }, response);

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.user.app_role, 'customer');
  assert.equal(Object.hasOwn(response.body.user, 'password_hash'), false);
  assert.equal(selectedColumns.length, 2);
});

test('loads the signed-in customer profile without the app_role migration', async () => {
  const response = makeResponse();

  await getCurrentUser({ authUserId: user.id }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.app_role, 'customer');
  assert.equal(selectedColumns.length, 2);
});

test('updates the signed-in customer profile without the app_role migration', async () => {
  const response = makeResponse();

  await updateCurrentUser({
    authUserId: user.id,
    body: { city: 'Pune' },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.city, 'Pune');
  assert.equal(response.body.user.app_role, 'customer');
  assert.equal(selectedColumns.length, 2);
});

test('does not retry the query for unrelated database errors', async () => {
  const response = makeResponse();
  queryError = { code: '08006', message: 'Database connection failed' };

  await getCurrentUser({ authUserId: user.id }, response);

  assert.equal(response.statusCode, 500);
  assert.equal(selectedColumns.length, 1);
});
