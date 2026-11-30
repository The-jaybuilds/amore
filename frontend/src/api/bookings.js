
import { apiRequest } from "./auth";

// Public remaining-seat counts per slot for one experience.
export async function getSlotSeats(experienceId) {
  const result = await apiRequest(
    `/bookings/seats/${encodeURIComponent(experienceId)}`,
  );
  if (!Array.isArray(result.slots)) {
    throw new Error("The backend returned an invalid seat list.");
  }
  return result.slots;
}

// Create a booking (requires authentication).
export function createBooking(token, payload) {
  return apiRequest("/bookings", { method: "POST", body: payload, token });
}

// Customer's own bookings.
export async function getMyBookings(token) {
  const result = await apiRequest("/bookings/my", { token });
  if (!Array.isArray(result.bookings)) {
    throw new Error("The backend returned an invalid booking list.");
  }
  return result.bookings;
}

// Partner view: marketplace bookings for one business (membership verified server-side).
export async function getBusinessBookings(token, businessId) {
  const result = await apiRequest(
    `/bookings/business/${encodeURIComponent(businessId)}`,
    { token },
  );
  if (!Array.isArray(result.bookings)) {
    throw new Error("The backend returned an invalid booking list.");
  }
  return result.bookings;
}
