const assert = require('node:assert/strict');
const http = require('node:http');
const Module = require('node:module');
const { after, before, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'admin-routes-test-secret';
const adminId = 'c9dcb6e0-ef44-4db4-b269-9ca101db8996';
const customerId = '092a206d-3d9d-4c7f-bdbd-29e69a0c3b93';
const businessId = 'ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20';
const experienceId = 'e75a0fd8-3f11-47b6-b455-b6e6f4a98290';
const originalJwtSecret = process.env.JWT_SECRET;
const originalModuleLoad = Module._load;
let appRole = 'admin';
let rpcCalls = [];
let rpcError = null;
let server;
let baseUrl;

const rows = {
    users: [{
        id: adminId,
        full_name: 'Admin Example',
        email: 'admin@example.test',
        city: 'Pune',
        created_at: '2026-01-01T00:00:00.000Z',
        app_role: 'admin',
        password_hash: 'must-not-be-returned'
    }],
    businesses: [{
        id: businessId,
        name: 'lovelogic Demo Restaurant',
        status: 'pending',
        category: 'Dining',
        description: 'Demo business',
        city: 'Pune',
        address: 'Demo address',
        created_at: '2026-01-02T00:00:00.000Z'
    }],
    experiences: [{
        id: experienceId,
        business_id: businessId,
        name: 'Dinner for two',
        category: 'Dining',
        description: 'A demo experience',
        status: 'pending',
        created_at: '2026-01-03T00:00:00.000Z'
    }],
    business_members: [{
        user_id: adminId,
        business_id: businessId,
        role: 'manager',
        joined_at: '2026-01-04T00:00:00.000Z'
    }],
    marketplace_bookings: [{
        id: 'booking-1',
        business_id: businessId,
        experience_id: 'experience-1',
        booking_date: '2026-11-25',
        status: 'confirmed',
        amount: 1500,
        created_at: '2026-11-24T10:00:00.000Z',
        customer_email: 'private@example.test',
        customer_phone: '0000000000'
    }]
};

function project(row, columns) {
    if (!columns || columns === '*') return row;
    return Object.fromEntries(columns.split(',').map((column) => [column, row[column]]));
}

const supabaseStub = {
    from(table) {
        const query = {
            columns: '*',
            filters: [],
            select(columns) {
                this.columns = columns;
                return this;
            },
            eq(column, value) {
                this.filters.push([column, value]);
                return this;
            },
            order() { return this; },
            limit() { return this; },
            maybeSingle() {
                const result = table === 'users'
                    ? { data: { app_role: appRole }, error: null }
                    : { data: null, error: null };
                return Promise.resolve(result);
            },
            then(resolve, reject) {
                const resultRows = (rows[table] || []).filter((row) =>
                    this.filters.every(([column, value]) => row[column] === value)
                );
                const result = {
                    data: resultRows.map((row) => project(row, this.columns)),
                    count: resultRows.length,
                    error: null
                };
                return Promise.resolve(result).then(resolve, reject);
            }
        };
        return query;
    },
    async rpc(name, args) {
        rpcCalls.push({ name, args });
        if (rpcError) {
            return { data: null, error: rpcError };
        }
        if (name === 'admin_remove_user' || name === 'admin_remove_business') {
            return { data: { id: args.p_user_id || args.p_business_id }, error: null };
        }
        if (name === 'admin_update_experience_status') {
            return {
                data: { id: args.p_experience_id, status: args.p_status },
                error: null
            };
        }
        if (name === 'admin_update_business_member_role') {
            return {
                data: {
                    business_id: args.p_business_id,
                    user_id: args.p_user_id,
                    role: args.p_role
                },
                error: null
            };
        }
        return {
            data: { id: args.p_business_id, status: args.p_status },
            error: null
        };
    }
};

before(async () => {
    process.env.JWT_SECRET = jwtSecret;
    Module._load = function loadWithSupabaseStub(request, parent, isMain) {
        if (
            ((request === '../config/supabase' && parent?.filename.endsWith('\\middleware\\requireAdmin.js'))
                || (request === '../supabase' && parent?.filename.endsWith('\\controllers\\adminController.js')))
        ) {
            return supabaseStub;
        }
        return originalModuleLoad.call(this, request, parent, isMain);
    };

    const adminRoutes = require('../routes/adminRoutes');
    Module._load = originalModuleLoad;

    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRoutes);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    Module._load = originalModuleLoad;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

function tokenFor(subject = adminId) {
    return jwt.sign({ sub: subject }, jwtSecret, { algorithm: 'HS256' });
}

async function request(path, { method = 'GET', token = tokenFor(), body } = {}) {
    return fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {})
    });
}

test('requires authentication and the global admin role', async () => {
    const noToken = await request('/api/admin/users', { token: null });
    assert.equal(noToken.status, 401);

    appRole = 'customer';
    const forbidden = await request('/api/admin/users');
    const body = await forbidden.json();
    assert.equal(forbidden.status, 403);
    assert.match(body.message, /administrator/);
});

test('returns selected user fields without password hashes', async () => {
    appRole = 'admin';
    const response = await request('/api/admin/users');
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.count, 1);
    assert.equal(body.users[0].app_role, 'admin');
    assert.equal(Object.hasOwn(body.users[0], 'password_hash'), false);
});

