import { apiRequest } from "./auth";

export function getPublicExperiences({
  search,
  category,
  city,
  maxPrice,
  limit = 24,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  if (city) params.set("city", city);
  if (maxPrice) params.set("maxPrice", String(maxPrice));
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return apiRequest(`/experiences?${params.toString()}`);
}

export async function getPublicExperience(id) {
  const result = await apiRequest(
    `/experiences/public/${encodeURIComponent(id)}`,
  );
  if (!result.experience) throw new Error("The experience was not found.");
  return result;
}

export function createExperience(token, payload) {
  return apiRequest("/experiences", { method: "POST", body: payload, token });
}

export async function getBusinessExperiences(token, businessId) {
  const result = await apiRequest(
    `/experiences/manage/${encodeURIComponent(businessId)}`,
    { token },
  );
  if (!Array.isArray(result.experiences)) {
    throw new Error("The backend returned an invalid experience list.");
  }
  return result.experiences;
}

export function updateExperience(token, experienceId, payload) {
  return apiRequest(`/experiences/manage/${encodeURIComponent(experienceId)}`, {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function saveAvailability(token, experienceId, slots) {
  return apiRequest(
    `/experiences/manage/${encodeURIComponent(experienceId)}/availability`,
    {
      method: "POST",
      body: { slots },
      token,
    },
  );
}

export async function getAvailability(token, experienceId) {
  const result = await apiRequest(
    `/experiences/manage/${encodeURIComponent(experienceId)}/availability`,
    { token },
  );
  if (!Array.isArray(result.slots)) {
    throw new Error("The backend returned an invalid availability list.");
  }
  return result.slots;
}
