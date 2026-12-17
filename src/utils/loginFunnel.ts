import { isVisitIgnored } from './visitIgnore.ts'

// 로그인 단계 기록(2026-12-17) — 가입이 없을 때 어디서 끊기는지 보려고 STATS의 "로그인" 칸에 센다.
// 창 열림(OPEN) → 로그인 시작(START, 누른 제공자) → 돌아와서 성공(SUCCESS)·취소(CANCEL)·실패(FAIL).
// 시작했는데 결과가 없으면 제공자 화면에서 그만둔 것이다. 집계 제외 브라우저는 아무것도 보내지 않는다. 관리자 로그인 성공은 세지 않는다.
export type LoginProvider = 'google' | 'naver' | 'kakao'
type LoginStep = 'OPEN' | 'START' | 'SUCCESS' | 'CANCEL' | 'FAIL'

// 제공자 화면을 다녀오는 동안 같은 탭에 남아 있어야 해서 sessionStorage에 둔다.
const PENDING_KEY = 'login.pending'
const PROVIDERS: readonly LoginProvider[] = ['google', 'naver', 'kakao']

function send(step: LoginStep, provider?: LoginProvider) {
  if (isVisitIgnored()) return
  void fetch('/api/metrics/login-events', {
    method: 'POST',
    credentials: 'omit',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(provider === undefined ? { step } : { step, provider }),
  }).catch(() => undefined)
}

export function reportLoginOpened() {
  send('OPEN')
}

// 제공자 버튼을 누를 때 부른다. 곧 페이지가 바뀌어도 keepalive라 기록은 간다.
export function reportLoginStarted(provider: LoginProvider) {
  if (isVisitIgnored()) return
  try {
    sessionStorage.setItem(PENDING_KEY, provider)
  } catch {
    // 저장소가 막힌 브라우저는 결과만 못 센다.
  }
  send('START', provider)
}

// 돌아온 화면이 한 번만 꺼낸다. 꺼내면 지운다.
export function takePendingLogin(): LoginProvider | null {
  try {
    const value = sessionStorage.getItem(PENDING_KEY)
    sessionStorage.removeItem(PENDING_KEY)
    return PROVIDERS.find(provider => provider === value) ?? null
  } catch {
    return null
  }
}

export function hasPendingLogin(): boolean {
  try {
    return sessionStorage.getItem(PENDING_KEY) !== null
  } catch {
    return false
  }
}

export function reportLoginResult(provider: LoginProvider, result: 'SUCCESS' | 'CANCEL' | 'FAIL') {
  send(result, provider)
}
