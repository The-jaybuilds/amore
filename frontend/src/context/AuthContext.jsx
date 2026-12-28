import { useEffect, useRef, useState } from 'react'
import { clearAuthToken, getAuthToken, getCurrentUser, saveAuthToken } from '../api/auth'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getAuthToken)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => {
    // Only show the session-check state when a stored token actually exists.
    if (typeof window === 'undefined') return false
    const stored = window.sessionStorage.getItem('lovelogic-auth-token')
      || window.localStorage.getItem('lovelogic-auth-token')
    return Boolean(stored)
  })
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const verifiedToken = useRef(null)

  useEffect(() => {
    if (!token) {
      return undefined
    }

    // Skip re-verification when this exact token was already confirmed valid,
    // so navigating between pages (or StrictMode remounts) never logs you out.
    if (verifiedToken.current === token) {
      setLoading(false)
      return undefined
    }

    let active = true

    getCurrentUser(token)
      .then((result) => {
        if (!active) return
        verifiedToken.current = token
        setUser(result.user)
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.status === 401) {
          verifiedToken.current = null
          clearAuthToken()
          setToken(null)
          setUser(null)
          setLoading(false)
          return
        }
        setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token, retryCount])

  function signIn(nextToken, nextUser, keepSignedIn) {
    saveAuthToken(nextToken, keepSignedIn)
    setError('')
    setUser(nextUser)
    setLoading(false)
    verifiedToken.current = nextToken
    setToken(nextToken)
  }

  function signOut() {
    clearAuthToken()
    setToken(null)
    setUser(null)
    setLoading(false)
    setError('')
    verifiedToken.current = null
  }

  function updateUser(updatedUser) {
    setUser(updatedUser)
  }

  function retrySession() {
    setLoading(true)
    setError('')
    verifiedToken.current = null
    setRetryCount((count) => count + 1)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, error, signIn, signOut, updateUser, retrySession }}>
      {children}
    </AuthContext.Provider>
  )
}
