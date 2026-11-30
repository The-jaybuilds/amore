-- Global platform role. Business membership roles remain in business_members.role.
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS app_role text NOT NULL DEFAULT 'customer';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_app_role_check'
          AND conrelid = 'public.users'::regclass
    ) THEN
        ALTER TABLE public.users
        ADD CONSTRAINT users_app_role_check
        CHECK (app_role IN ('customer', 'admin'));
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id uuid NOT NULL REFERENCES public.users(id),
    action text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_audit_logs TO service_role;

CREATE OR REPLACE FUNCTION public.admin_update_business_status(
    p_actor_id uuid,
    p_business_id uuid,
    p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    old_status text;
BEGIN
    SELECT business.status INTO old_status
    FROM public.businesses AS business
    WHERE business.id = p_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Business not found' USING ERRCODE = 'P0002';
    END IF;
    IF p_status IS NULL OR p_status NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Invalid business status' USING ERRCODE = '22023';
    END IF;

    UPDATE public.businesses AS business
    SET status = p_status
    WHERE business.id = p_business_id;

    INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
    VALUES (p_actor_id, 'business.status_changed', 'business', p_business_id::text,
            jsonb_build_object('from', old_status, 'to', p_status));

    RETURN jsonb_build_object('id', p_business_id, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_experience_status(
    p_actor_id uuid,
    p_experience_id uuid,
    p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    old_status text;
BEGIN
    SELECT experience.status INTO old_status
    FROM public.experiences AS experience
    WHERE experience.id = p_experience_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Experience not found' USING ERRCODE = 'P0002';
    END IF;
    IF p_status IS NULL OR p_status NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Invalid experience status' USING ERRCODE = '22023';
    END IF;

    UPDATE public.experiences AS experience
    SET status = p_status
    WHERE experience.id = p_experience_id;

    INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
    VALUES (p_actor_id, 'experience.status_changed', 'experience', p_experience_id::text,
            jsonb_build_object('from', old_status, 'to', p_status));

    RETURN jsonb_build_object('id', p_experience_id, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_business_member_role(
    p_actor_id uuid,
    p_business_id uuid,
    p_user_id uuid,
    p_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    old_role text;
    other_owner_count integer;
BEGIN
    PERFORM membership.user_id
    FROM public.business_members AS membership
    WHERE membership.business_id = p_business_id
    ORDER BY membership.user_id
    FOR UPDATE;

    SELECT membership.role INTO old_role
    FROM public.business_members AS membership
    WHERE membership.business_id = p_business_id
      AND membership.user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Business membership not found' USING ERRCODE = 'P0002';
    END IF;
    IF p_role IS NULL OR p_role NOT IN ('owner', 'manager', 'staff') THEN
        RAISE EXCEPTION 'Invalid business role' USING ERRCODE = '22023';
    END IF;

    IF old_role = 'owner' AND p_role <> 'owner' THEN
        SELECT count(*) INTO other_owner_count
        FROM public.business_members AS membership
        WHERE membership.business_id = p_business_id
          AND membership.role = 'owner'
          AND membership.user_id <> p_user_id;

        IF other_owner_count = 0 THEN
            RAISE EXCEPTION 'A business must retain at least one owner' USING ERRCODE = '23514';
        END IF;
    END IF;

    UPDATE public.business_members AS membership
    SET role = p_role
    WHERE membership.business_id = p_business_id
      AND membership.user_id = p_user_id;

    INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
    VALUES (p_actor_id, 'business_member.role_changed', 'business_member',
            p_business_id::text || ':' || p_user_id::text,
            jsonb_build_object('from', old_role, 'to', p_role));

    RETURN jsonb_build_object('business_id', p_business_id, 'user_id', p_user_id, 'role', p_role);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_business_status(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_experience_status(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_business_member_role(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_business_status(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_experience_status(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_business_member_role(uuid, uuid, uuid, text) TO service_role;

-- Provision a platform admin manually after verifying the account:
-- UPDATE public.users SET app_role = 'admin' WHERE email = 'verified-admin@example.com';
