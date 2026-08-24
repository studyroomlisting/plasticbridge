// hooks/useSession.js
// Shared auth session hook — used on every authenticated page.
// Handles: initial load, magic link callback, sign out, token refresh.
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

export function useSession() {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 1. Load existing session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // 2. Subscribe to ALL auth state changes:
    //    SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED, PASSWORD_RECOVERY
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // 3. Cleanup subscription on unmount — prevents memory leaks
    return () => subscription.unsubscribe()
  }, [])

  return { session, user, loading }
}

export default useSession
