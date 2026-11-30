import { useContext } from 'react'
import { ConciergeContext } from './ConciergeContext.js'

export function useConcierge() {
  const context = useContext(ConciergeContext)
  if (!context) throw new Error('useConcierge must be used within AppProvider')
  return context
}
