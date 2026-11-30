/**
 * Applies sql/partner_rbac.sql to the connected Supabase project via the
 * management-free route: a temporary rpc is not available, so this uses the
 * Supabase SQL endpoint only when SUPABASE_ACCESS_TOKEN-style access is not
 * needed — i.e. it executes the migration statement-by-statement through the
 * service-role REST "rpc" is impossible without a function. Instead this
 * script prints the SQL for manual application OR, when the project has the
 * optional `exec_sql` helper, applies it. Default behaviour: verify only.
 *
 * Usage:
 *   node scripts/apply-partner-rbac.js        # verify what's missing
 *   node scripts/apply-partner-rbac.js --fix  # attempt to apply via pg connection string if provided
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
let Client = null;
try { Client = require("pg").Client; } catch { /* --fix mode needs: npm i pg --no-save */ }

const supabase = require("../config/supabase");

async function check() {
  const checks = {};
  const a = await supabase
    .from("users")
    .select("app_role, business_category")
    .limit(1);
  checks.business_category = !a.error;
  if (a.error && a.error.code !== "42703") throw a.error;
  const b = await supabase.from("users").select("app_role").limit(1);
  checks.app_role = !b.error;
  const f = await supabase.rpc("register_partner_business", {});
  checks.register_partner_business = !(f.error && f.error.code === "PGRST202");
  return checks;
}

async function main() {
  const checks = await check();
  console.log("Migration status:", JSON.stringify(checks));
  if (Object.values(checks).every(Boolean)) {
    console.log("All partner RBAC pieces are installed. Nothing to do.");
    return;
  }

  const conn = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
  if (!conn || !process.argv.includes("--fix")) {
    console.log("\nTo fix, either:");
    console.log(
      "1) Paste Backend/sql/partner_rbac.sql into the Supabase Dashboard SQL Editor and run it, OR",
    );
    console.log(
      "2) Set SUPABASE_DB_URL (Postgres connection string) in .env and run: node scripts/apply-partner-rbac.js --fix",
    );
    process.exit(2);
  }

  if (!Client) {
    console.log("Install the one-off helper first: npm i pg --no-save");
    process.exit(4);
  }
  const client = new Client({
    connectionString: conn,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  const sql = fs.readFileSync(
    path.join(__dirname, "..", "sql", "partner_rbac.sql"),
    "utf8",
  );
  await client.query(sql);
  await client.end();

  const after = await check();
  console.log("After fix:", JSON.stringify(after));
  if (Object.values(after).every(Boolean))
    console.log("Migration applied successfully.");
  else {
    console.log("Some pieces are still missing — apply the SQL manually.");
    process.exit(3);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
