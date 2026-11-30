-- Experience marketplace core tables.
-- Safe to re-run for the schema defined below. IF NOT EXISTS does not repair
-- arbitrary differences in an existing table; review errors before proceeding.
-- Booking/availability use marketplace_* tables to avoid altering legacy tables.

CREATE TABLE IF NOT EXISTS public.businesses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid REFERENCES public.users(id),
    name text NOT NULL,
    category text NOT NULL,
    description text,
    city text,
    address text,
    contact_email text,
    contact_phone text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.businesses
    ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES public.users(id),
    ADD COLUMN IF NOT EXISTS contact_email text,
    ADD COLUMN IF NOT EXISTS contact_phone text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Preserve the owner stored by the earlier created_by-based business schema.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'businesses' AND column_name = 'created_by'
    ) THEN
        EXECUTE 'UPDATE public.businesses AS business
                 SET owner_id = business.created_by
                 WHERE business.owner_id IS NULL
                   AND EXISTS (
                       SELECT 1 FROM public.users AS app_user
                       WHERE app_user.id = business.created_by
                   )';
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.business_members (
    user_id uuid NOT NULL REFERENCES public.users(id),
    business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('owner','manager','staff')),
    joined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, business_id)
);

CREATE TABLE IF NOT EXISTS public.experiences (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name text NOT NULL,
    category text NOT NULL,
    description text,
    price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
    city text,
    location text,
    image_url text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','inactive')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Upgrade the earlier title-based table without losing its existing values.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'experiences' AND column_name = 'title'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'experiences' AND column_name = 'name'
    ) THEN
        ALTER TABLE public.experiences RENAME COLUMN title TO name;
    ELSIF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'experiences' AND column_name = 'name'
    ) THEN
        RAISE EXCEPTION 'public.experiences needs a name or title column; inspect the table before migrating.';
    END IF;
END
$$;

ALTER TABLE public.experiences
    ADD COLUMN IF NOT EXISTS city text,
    ADD COLUMN IF NOT EXISTS location text,
    ADD COLUMN IF NOT EXISTS image_url text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Retain statuses used by older deployments while allowing moderation statuses.
ALTER TABLE public.experiences
    DROP CONSTRAINT IF EXISTS experiences_status_check;
ALTER TABLE public.experiences
    ADD CONSTRAINT experiences_status_check
    CHECK (status IN ('pending','approved','rejected','inactive','active'));

CREATE TABLE IF NOT EXISTS public.marketplace_availability (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    experience_id uuid NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
    available_date date NOT NULL,
    time_slot text NOT NULL,
    total_capacity integer NOT NULL CHECK (total_capacity > 0),
    online_capacity integer NOT NULL CHECK (online_capacity >= 0),
    CONSTRAINT marketplace_availability_capacity_check CHECK (online_capacity <= total_capacity),
    CONSTRAINT marketplace_availability_slot_unique UNIQUE (experience_id, available_date, time_slot)
);

CREATE TABLE IF NOT EXISTS public.marketplace_bookings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id),
    business_id uuid NOT NULL REFERENCES public.businesses(id),
    experience_id uuid REFERENCES public.experiences(id),
    booking_date date NOT NULL,
    time_slot text NOT NULL,
    guests integer NOT NULL CHECK (guests > 0),
    amount numeric NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','completed')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS experiences_business_idx ON public.experiences (business_id);
CREATE INDEX IF NOT EXISTS experiences_status_idx ON public.experiences (status);
CREATE INDEX IF NOT EXISTS marketplace_availability_experience_idx
    ON public.marketplace_availability (experience_id, available_date);
CREATE INDEX IF NOT EXISTS marketplace_bookings_business_idx
    ON public.marketplace_bookings (business_id);

