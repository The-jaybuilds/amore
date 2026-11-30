import { apiRequest } from './auth'

export async function getMyBusinesses(token) {
  const result = await apiRequest('/businesses/my', { token })

  if (!Array.isArray(result.businesses)) {
    throw new Error('The backend returned an invalid business list.')
  }

  return result.businesses
}

export function registerBusiness(token, payload) {
  return apiRequest('/businesses', { method: 'POST', body: payload, token })
}

export function getBusinessProfile(token, businessId) {
  return apiRequest(`/businesses/${encodeURIComponent(businessId)}`, { token })
}

export function updateBusinessProfile(token, businessId, payload) {
  return apiRequest(`/businesses/${encodeURIComponent(businessId)}`, {
    method: 'PATCH',
    body: payload,
    token,
  })
}
