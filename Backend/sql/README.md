# SQL scripts

These scripts prepare Supabase tables, roles, and database functions used by
the backend. Review and run the relevant script in the Supabase SQL Editor
before enabling the feature that depends on it.

- `marketplace_core.sql` — creates the marketplace tables, public experience
  listing function, partner experience/availability functions, and demo
  experience rows. It includes a compatibility step for an older `title`
  column and adds the `city`, `location`, `image_url`, and `updated_at` fields
  expected by the current backend. It adds `owner_id` and contact columns if
  missing, copying existing business owners from `created_by`. New businesses
  populate both owner fields when the legacy column exists. It preserves both `active` and
  `inactive` legacy statuses while allowing `approved`. Marketplace booking
  data uses `marketplace_availability` and `marketplace_bookings`, separate
  from any older `experience_availability` or `bookings` tables.
- `customer_booking.sql` — creates the customer booking and seat-count
  functions. Customers can book only within a slot's `online_capacity`;
  pending and confirmed bookings both reserve those online seats.
- `user_itineraries.sql` — creates the per-user itinerary table, stores the
  itinerary as JSON, and enables row-level security.
- `user_saved_experiences.sql` — creates the per-user saved-experience table
  with one row per user/experience pair, and enables row-level security.
- `admin_access.sql` — adds the global `app_role`, creates protected admin
  audit logging, and defines database functions for audited business status,
  experience status, and business membership-role changes. This migration is
  required before deploying the admin API; setup and admin provisioning steps
  are in the [backend README](../README.md#platform-admin-api).

These SQL files are database setup scripts, not application code. Keep the
database schema and the tables/fields queried by the controllers in sync.

## Marketplace availability and booking setup

Run these scripts in the Supabase project configured for the backend. Do not
paste Supabase keys into SQL Editor queries, screenshots, or chat. Back up
important production data before changing its schema.

1. In Supabase, open **SQL Editor** and confirm the selected project is the
   same project used by the backend's `SUPABASE_URL`.
2. Open `marketplace_core.sql`, run the entire file, and check the SQL Editor
   output. This creates `public.marketplace_availability` and
   `public.partner_upsert_availability(...)`, which the Partner Portal needs
   to save slots. It also creates `public.marketplace_bookings` for this
   application's booking flow and supports the customer listing API.
   Existing rows are not deleted. The script can rename `experiences.title`
   to `experiences.name` only when `name` is absent, and adds the compatibility
   columns used by this application. It preserves any legacy `bookings` and
   `experience_availability` tables unchanged.
3. Only after step 2 succeeds, run the entire `customer_booking.sql` file.
   This installs `public.create_customer_booking(...)` and
   `public.public_slot_seats(...)`. The functions are executable by
   `service_role`; the backend calls them using its server-side Supabase
   client. Do not call them directly from browser code or expose the service
   role key.
4. Verify the objects in SQL Editor:

   ```sql
   SELECT
     to_regclass('public.marketplace_availability') AS availability_table,
     to_regclass('public.marketplace_bookings') AS bookings_table,
     to_regprocedure('public.partner_upsert_availability(uuid,uuid,jsonb)') AS partner_availability_function,
     to_regprocedure('public.create_customer_booking(uuid,uuid,date,text,integer,numeric)') AS customer_booking_function,
     to_regprocedure('public.public_slot_seats(uuid)') AS slot_seats_function;
   ```

   All five result values should be non-`NULL`. If a script errors, stop and
   resolve that error before using the portal; `CREATE TABLE IF NOT EXISTS`
   does not automatically repair every possible difference in an existing
   table schema.
5. In the Partner Portal, open the approved business and experience, select
   **Availability**, add future date/time slots, and set both total and online
   capacity. Online capacity must be between zero and total capacity.
6. Confirm the business and experience are approved, then check the customer
   experience page. It displays remaining online seats. Sign in to submit a
   booking; the booking is created with `pending` status.

The existing legacy `experience_availability` rows are not automatically
copied into `marketplace_availability`. Add slots for marketplace experiences
in the Partner Portal after applying the migration. The existing legacy
`bookings` table is also left untouched; the admin marketplace bookings list
reads from `marketplace_bookings`.

Pending and confirmed bookings reserve online seats. Cancelled and completed
bookings do not. The current backend does not yet provide partner confirmation,
customer cancellation, reservation expiry, or payment/deposit processing.
Pending reservations therefore do not expire automatically; this setup is not
a complete paid production booking service.
