import { apiRequest } from './auth'

async function getCollection(token, path, key) {
  const result = await apiRequest(path, { token })
  if (!Array.isArray(result[key])) {
    throw new Error(`The admin API returned an invalid ${key} list.`)
  }
  return result[key]
}

export async function getAdminOverview(token) {
  const result = await apiRequest('/admin/overview', { token })
  if (!result.summary || typeof result.summary !== 'object') {
    throw new Error('The admin API returned an invalid overview.')
  }
  return result
}

export function getAdminUsers(token) {
  return getCollection(token, '/admin/users', 'users')
}

export function getAdminBusinesses(token) {
  return getCollection(token, '/admin/businesses', 'businesses')
}

export function updateAdminBusinessStatus(token, businessId, status) {
  return apiRequest(`/admin/businesses/${encodeURIComponent(businessId)}/status`, {
    method: 'PATCH',
    body: { status },
    token,
  })
}

export function getAdminBookings(token) {
  return getCollection(token, '/admin/bookings', 'bookings')
}

export function getAdminExperiences(token) {
  return getCollection(token, '/admin/experiences', 'experiences')
}

export function updateAdminExperienceStatus(token, experienceId, status) {
  return apiRequest(`/admin/experiences/${encodeURIComponent(experienceId)}/status`, {
    method: 'PATCH',
    body: { status },
    token,
  })
}

export function getAdminMemberships(token) {
  return getCollection(token, '/admin/memberships', 'memberships')
}

export function updateAdminMembershipRole(token, businessId, userId, role) {
  return apiRequest(
    `/admin/businesses/${encodeURIComponent(businessId)}/members/${encodeURIComponent(userId)}/role`,
    { method: 'PATCH', body: { role }, token },
  )
}
