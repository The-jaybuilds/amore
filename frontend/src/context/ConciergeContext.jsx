import { useEffect, useRef, useState } from 'react'
import { ConciergeContext } from './ConciergeContext'
import { getUserItinerary, saveUserItinerary, deleteUserItinerary } from '../api/itinerary'
import { getUserFavorites, addUserFavorite, removeUserFavorite } from '../api/favorites'
import { useAuth } from './useAuth'

function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(key)
      return saved ? JSON.parse(saved) : initialValue
    } catch (error) {
      console.warn(`Unable to read ${key} from local storage.`, error)
      return initialValue
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch (error) {
      console.warn(`Unable to save ${key} to local storage.`, error)
    }
  }, [key, value])

  return [value, setValue]
}

export function AppProvider({ children }) {
  const [demoWishlist, setDemoWishlist] = useStoredState('lovelogic-wishlist', [])
  const [accountFavorites, setAccountFavorites] = useState({ token: null, ids: [], error: '' })
  const favoritesRequest = useRef(0)
  const [demoItinerary, setDemoItinerary] = useStoredState('lovelogic-itinerary', null)
  const [accountItinerary, setAccountItinerary] = useState({ token: null, itinerary: null, error: '' })
  const itineraryRequest = useRef(0)
  const { token } = useAuth()
  const itineraryLoading = Boolean(token && accountItinerary.token !== token)
  const itineraryError = token && accountItinerary.token === token ? accountItinerary.error : ''
  const itinerary = token
    ? accountItinerary.token === token ? accountItinerary.itinerary : null
    : demoItinerary
  const [preferences, setPreferences] = useStoredState('lovelogic-preferences', {
    city: '',
    date: '',
    time: '18:30',
    budget: '5000',
    people: '2',
    occasion: 'Just because',
    mood: 'A little of everything',
    atmosphere: 'Romantic',
    food: '',
  })
  const [subscription, setSubscription] = useStoredState('lovelogic-subscription', 'Amoré Free')
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)
  const wishlist = token
    ? accountFavorites.token === token ? accountFavorites.ids : []
    : demoWishlist
  const favoritesLoading = Boolean(token && accountFavorites.token !== token)
  const favoritesError = token && accountFavorites.token === token ? accountFavorites.error : ''

  function notify(message) {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(''), 3000)
  }

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    if (!token) return undefined

    let active = true
    const requestId = favoritesRequest.current

    getUserFavorites(token)
      .then((result) => {
        if (active && requestId === favoritesRequest.current) {
          setAccountFavorites({ token, ids: result.favorites, error: '' })
        }
      })
      .catch((error) => {
        if (active && requestId === favoritesRequest.current) {
          setAccountFavorites({ token, ids: [], error: error.message })
          notify(`Could not load saved experiences: ${error.message}`)
        }
      })

    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    if (!token) return undefined

    let active = true
    const requestId = itineraryRequest.current

    getUserItinerary(token)
      .then((result) => {
        if (active && requestId === itineraryRequest.current) {
          setAccountItinerary({ token, itinerary: result.itinerary, error: '' })
        }
      })
      .catch((error) => {
        if (active && requestId === itineraryRequest.current) {
          setAccountItinerary({ token, itinerary: null, error: error.message })
        }
      })

    return () => {
      active = false
    }
  }, [token])

  function setItinerary(nextValue) {
    const currentItinerary = token
      ? accountItinerary.token === token ? accountItinerary.itinerary : null
      : demoItinerary
    const nextItinerary = typeof nextValue === 'function' ? nextValue(currentItinerary) : nextValue

    if (!token) {
      setDemoItinerary(nextItinerary)
      return
    }

    const requestId = ++itineraryRequest.current
    setAccountItinerary({ token, itinerary: nextItinerary, error: '' })
    const request = nextItinerary
      ? saveUserItinerary(token, nextItinerary)
      : deleteUserItinerary(token)

    request
      .then((result) => {
        if (requestId === itineraryRequest.current) {
          setAccountItinerary({
            token,
            itinerary: nextItinerary ? result.itinerary : null,
            error: '',
          })
        }
      })
      .catch((error) => {
        if (requestId === itineraryRequest.current) {
          setAccountItinerary({ token, itinerary: currentItinerary, error: error.message })
          notify(`Could not save your itinerary: ${error.message}`)
        }
      })
  }

  function toggleWishlist(id) {
    if(token && accountFavorites.token !== token){
      notify('Your saved experiences are still loading. Please try again in a moment.')
      return
    }

    const wasSaved = wishlist.includes(id)
    const nextWishlist = wasSaved
      ? wishlist.filter((item) => item !== id)
      : [...wishlist, id]

    if(!token){
      setDemoWishlist(nextWishlist)
    }else{
      const requestId = ++favoritesRequest.current
      setAccountFavorites({ token, ids: nextWishlist, error: '' })
      const request = wasSaved
        ? removeUserFavorite(token, id)
        : addUserFavorite(token, id)

      request.catch((error) => {
        if(requestId === favoritesRequest.current){
          setAccountFavorites({ token, ids: wishlist, error: error.message })
          notify(`Could not update saved experiences: ${error.message}`)
        }
      })
    }

    notify(wasSaved ? 'Removed from your saved experiences' : 'Saved for your next date')
  }

  return (
    <ConciergeContext.Provider value={{
      wishlist,
      toggleWishlist,
      favoritesLoading,
      favoritesError,
      itinerary,
      setItinerary,
      itineraryLoading,
      itineraryError,
      preferences,
      setPreferences,
      subscription,
      setSubscription,
      toast,
      notify,
    }}>
      {children}
    </ConciergeContext.Provider>
  )
}

