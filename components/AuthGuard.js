import { useEffect } from 'react'
import { useRouter } from 'next/router'
import useSession from '../hooks/useSession'
export default function AuthGuard({ children, redirectTo='/auth/signin' }) {
  const { session, loading } = useSession()
  const router = useRouter()
  useEffect(()=>{ if(!loading&&!session) router.replace(`${redirectTo}?redirect=${encodeURIComponent(router.asPath)}`) },[session,loading])
  if(loading) return <div style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'60vh',color:'#888',fontSize:14}}>Loading...</div>
  if(!session) return null
  return children
}
