-- Role-based access control + multi-tenant partner accounts.
-- Adds the 'partner' platform role, an optional preferred business category for
-- partner accounts, and a helper to create the owner membership atomically.
-- Safe to re-run; it only repairs missing pieces.

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS app_role text NOT NULL DEFAULT 'customer';

DO $$
BEGIN
    -- Replace the earlier check (customer/admin) with the wider role set.
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'users_app_role_check'
          AND conrelid = 'public.users'::regclass
    ) THEN
        ALTER TABLE public.users DROP CONSTRAINT users_app_role_check;
    END IF;

    ALTER TABLE public.users
    ADD CONSTRAINT users_app_role_check
    CHECK (app_role IN ('customer', 'partner', 'admin'));
END
$$;

-- Partner accounts may record the kind of business they run. Customers ignore it.
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS business_category text;

-- Keep the existing business_members role set; this is the per-tenant RBAC layer.
CREATE TABLE IF NOT EXISTS public.business_members (
    user_id uuid NOT NULL REFERENCES public.users(id),
    business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('owner','manager','staff')),
    joined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, business_id)
);

-- Atomic: create a pending business and make its owner a member in one call.
CREATE OR REPLACE FUNCTION public.register_partner_business(
    p_owner_id uuid,
    p_name text,
    p_category text,
    p_description text DEFAULT NULL,
    p_city text DEFAULT NULL,
    p_address text DEFAULT NULL,
    p_contact_email text DEFAULT NULL,
    p_contact_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    new_business public.businesses;
BEGIN
    IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
        RAISE EXCEPTION 'Business name is required' USING ERRCODE = '22023';
    END IF;
    IF p_category IS NULL OR length(trim(p_category)) < 2 THEN
        RAISE EXCEPTION 'Business category is required' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.businesses (owner_id, name, category, description, city, address, contact_email, contact_phone, status)
    VALUES (
        p_owner_id,
        trim(p_name),
        trim(p_category),
        p_description,
        p_city,
        p_address,
        p_contact_email,
        p_contact_phone,
        'pending'
    )
    RETURNING * INTO new_business;

    INSERT INTO public.business_members (user_id, business_id, role)
    VALUES (p_owner_id, new_business.id, 'owner');

    RETURN to_jsonb(new_business);
END
$$;

REVOKE ALL ON FUNCTION public.register_partner_business(uuid,text,text,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_partner_business(uuid,text,text,text,text,text,text,text) TO service_role;

-- Existing businesses with an owner_id but no membership row are repaired here.
INSERT INTO public.business_members (user_id, business_id, role)
SELECT b.owner_id, b.id, 'owner'
FROM public.businesses AS b
WHERE b.owner_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM public.business_members AS m
      WHERE m.user_id = b.owner_id AND m.business_id = b.id
  )
ON CONFLICT DO NOTHING;
