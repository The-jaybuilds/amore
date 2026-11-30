const assert = require("node:assert/strict");
const http = require("node:http");
const Module = require("node:module");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const businessId = "ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20";
const customerId = "test-partner-id";
const jwtSecret = "partner-bookings-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const originalModuleLoad = Module._load;

let membership = { role: "owner" };
let bookings = [];
let lastBookingQuery = null;
let server;
let baseUrl;

function makeQuery(result) {
  const query = {
    _columns: null,
    select(columns) {
      query._columns = columns;
      return query;
    },
    eq() {
      return query;
    },
    order() {
      return query;
    },
    maybeSingle() {
      return Promise.resolve(result);
    },
    limit() {
      return Promise.resolve(result);
    },
  };
  return query;
}

const supabaseStub = {
  from(table) {
    if (table === "business_members") {
      return makeQuery({ data: membership, error: null });
    }
    if (table === "marketplace_bookings") {
      lastBookingQuery = {
        table,
        columns: null,
      };
      const q = makeQuery({ data: bookings, error: null });
      lastBookingQuery.columns = () => q._columns;
      return q;
    }
    throw new Error(`Unexpected table: ${table}`);
  },
};

before(async () => {
  process.env.JWT_SECRET = jwtSecret;

  Module._load = function loadWithSupabaseStub(request, parent, isMain) {
    if (
      request === "../supabase" &&
      parent?.filename.endsWith("\\controllers\\bookingController.js")
    ) {
      return supabaseStub;
    }
    return originalModuleLoad.call(this, request, parent, isMain);
  };

  const bookingRoutes = require("../routes/bookingRoutes");
  Module._load = originalModuleLoad;

  const app = express();
  app.use("/api/bookings", bookingRoutes);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Module._load = originalModuleLoad;
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function partnerToken() {
  return jwt.sign({ sub: customerId }, jwtSecret, { algorithm: "HS256" });
}

async function getBusinessBookings(path, token = partnerToken()) {
  return fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

test("rejects unauthenticated requests before any database access", async () => {
  lastBookingQuery = null;
  const response = await getBusinessBookings(
    `/api/bookings/business/${businessId}`,
    null,
  );
  assert.equal(response.status, 401);
  assert.equal(lastBookingQuery, null);
});

test("rejects non-members with 403 and never reads bookings", async () => {
  membership = null;
  lastBookingQuery = null;
  const response = await getBusinessBookings(
    `/api/bookings/business/${businessId}`,
  );
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.success, false);
  assert.equal(lastBookingQuery, null);
});

test("rejects invalid business IDs with 400", async () => {
  membership = { role: "owner" };
  const response = await getBusinessBookings(
    "/api/bookings/business/not-a-uuid",
  );
  assert.equal(response.status, 400);
});

test("returns allowlisted booking fields for a member", async () => {
  membership = { role: "staff" };
  bookings = [
    {
      id: "booking-1",
      user_id: "some-customer",
      experience_id: "exp-1",
      booking_date: "2026-12-01",
      time_slot: "19:00",
      guests: 2,
      amount: 1500,
      status: "pending",
      created_at: "2026-11-20T10:00:00Z",
    },
  ];
  lastBookingQuery = null;

  const response = await getBusinessBookings(
    `/api/bookings/business/${businessId}`,
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.bookings[0].booking_date, "2026-12-01");
  assert.equal(body.bookings[0].status, "pending");
  // Allowlist: no customer identifier is exposed to the portal.
  assert.equal(Object.hasOwn(body.bookings[0], "user_id"), false);
  // Business scoping: the query is against marketplace_bookings.
  assert.equal(lastBookingQuery?.table, "marketplace_bookings");
});

test("preserves the pending status instead of implying confirmation", async () => {
  membership = { role: "owner" };
  bookings = [
    {
      id: "booking-2",
      status: "pending",
      booking_date: "2026-12-02",
      time_slot: "20:00",
      guests: 4,
      amount: 3000,
      created_at: "2026-11-21T10:00:00Z",
    },
  ];

  const response = await getBusinessBookings(
    `/api/bookings/business/${businessId}`,
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.bookings[0].status, "pending");
});
