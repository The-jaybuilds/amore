const assert = require("node:assert/strict");
const http = require("node:http");
const Module = require("node:module");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const businessId = "ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20";
const ownerId = "test-owner-id";
const jwtSecret = "booking-rules-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const originalModuleLoad = Module._load;
let membership = { role: "owner" };
let rules = [];
let tableReads = [];
let server;
let baseUrl;

function makeQuery(result) {
    return {
        select() { return this; },
        eq() { return this; },
        order() { return Promise.resolve(result); },
        maybeSingle() { return Promise.resolve(result); }
    };
}

const supabaseStub = {
    from(table) {
        tableReads.push(table);
        if (table === "business_members") {
            return makeQuery({ data: membership, error: null });
        }
        if (table === "booking_rules") {
            return makeQuery({ data: rules, error: null });
        }
        throw new Error(`Unexpected table: ${table}`);
    }
};

before(async () => {
    process.env.JWT_SECRET = jwtSecret;

    Module._load = function loadWithSupabaseStub(request, parent, isMain) {
        if (
            request === "../supabase" &&
            parent?.filename.endsWith("\\controllers\\bookingRuleController.js")
        ) {
            return supabaseStub;
        }
        return originalModuleLoad.call(this, request, parent, isMain);
    };

    const bookingRuleRoutes = require("../routes/bookingRuleRoutes");
    Module._load = originalModuleLoad;

    const app = express();
    app.use(express.json());
    app.use("/api/booking-rules", bookingRuleRoutes);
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
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

function ownerToken() {
    return jwt.sign({ sub: ownerId }, jwtSecret, { algorithm: "HS256" });
}

async function getRules(path, token = ownerToken()) {
    return fetch(`${baseUrl}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
}

test("lists a member's business rules and preserves the legacy URL", async () => {
    membership = { role: "owner" };
    rules = [{
        id: "rule-1",
        business_id: businessId,
        rule_name: "Small groups",
        status: "draft"
    }];
    tableReads = [];

    const response = await getRules(`/api/booking-rules/${businessId}`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.count, 1);
    assert.equal(body.rules[0].rule_name, "Small groups");
    assert.deepEqual(tableReads, ["business_members", "booking_rules"]);

    const legacyResponse = await getRules(`/api/booking-rules/business/${businessId}`);
    assert.equal(legacyResponse.status, 200);
});

test("rejects unauthenticated, non-member, and invalid business requests", async () => {
    tableReads = [];
    const unauthenticated = await getRules(`/api/booking-rules/${businessId}`, null);
    assert.equal(unauthenticated.status, 401);
    assert.deepEqual(tableReads, []);

    membership = null;
    const forbidden = await getRules(`/api/booking-rules/${businessId}`);
    assert.equal(forbidden.status, 403);
    assert.deepEqual(tableReads, ["business_members"]);

    tableReads = [];
    const invalid = await getRules("/api/booking-rules/not-a-uuid");
    assert.equal(invalid.status, 400);
    assert.deepEqual(tableReads, []);
});
