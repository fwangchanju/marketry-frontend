// 배포하면 옛 화면 파일이 서버에서 사라져, 열어 둔 탭에서 다른 페이지로 가면 파일을 못 받아 화면이 비었다(2026-12-31 재현).
// 못 받으면 가려던 주소로 한 번만 새로고침해 새 파일을 받는다. 그래도 안 되면 PageLoadError를 던져 실패 안내를 보인다.
const RELOADED_KEY = 'pageLoad.reloaded'

export class PageLoadError extends Error {}

export interface PageLoadBrowser {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  isOnline: boolean
  reload: () => void
}

const currentBrowser = (): PageLoadBrowser => ({ storage: window.sessionStorage, isOnline: navigator.onLine, reload: () => window.location.reload() })

// 새로고침을 시작했으면 true. 이미 한 번 했거나, 기록할 수 없거나, 인터넷이 끊겼으면 되풀이하지 않는다.
function reloadOnce({ storage, isOnline, reload }: PageLoadBrowser): boolean {
  if (!isOnline || storage.getItem(RELOADED_KEY) !== null) return false
  storage.setItem(RELOADED_KEY, '1')
  reload()
  return true
}

export async function loadPage<T>(load: () => Promise<T>, browser: () => PageLoadBrowser = currentBrowser): Promise<T> {
  let page: T
  try {
    page = await load()
  } catch (error) {
    let isReloading = false
    try { isReloading = reloadOnce(browser()) } catch { /* 저장소를 못 쓰는 브라우저는 실패 안내로 간다. */ }
    // 새로고침되는 동안은 지금 화면을 그대로 둔다.
    if (isReloading) return new Promise<T>(() => {})
    throw new PageLoadError('화면 파일을 받지 못했다', { cause: error })
  }
  try { browser().storage.removeItem(RELOADED_KEY) } catch { /* 지울 기록이 없다. */ }
  return page
}
