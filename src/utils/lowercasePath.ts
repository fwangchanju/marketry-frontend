// 주소는 모두 소문자다. 직접 친 주소에 대문자가 섞여도(/map/taiwan/TPEX) 같은 화면이 열리게 소문자로 바꾼다(2026-12-12 사용자 결정).
// 차트 주소의 종목 코드(/chart/usa/AAPL)만 친 그대로 둔다.
export function lowercasePath(pathname: string): string {
  const chart = /^(\/chart\/[^/]+)(\/.*)$/i.exec(pathname)
  return chart ? chart[1].toLowerCase() + chart[2] : pathname.toLowerCase()
}

// 화면을 그리기 전에 한 번 주소를 고친다. 뒤로가기 기록은 늘어나지 않는다.
export function normalizeAddressCase() {
  const { pathname, search, hash } = window.location
  const next = lowercasePath(pathname)
  if (next !== pathname) window.history.replaceState(window.history.state, '', next + search + hash)
}
