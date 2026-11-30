-- Customer booking and public seat-count functions for the marketplace tables.
-- Run after marketplace_core.sql. Customer writes must go through the backend,
-- which calls these functions with the authenticated user's ID.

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

CREATE INDEX IF NOT EXISTS marketplace_availability_experience_idx
    ON public.marketplace_availability (experience_id, available_date);

CREATE OR REPLACE FUNCTION public.create_customer_booking(
    p_actor_id uuid,
    p_experience_id uuid,
    p_booking_date date,
    p_time_slot text,
    p_guests integer,
    p_amount numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_slot public.marketplace_availability;
    v_booked bigint;
    v_business_id uuid;
    v_price numeric;
    v_remaining integer;
    v_booking public.marketplace_bookings;
BEGIN
    IF p_actor_id IS NULL OR p_experience_id IS NULL THEN
        RAISE EXCEPTION 'A customer and experience are required' USING ERRCODE = '22023';
    END IF;
    IF p_guests IS NULL OR p_guests < 1 THEN
        RAISE EXCEPTION 'Guests must be at least 1' USING ERRCODE = '22023';
    END IF;
    IF p_booking_date IS NULL OR p_booking_date < CURRENT_DATE THEN
        RAISE EXCEPTION 'Booking date must be today or in the future' USING ERRCODE = '22023';
    END IF;
    IF NULLIF(trim(p_time_slot), '') IS NULL THEN
        RAISE EXCEPTION 'A booking time is required' USING ERRCODE = '22023';
    END IF;

    SELECT experience.business_id, experience.price
    INTO v_business_id, v_price
    FROM public.experiences AS experience
    JOIN public.businesses AS business ON business.id = experience.business_id
    WHERE experience.id = p_experience_id
      AND experience.status = 'approved'
      AND business.status = 'approved';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Experience not found or not bookable' USING ERRCODE = 'P0002';
    END IF;

    -- Locking the slot serializes bookings for this date/time.
    SELECT availability.*
    INTO v_slot
    FROM public.marketplace_availability AS availability
    WHERE availability.experience_id = p_experience_id
      AND availability.available_date = p_booking_date
      AND availability.time_slot = trim(p_time_slot)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No availability slot for that date and time' USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(sum(booking.guests), 0)
    INTO v_booked
    FROM public.marketplace_bookings AS booking
    WHERE booking.experience_id = p_experience_id
      AND booking.booking_date = p_booking_date
      AND booking.time_slot = trim(p_time_slot)
      AND booking.status IN ('pending', 'confirmed');

    v_remaining := GREATEST(v_slot.online_capacity - v_booked, 0);
    IF p_guests > v_remaining THEN
        RAISE EXCEPTION 'Only % online seats remain for that date and time', v_remaining
            USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.marketplace_bookings
        (user_id, business_id, experience_id, booking_date, time_slot, guests, amount, status)
    VALUES
        (p_actor_id, v_business_id, p_experience_id, p_booking_date, trim(p_time_slot),
         p_guests, COALESCE(p_amount, v_price * p_guests), 'pending')
    RETURNING * INTO v_booking;

    RETURN to_jsonb(v_booking);
END;
$$;

CREATE OR REPLACE FUNCTION public.public_slot_seats(p_experience_id uuid)
RETURNS TABLE (
    id uuid,
    available_date date,
    time_slot text,
    seats_remaining integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT availability.id,
           availability.available_date,
           availability.time_slot,
           GREATEST(
               availability.online_capacity::bigint - COALESCE(booked.guests, 0),
               0
           )::integer AS seats_remaining
    FROM public.marketplace_availability AS availability
    LEFT JOIN (
        SELECT booking.booking_date,
               booking.time_slot,
               sum(booking.guests) AS guests
        FROM public.marketplace_bookings AS booking
        WHERE booking.experience_id = p_experience_id
          AND booking.status IN ('pending', 'confirmed')
        GROUP BY booking.booking_date, booking.time_slot
    ) AS booked
      ON booked.booking_date = availability.available_date
     AND booked.time_slot = availability.time_slot
    WHERE availability.experience_id = p_experience_id
      AND availability.available_date >= CURRENT_DATE
      AND EXISTS (
          SELECT 1
          FROM public.experiences AS experience
          JOIN public.businesses AS business ON business.id = experience.business_id
          WHERE experience.id = p_experience_id
            AND experience.status = 'approved'
            AND business.status = 'approved'
      )
    ORDER BY availability.available_date, availability.time_slot;
$$;

-- These SECURITY DEFINER functions are called by the trusted backend client.
REVOKE ALL ON FUNCTION public.create_customer_booking(uuid, uuid, date, text, integer, numeric)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_customer_booking(uuid, uuid, date, text, integer, numeric)
    TO service_role;

REVOKE ALL ON FUNCTION public.public_slot_seats(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_slot_seats(uuid)
    TO service_role;

NOTIFY pgrst, 'reload schema';
