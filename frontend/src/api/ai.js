import { apiRequest } from './auth'

export function generateDatePlan(token, preferences) {
  return apiRequest('/ai/plan', { method: 'POST', body: preferences, token })
}
