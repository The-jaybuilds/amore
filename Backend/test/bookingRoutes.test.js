const assert = require("node:assert/strict");
const http = require("node:http");
const Module = require("node:module");
const { after, before, test } = require("node:test");
const express = require("express");

const originalModuleLoad = Module._load;
let server;
let baseUrl;

const supabaseStub = {
  async rpc() {
    return {
      data: null,
      error: { code: "PGRST202", message: "Function not found in schema cache" },
    };
  },
};

before(async () => {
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
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("reports missing marketplace booking SQL instead of returning empty availability", async () => {
  const response = await fetch(
    `${baseUrl}/api/bookings/seats/ca32944b-0fb5-4aa9-8816-90862cb3dc3f`,
  );
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.success, false);
  assert.match(body.message, /SQL is not installed/);
});
