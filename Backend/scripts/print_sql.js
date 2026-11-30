


const { Client } = require("pg");
require("dotenv").config();

// Uses Supabase's Postgres REST layer through the pooler? No — pg needs a direct
// connection string which is not in .env. Instead, run statements via the
// management is unavailable; so this script just prints the SQL file content
// for the user to paste in the Supabase SQL editor.
const fs = require("fs");
const path = require("path");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/print_sql.js <sql-file>");
  process.exit(1);
}
const content = fs.readFileSync(
  path.join(__dirname, "..", "sql", file),
  "utf8",
);
console.log(content);
