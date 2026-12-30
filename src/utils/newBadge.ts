// 기한 있는 NEW 표시(2026-12-23 사용자 결정) — 끝나는 날(한국 시각 그날 끝)까지만 보이고 다음 날부터 저절로 사라진다.
// 새로 생긴 날부터 한 달 뒤를 끝나는 날로 적는다(2026-12-30 사용자 결정, 전에는 2주).
// 끝나는 날은 'YYYY-MM-DD'로 적는다. 다시 배포하지 않아도 화면을 열 때마다 오늘 날짜와 비교한다.
export function isNewBadgeVisible(lastDay: string, now: number = Date.now()): boolean {
  const end = Date.parse(`${lastDay}T00:00:00+09:00`) + 24 * 60 * 60 * 1000
  return Number.isFinite(end) && now < end
}
