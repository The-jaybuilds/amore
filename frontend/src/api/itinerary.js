import { apiRequest } from './auth'

export function getUserItinerary(token) {
  return apiRequest('/itinerary', { token })
}

export function saveUserItinerary(token, itinerary) {
  return apiRequest('/itinerary', { method: 'PUT', body: itinerary, token })
}

export function deleteUserItinerary(token) {
  return apiRequest('/itinerary', { method: 'DELETE', token })
}
