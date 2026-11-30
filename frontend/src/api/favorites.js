import { apiRequest } from './auth'

export function getUserFavorites(token) {
  return apiRequest('/favorites', { token })
}

export function addUserFavorite(token, experienceId) {
  return apiRequest(`/favorites/${encodeURIComponent(experienceId)}`, {
    method: 'PUT',
    token,
  })
}

export function removeUserFavorite(token, experienceId) {
  return apiRequest(`/favorites/${encodeURIComponent(experienceId)}`, {
    method: 'DELETE',
    token,
  })
}