test('returns overview and collections used by the admin dashboard', async () => {
    appRole = 'admin';
    const overviewResponse = await request('/api/admin/overview');
    const overview = await overviewResponse.json();
    assert.equal(overviewResponse.status, 200);
    assert.equal(overview.summary.totalUsers, 1);
    assert.equal(overview.summary.totalBusinesses, 1);
    assert.equal(overview.summary.pendingBusinesses, 1);
    assert.equal(overview.summary.totalBookings, 1);
    assert.equal(overview.summary.totalExperiences, 1);
    assert.equal(overview.summary.totalRevenue, null);
    assert.deepEqual(overview.revenueTrend, []);

    const businessesResponse = await request('/api/admin/businesses');
    const businesses = await businessesResponse.json();
    assert.equal(businessesResponse.status, 200);
    assert.equal(businesses.businesses[0].name, 'lovelogic Demo Restaurant');

    const experiencesResponse = await request('/api/admin/experiences');
    const experiences = await experiencesResponse.json();
    assert.equal(experiencesResponse.status, 200);
    assert.equal(experiences.experiences[0].name, 'Dinner for two');
    assert.equal(experiences.experiences[0].business_name, 'lovelogic Demo Restaurant');

    const membershipsResponse = await request('/api/admin/memberships');
    const memberships = await membershipsResponse.json();
    assert.equal(membershipsResponse.status, 200);
    assert.equal(memberships.memberships[0].full_name, 'Admin Example');
    assert.equal(memberships.memberships[0].business_name, 'lovelogic Demo Restaurant');
    assert.equal(memberships.memberships[0].role, 'manager');
});

test('returns booking operations fields without customer contact details', async () => {
    appRole = 'admin';
    const response = await request('/api/admin/bookings');
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.bookings[0].business_name, 'lovelogic Demo Restaurant');
    assert.equal(body.bookings[0].amount, 1500);
    assert.equal(Object.hasOwn(body.bookings[0], 'customer_email'), false);
    assert.equal(Object.hasOwn(body.bookings[0], 'customer_phone'), false);
});

test('validates moderation input and writes valid changes through the audit RPC', async () => {
    rpcCalls = [];
    const invalid = await request(`/api/admin/businesses/${businessId}/status`, {
        method: 'PATCH',
        body: { status: 'admin' }
    });
    assert.equal(invalid.status, 400);
    assert.equal(rpcCalls.length, 0);

    const updated = await request(`/api/admin/businesses/${businessId}/status`, {
        method: 'PATCH',
        body: { status: 'approved' }
    });
    const body = await updated.json();
    assert.equal(updated.status, 200);
    assert.equal(body.business.status, 'approved');
    assert.equal(rpcCalls[0].name, 'admin_update_business_status');
    assert.equal(rpcCalls[0].args.p_actor_id, adminId);
});

test('updates experience status and business membership role through audited RPCs', async () => {
    rpcCalls = [];
    const experienceResponse = await request(`/api/admin/experiences/${experienceId}/status`, {
        method: 'PATCH',
        body: { status: 'approved' }
    });
    const experienceBody = await experienceResponse.json();
    assert.equal(experienceResponse.status, 200);
    assert.equal(experienceBody.experience.id, experienceId);
    assert.equal(rpcCalls[0].name, 'admin_update_experience_status');

    const membershipResponse = await request(`/api/admin/businesses/${businessId}/members/${adminId}/role`, {
        method: 'PATCH',
        body: { role: 'staff' }
    });
    const membershipBody = await membershipResponse.json();
    assert.equal(membershipResponse.status, 200);
    assert.equal(membershipBody.membership.role, 'staff');
    assert.equal(rpcCalls[1].name, 'admin_update_business_member_role');
});

test('removes users and businesses through the admin-only RPCs', async () => {
    rpcCalls = [];
    rpcError = null;

    const userResponse = await request(`/api/admin/users/${customerId}`, { method: 'DELETE' });
    const userBody = await userResponse.json();
    assert.equal(userResponse.status, 200);
    assert.equal(userBody.success, true);
    assert.equal(rpcCalls[0].name, 'admin_remove_user');
    assert.equal(rpcCalls[0].args.p_actor_id, adminId);
    assert.equal(rpcCalls[0].args.p_user_id, customerId);

    const businessResponse = await request(`/api/admin/businesses/${businessId}`, { method: 'DELETE' });
    const businessBody = await businessResponse.json();
    assert.equal(businessResponse.status, 200);
    assert.equal(businessBody.success, true);
    assert.equal(rpcCalls[1].name, 'admin_remove_business');
    assert.equal(rpcCalls[1].args.p_actor_id, adminId);
    assert.equal(rpcCalls[1].args.p_business_id, businessId);
});

test('rejects invalid removal IDs and protects administrator accounts', async () => {
    rpcCalls = [];
    rpcError = null;

    const invalid = await request('/api/admin/users/not-a-uuid', { method: 'DELETE' });
    assert.equal(invalid.status, 400);
    assert.equal(rpcCalls.length, 0);

    rpcError = { code: 'P0001', message: 'Administrator accounts cannot be removed' };
    const protectedAdmin = await request(`/api/admin/users/${adminId}`, { method: 'DELETE' });
    const protectedBody = await protectedAdmin.json();
    assert.equal(protectedAdmin.status, 409);
    assert.match(protectedBody.message, /Administrator accounts cannot be removed/);
    rpcError = null;
});
