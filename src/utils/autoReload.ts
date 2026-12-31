// 열어 둔 탭을 새로 배포된 화면으로 바꾸는 규칙(2026-12-31 사용자 결정). 알림창 없이 조용히 새로고침한다.
// 버전은 빌드가 첫 화면 HTML의 meta(app-version)와 /version.json에 같은 값으로 적는다(scripts/generate-search-pages.mjs).
// 화면 파일이 그대로면 값도 같아서, 서버만 배포했을 때는 새로고침하지 않는다.
export const VERSION_URL = '/version.json'
export const CHECK_INTERVAL_MS = 60_000
export const IDLE_MS = 60_000
// 모두가 한꺼번에 새 파일을 받지 않게 사람마다 이 시간 안에서 어긋나게 한다.
export const SPREAD_MS = 30_000
const ATTEMPTED_KEY = 'autoReload.version'

// 버전 파일이 없으면 서버가 첫 화면 HTML을 대신 준다. 읽지 못하면 null로 보고 조용히 넘긴다.
export function parseVersion(body: string): string | null {
  try {
    const version = (JSON.parse(body) as { version?: unknown } | null)?.version
    return typeof version === 'string' && version !== '' ? version : null
  } catch {
    return null
  }
}

export function isIdleReloadDue({ now, lastInputAt, readyAt, isVisible, isHeld }: { now: number; lastInputAt: number; readyAt: number; isVisible: boolean; isHeld: boolean }): boolean {
  return isVisible && !isHeld && now >= readyAt && now - lastInputAt >= IDLE_MS
}

// 같은 버전으로 두 번 새로고침하지 않는다. 기록할 수 없는 브라우저에서는 되풀이될 수 있어 새로고침하지 않는다.
export function claimReload(version: string, storage: () => Pick<Storage, 'getItem' | 'setItem'>): boolean {
  try {
    const target = storage()
    if (target.getItem(ATTEMPTED_KEY) === version) return false
    target.setItem(ATTEMPTED_KEY, version)
    return true
  } catch {
    return false
  }
}

// 새로고침하면 잃는 일을 하는 화면이 미루기를 걸어 두는 곳(하루 재생, 관리자 화면의 저장 전 값).
const holds = new Set<symbol>()

export function holdReload(): () => void {
  const hold = Symbol('hold')
  holds.add(hold)
  return () => { holds.delete(hold) }
}

export const isReloadHeld = (): boolean => holds.size > 0
