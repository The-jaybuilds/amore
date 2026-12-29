-- Admin-only permanent removal of users and businesses with their dependent
-- marketplace data. Run after admin_access.sql and marketplace_core.sql.

CREATE OR REPLACE FUNCTION public.admin_remove_business(
    p_actor_id uuid,
    p_business_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_business_name text;
    v_deleted_bookings integer;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.users AS actor
        WHERE actor.id = p_actor_id
          AND actor.app_role = 'admin'
    ) THEN
        RAISE EXCEPTION 'Administrator access is required' USING ERRCODE = '42501';
    END IF;

    SELECT business.name
    INTO v_business_name
    FROM public.businesses AS business
    WHERE business.id = p_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Business not found' USING ERRCODE = 'P0002';
    END IF;

    DELETE FROM public.marketplace_bookings AS booking
    WHERE booking.business_id = p_business_id;
    GET DIAGNOSTICS v_deleted_bookings = ROW_COUNT;

    DELETE FROM public.businesses AS business
    WHERE business.id = p_business_id;

    INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
    VALUES (
        p_actor_id,
        'business.deleted',
        'business',
        p_business_id::text,
        jsonb_build_object(
            'name', v_business_name,
            'deleted_bookings', v_deleted_bookings
        )
    );

    RETURN jsonb_build_object(
        'id', p_business_id,
        'deleted_bookings', v_deleted_bookings
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_user(
    p_actor_id uuid,
    p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_target_role text;
    v_deleted_businesses integer;
    v_deleted_bookings integer;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.users AS actor
        WHERE actor.id = p_actor_id
          AND actor.app_role = 'admin'
    ) THEN
        RAISE EXCEPTION 'Administrator access is required' USING ERRCODE = '42501';
    END IF;

    SELECT target.app_role
    INTO v_target_role
    FROM public.users AS target
    WHERE target.id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_target_role = 'admin' THEN
        RAISE EXCEPTION 'Administrator accounts cannot be removed' USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM public.marketplace_bookings AS booking
    WHERE booking.user_id = p_user_id
       OR booking.business_id IN (
            SELECT business.id
            FROM public.businesses AS business
            WHERE business.owner_id = p_user_id
               OR EXISTS (
                    SELECT 1
                    FROM public.business_members AS membership
                    WHERE membership.business_id = business.id
                      AND membership.user_id = p_user_id
                      AND membership.role = 'owner'
               )
       );
    GET DIAGNOSTICS v_deleted_bookings = ROW_COUNT;

    DELETE FROM public.businesses AS business
    WHERE business.owner_id = p_user_id
       OR EXISTS (
            SELECT 1
            FROM public.business_members AS membership
            WHERE membership.business_id = business.id
              AND membership.user_id = p_user_id
              AND membership.role = 'owner'
       );
    GET DIAGNOSTICS v_deleted_businesses = ROW_COUNT;

    DELETE FROM public.business_members AS membership
    WHERE membership.user_id = p_user_id;

    DELETE FROM public.users AS target
    WHERE target.id = p_user_id;

    INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
    VALUES (
        p_actor_id,
        'user.deleted',
        'user',
        p_user_id::text,
        jsonb_build_object(
            'deleted_businesses', v_deleted_businesses,
            'deleted_bookings', v_deleted_bookings
        )
    );

    RETURN jsonb_build_object(
        'id', p_user_id,
        'deleted_businesses', v_deleted_businesses,
        'deleted_bookings', v_deleted_bookings
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_remove_business(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_remove_user(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_business(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_remove_user(uuid, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