-- Public discovery must only ever see approved businesses with approved experiences.
CREATE OR REPLACE FUNCTION public.list_public_experiences(
    p_search text DEFAULT NULL,
    p_category text DEFAULT NULL,
    p_city text DEFAULT NULL,
    p_min_price numeric DEFAULT NULL,
    p_max_price numeric DEFAULT NULL,
    p_limit integer DEFAULT 24,
    p_offset integer DEFAULT 0
)
RETURNS TABLE (
    id uuid,
    business_id uuid,
    business_name text,
    name text,
    category text,
    description text,
    price numeric,
    location text,
    image_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT e.id, e.business_id, b.name AS business_name,
           e.name, e.category, e.description, e.price,
           COALESCE(e.location, e.city), e.image_url
    FROM public.experiences AS e
    JOIN public.businesses AS b ON b.id = e.business_id
    WHERE e.status = 'approved'
      AND b.status = 'approved'
      AND (p_search IS NULL OR e.name ILIKE '%' || p_search || '%' OR e.description ILIKE '%' || p_search || '%')
      AND (p_category IS NULL OR e.category = p_category)
      AND (p_city IS NULL OR COALESCE(e.location, e.city) ILIKE '%' || p_city || '%')
      AND (p_min_price IS NULL OR e.price >= p_min_price)
      AND (p_max_price IS NULL OR e.price <= p_max_price)
    ORDER BY e.created_at DESC
    LIMIT LEAST(GREATEST(p_limit, 1), 50)
    OFFSET GREATEST(p_offset, 0)
$$;

-- Partner experience management functions (membership verified in controller).
CREATE OR REPLACE FUNCTION public.partner_upsert_experience(
    p_actor_id uuid,
    p_business_id uuid,
    p_experience_id uuid,
    p_name text,
    p_category text,
    p_description text,
    p_price numeric,
    p_location text,
    p_image_url text,
    p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    membership_role text;
    business_city text;
    experience_city text;
    inserted public.experiences;
BEGIN
    SELECT membership.role, business.city INTO membership_role, business_city
    FROM public.business_members AS membership
    JOIN public.businesses AS business ON business.id = membership.business_id
    WHERE membership.user_id = p_actor_id
      AND membership.business_id = p_business_id;

    IF NOT FOUND OR membership_role NOT IN ('owner','manager') THEN
        RAISE EXCEPTION 'Not authorized to manage experiences for this business' USING ERRCODE = '42501';
    END IF;

    experience_city := COALESCE(NULLIF(trim(p_location), ''), NULLIF(trim(business_city), ''));

    IF p_experience_id IS NULL THEN
        INSERT INTO public.experiences
            (business_id, name, category, description, price, city, location, image_url, status)
        VALUES
            (p_business_id, p_name, p_category, p_description, p_price, experience_city,
             NULLIF(trim(p_location), ''), p_image_url, COALESCE(p_status,'pending'))
        RETURNING * INTO inserted;
    ELSE
        UPDATE public.experiences
        SET name = p_name, category = p_category, description = p_description,
            price = p_price,
            city = COALESCE(experience_city, city),
            location = COALESCE(NULLIF(trim(p_location), ''), location),
            image_url = p_image_url,
            status = COALESCE(p_status, status), updated_at = now()
        WHERE id = p_experience_id AND business_id = p_business_id
        RETURNING * INTO inserted;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Experience not found for this business' USING ERRCODE = 'P0002';
        END IF;
    END IF;

    RETURN to_jsonb(inserted);
END;
$$;

CREATE OR REPLACE FUNCTION public.partner_upsert_availability(
    p_actor_id uuid,
    p_experience_id uuid,
    p_slots jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    membership_role text;
    exp uuid;
    slot jsonb;
    slot_total integer;
    slot_online integer;
    upserted integer := 0;
BEGIN
    IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' THEN
        RAISE EXCEPTION 'Availability slots must be a JSON array' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_slots) = 0 THEN
        RAISE EXCEPTION 'At least one availability slot is required' USING ERRCODE = '22023';
    END IF;

    SELECT business_id INTO exp FROM public.experiences WHERE id = p_experience_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Experience not found' USING ERRCODE = 'P0002';
    END IF;

    SELECT membership.role INTO membership_role
    FROM public.business_members AS membership
    WHERE membership.user_id = p_actor_id
      AND membership.business_id = exp;

    IF NOT FOUND OR membership_role NOT IN ('owner','manager') THEN
        RAISE EXCEPTION 'Not authorized to manage availability for this business' USING ERRCODE = '42501';
    END IF;

    FOR slot IN SELECT * FROM jsonb_array_elements(p_slots) LOOP
        IF NULLIF(trim(slot->>'date'), '') IS NULL
            OR NULLIF(trim(slot->>'time'), '') IS NULL
            OR NULLIF(trim(slot->>'total'), '') IS NULL
            OR NULLIF(trim(slot->>'online'), '') IS NULL THEN
            RAISE EXCEPTION 'Each slot needs date, time, total capacity, and online capacity'
                USING ERRCODE = '22023';
        END IF;

        slot_total := (slot->>'total')::integer;
        slot_online := (slot->>'online')::integer;
        IF slot_total < 1 OR slot_online < 0 OR slot_online > slot_total THEN
            RAISE EXCEPTION 'Slot capacities must satisfy total >= 1 and 0 <= online <= total'
                USING ERRCODE = '22023';
        END IF;

        INSERT INTO public.marketplace_availability
            (experience_id, available_date, time_slot, total_capacity, online_capacity)
        VALUES (
            p_experience_id,
            (slot->>'date')::date,
            trim(slot->>'time'),
            slot_total,
            slot_online
        )
        ON CONFLICT (experience_id, available_date, time_slot)
        DO UPDATE SET
            total_capacity = EXCLUDED.total_capacity,
            online_capacity = EXCLUDED.online_capacity;
        upserted := upserted + 1;
    END LOOP;

    RETURN upserted;
END;
$$;

REVOKE ALL ON FUNCTION public.list_public_experiences(text,text,text,numeric,numeric,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_experiences(text,text,text,numeric,numeric,integer,integer) TO service_role;
REVOKE ALL ON FUNCTION public.partner_upsert_experience(uuid,uuid,uuid,text,text,text,numeric,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_upsert_experience(uuid,uuid,uuid,text,text,text,numeric,text,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.partner_upsert_availability(uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_upsert_availability(uuid,uuid,jsonb) TO service_role;

-- Business registration helper: creates business + owner membership in one transaction.
CREATE OR REPLACE FUNCTION public.register_business(
    p_owner_id uuid,
    p_name text,
    p_category text,
    p_description text,
    p_city text,
    p_address text,
    p_contact_email text,
    p_contact_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    created public.businesses;
BEGIN
    IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
        RAISE EXCEPTION 'Business name is required' USING ERRCODE = '22023';
    END IF;
    IF p_category IS NULL OR length(trim(p_category)) < 2 THEN
        RAISE EXCEPTION 'Business category is required' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'businesses' AND column_name = 'created_by'
    ) THEN
        EXECUTE 'INSERT INTO public.businesses
            (owner_id, created_by, name, category, description, city, address, contact_email, contact_phone, status)
            VALUES ($1, $1, $2, $3, $4, $5, $6, $7, $8, ''pending'')
            RETURNING *'
        INTO created
        USING p_owner_id, trim(p_name), trim(p_category), p_description,
              p_city, p_address, p_contact_email, p_contact_phone;
    ELSE
        INSERT INTO public.businesses
            (owner_id, name, category, description, city, address, contact_email, contact_phone, status)
        VALUES
            (p_owner_id, trim(p_name), trim(p_category), p_description, p_city,
             p_address, p_contact_email, p_contact_phone, 'pending')
        RETURNING * INTO created;
    END IF;

    INSERT INTO public.business_members (user_id, business_id, role)
    VALUES (p_owner_id, created.id, 'owner');

    RETURN to_jsonb(created);
END;
$$;

REVOKE ALL ON FUNCTION public.register_business(uuid,text,text,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_business(uuid,text,text,text,text,text,text,text) TO service_role;

-- Seed the demo business experiences so discovery shows real rows.
-- The demo business must exist: ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20
INSERT INTO public.experiences
    (business_id, name, category, description, price, city, location, image_url, status)
SELECT 'ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20', item.name, item.category,
       item.description, item.price, item.location, item.location, item.image_url, 'approved'
FROM (VALUES
  ('Candlelight Dinner for Two', 'Restaurants', 'Handmade pasta, slow service and a corner table made for talking.', 1800.00, 'Bandra West, Mumbai', 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1100&q=85'),
  ('Rooftop Dinner Under the Sky', 'Restaurants', 'A table above the city with a menu worth lingering over.', 2200.00, 'Bandra West, Mumbai', 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1100&q=85')
) AS item(name, category, description, price, location, image_url)
WHERE EXISTS (SELECT 1 FROM public.businesses WHERE id = 'ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20')
  AND NOT EXISTS (
    SELECT 1 FROM public.experiences
    WHERE business_id = 'ad7f7bb3-5b8e-433e-8dc8-f10297bf1f20' AND name = item.name
  );
