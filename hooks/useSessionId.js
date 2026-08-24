// hooks/useSessionId.js
// Generates and persists an anonymous session ID in localStorage.
// Used for shortlisting and search logging — no PII, just a unique identifier.
// Uses crypto.randomUUID() for better entropy (falls back to Math.random for old browsers).
import { useState, useEffect } from 'react'

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // Fallback for older browsers
  return Math.random().toString(36).slice(2) + Date.now().toString(36) +
         Math.random().toString(36).slice(2)
}

export function useSessionId() {
  const [id, setId] = useState('')
  useEffect(() => {
    let sid = localStorage.getItem('pb_session')
    if (!sid || sid.length < 8) {
      sid = generateId()
      localStorage.setItem('pb_session', sid)
    }
    setId(sid)
  }, [])
  return id
}

export default useSessionId
