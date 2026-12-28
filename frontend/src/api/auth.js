const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '')
const TOKEN_KEY = 'lovelogic-auth-token'

import { createClient } from '@supabase/supabase-js'

// Frontend Supabase client used ONLY for the Google OAuth redirect.
// Requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export async function signInWithGoogle() {
  if (!supabase) {
    throw new Error('Google sign-in is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env and restart the dev server.')
  }
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/login` },
  })
}

// Exchanges the Supabase Google session for the app's own JWT.
// Fails with a clear message until the backend /auth/google route exists.
export async function googleLogin(supabaseAccessToken) {
  try {
    return await apiRequest('/auth/google', {
      method: 'POST',
      body: { access_token: supabaseAccessToken },
    })
  } catch (error) {
    if (error.status === 404 || error.message?.includes('route was not found')) {
      throw new Error('Google sign-in is not enabled on the backend yet.')
    }
    throw error
  }
}

// Handles the OAuth redirect: if Google just sent us back with a session,
// exchange it with the backend and sign the user into the app.
// Returns the login result, or null when there is no pending Google session.
export async function handleGoogleRedirect() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  const session = data?.session
  if (!session?.access_token) return null

  const result = await googleLogin(session.access_token)
  // Clear the Supabase session so the next page load doesn't re-trigger this.
  await supabase.auth.signOut()
  return result
}



export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new Error('Unable to reach the backend. Check that it is running and VITE_API_BASE_URL is correct.')
  }

  if (!response.headers.get('content-type')?.includes('application/json')) {
    if (response.status === 404) {
      throw new Error('The backend route was not found. Restart or redeploy the updated backend and check that VITE_API_BASE_URL ends in /api.')
    }
    throw new Error(`The backend returned an unexpected response (HTTP ${response.status}).`)
  }

  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('The backend returned invalid JSON.')
  }

  if (!response.ok) {
    const error = new Error(result.message || `Request failed with HTTP ${response.status}.`)
    error.status = response.status
    throw error
  }

  return result
}

export function registerAccount(user) {
  return apiRequest('/auth/register', { method: 'POST', body: user })
}

export function loginAccount(credentials) {
  return apiRequest('/auth/login', { method: 'POST', body: credentials })
}

export function requestPasswordReset(email) {
  return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } })
}

export function completePasswordReset(token, password) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token, password },
  })
}

export function getCurrentUser(token) {
  return apiRequest('/auth/me', { token })
}

export function updateCurrentUser(token, profile) {
  return apiRequest('/auth/me', { method: 'PATCH', body: profile, token })
}

export function saveAuthToken(token, keepSignedIn) {
  const preferredStorage = keepSignedIn ? window.localStorage : window.sessionStorage
  const otherStorage = keepSignedIn ? window.sessionStorage : window.localStorage

  otherStorage.removeItem(TOKEN_KEY)
  preferredStorage.setItem(TOKEN_KEY, token)
}

export function getAuthToken() {
  return window.sessionStorage.getItem(TOKEN_KEY) || window.localStorage.getItem(TOKEN_KEY)
}

export function clearAuthToken() {
  window.sessionStorage.removeItem(TOKEN_KEY)
  window.localStorage.removeItem(TOKEN_KEY)
}
