import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LoginGateContext } from '@/hooks/useLoginGate'
import LoginModal from './LoginModal'
import { isLocalAutoLoginEnabled } from '@/utils/localDevLogin'
import { parseOAuthReturnLocation } from '@/utils/oauthReturn'
import { hasPendingLogin, reportLoginOpened, reportLoginResult, takePendingLogin } from '@/utils/loginFunnel'
import { useSession } from '@/hooks/useSession'
import { isAdminSession } from '@/utils/adminAccess'

// App 루트에서 한 번만 감싼다 — 어느 화면에서든 useLoginGate()로 같은 팝업을 띄울 수 있다.
export default function LoginGateProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [initialOAuthReturn] = useState(() => parseOAuthReturnLocation(location.pathname, location.search, location.hash))
  const [returnTo, setReturnTo] = useState<string | null>(initialOAuthReturn?.returnTo ?? null)
  const [hideMessage, setHideMessage] = useState(initialOAuthReturn !== null)
  const [loginError, setLoginError] = useState(initialOAuthReturn?.error ?? null)

  // 로그인하러 나갔다가 돌아온 화면이면 결과를 한 번 센다(STATS "로그인" 칸, 2026-12-17). 실패·취소는 주소의 loginError로,
  // 성공은 세션으로 안다. 아무 표시 없이 비로그인으로 돌아왔으면 제공자 화면에서 그만둔 것이라 세지 않고 지운다.
  const [returnedFromLogin] = useState(() => hasPendingLogin())
  const { data: session, isLoading: isSessionLoading } = useSession(returnedFromLogin)
  const loginResultSettledRef = useRef(!returnedFromLogin)
  useEffect(() => {
    if (loginResultSettledRef.current) return
    if (initialOAuthReturn) {
      loginResultSettledRef.current = true
      const provider = takePendingLogin()
      if (provider) reportLoginResult(provider, initialOAuthReturn.error === 'cancelled' ? 'CANCEL' : 'FAIL')
      return
    }
    if (isSessionLoading || !session) return
    loginResultSettledRef.current = true
    const provider = takePendingLogin()
    if (provider && session.authenticated && !isAdminSession(session)) reportLoginResult(provider, 'SUCCESS')
  }, [initialOAuthReturn, session, isSessionLoading])

  // 팝업이 닫힐 때까지 기다리는 호출자에게 "사용자가 로그인 없이 닫았다"를 알린다. 팝업을 다시 열면 앞선 대기는 닫힌 것으로 치지 않고 끝낸다.
  const dismissWaiterRef = useRef<((dismissed: boolean) => void) | null>(null)

  // 팝업이 떠 있는 동안 브라우저 기록 한 칸을 쌓아 둔다 — 뒤로가기는 그 칸만 걷어서 팝업만 닫고 페이지는 그대로 둔다.
  // 팝업을 다른 방법(닫기·바깥 누르기·Esc)으로 닫으면 쌓아 둔 칸도 코드가 걷는다. 코드가 일으킨 뒤로가기의 popstate는 무시한다.
  const historyMarkedRef = useRef(false)
  const isModalOpenRef = useRef(initialOAuthReturn !== null)
  const historyConsumingRef = useRef(false)
  const requireLogin = useCallback((path: string, options?: { hideMessage?: boolean }) => {
    // 로컬 자동 로그인이 켜져 있으면 팝업 대신 자동으로 로그인되므로 팝업을 열지 않는다(게스트 상태면 정상으로 연다).
    // 로그아웃·계정 전환으로 게스트 상태가 렌더 없이 바뀌므로 누를 때마다 다시 확인한다.
    if (isLocalAutoLoginEnabled()) return Promise.resolve(false)
    if (!historyMarkedRef.current) {
      window.history.pushState({ ...(window.history.state ?? {}), loginModal: true }, '')
      historyMarkedRef.current = true
    }
    // 이미 떠 있는 창을 다시 여는 것은 한 번으로 친다.
    if (!isModalOpenRef.current) reportLoginOpened()
    isModalOpenRef.current = true
    dismissWaiterRef.current?.(false)
    setHideMessage(options?.hideMessage ?? false)
    setReturnTo(path)
    return new Promise<boolean>(resolve => { dismissWaiterRef.current = resolve })
  }, [])
  const resetModal = useCallback(() => {
    isModalOpenRef.current = false
    setReturnTo(null)
    setLoginError(null)
    dismissWaiterRef.current?.(true)
    dismissWaiterRef.current = null
  }, [])
  const close = useCallback(() => {
    if (historyMarkedRef.current) {
      historyMarkedRef.current = false
      historyConsumingRef.current = true
      window.history.back()
    }
    resetModal()
  }, [resetModal])
  useEffect(() => {
    const handlePopState = () => {
      if (historyConsumingRef.current) {
        historyConsumingRef.current = false
        return
      }
      // 사용자가 뒤로가기를 눌렀다 — 쌓아 둔 칸이 걷혔으니 팝업만 닫는다.
      if (!historyMarkedRef.current) return
      historyMarkedRef.current = false
      resetModal()
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [resetModal])
  useEffect(() => {
    const currentReturn = parseOAuthReturnLocation(location.pathname, location.search, location.hash)
    if (!currentReturn) return
    navigate(currentReturn.returnTo, { replace: true })
  }, [location.pathname, location.search, location.hash, navigate])
  const value = useMemo(() => ({ requireLogin }), [requireLogin])

  return (
    <LoginGateContext.Provider value={value}>
      {children}
      {returnTo !== null && <LoginModal returnTo={returnTo} hideMessage={hideMessage} loginError={loginError} onClose={close} />}
    </LoginGateContext.Provider>
  )
}
