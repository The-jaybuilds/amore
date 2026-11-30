import { apiRequest } from './auth'

export function createBookingRule(token, rule) {
  return apiRequest('/booking-rules', { method: 'POST', body: rule, token })
}

export function approveBookingRule(token, ruleId) {
  return apiRequest(`/booking-rules/${encodeURIComponent(ruleId)}/approve`, {
    method: 'PATCH',
    token,
  })
}

export async function getBookingRules(token, businessId) {
  const result = await apiRequest(`/booking-rules/${encodeURIComponent(businessId)}`, { token })

  if (!Array.isArray(result.rules)) {
    throw new Error('The backend returned an invalid booking-rule list.')
  }

  return result.rules
}
