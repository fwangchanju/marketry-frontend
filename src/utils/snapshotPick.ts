// 다른 시장에서 고른 날짜를 이 시장의 종가 시각으로 옮긴다.
// 같은 날짜가 없으면(휴장일이 시장마다 다르다) 그 날짜 이전의 가장 가까운 거래일 종가를 쓴다. 이전 거래일이 없으면 undefined.

// 거래일 하나와 그날 종가의 시각.
export interface CloseDay {
  date: string
  snapshotTime: string
}

export function previousMonthKey(month: string): string {
  const year = Number(month.slice(0, 4))
  const monthIndex = Number(month.slice(5, 7)) - 2
  const previous = new Date(year, monthIndex, 1)
  return `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, '0')}`
}

export function resolveSnapshotOnOrBefore(days: readonly CloseDay[], date: string): string | undefined {
  let best: CloseDay | undefined
  for (const day of days) {
    if (day.date > date) continue
    if (best === undefined || day.date > best.date) best = day
  }
  return best?.snapshotTime
}

// 기간 시작일을 다른 시장으로 옮길 때 — 같은 날짜가 없으면 그 날짜 이후의 가장 가까운 거래일로 간다(2026-12-20 사용자 결정).
// 한국 YTD(1월 2일)를 일본으로 옮기면 1월 5일이 되고 등락률은 전년 마지막 종가에서 출발한다. 이전 거래일로 옮기면 전년 12월 30일이 되어 기간이 전년으로 넘어갔다.
// 그 날짜 이전에 이 시장 데이터가 없으면(데이터가 늦게 시작한 대만 등) 첫 거래일로 간다. 기간이 통째로 풀려 종료일 하루만 보이는 것보다 낫고, 툴바에 실제 시작일이 보인다.
// 이후 거래일이 종료일(endDate)보다 뒤면(그 기간이 이 시장에서 모두 휴장) 이전 거래일을 쓴다 — 시작일이 종료일을 넘지 않게 한다.
export function resolveRangeStartSnapshot(days: readonly CloseDay[], date: string, endDate: string | null): string | undefined {
  const before = resolveSnapshotOnOrBefore(days, date)
  if (before !== undefined && before.slice(0, 10) === date) return before
  let after: CloseDay | undefined
  for (const day of days) {
    if (day.date < date) continue
    if (after === undefined || day.date < after.date) after = day
  }
  if (after === undefined || (endDate !== null && after.date > endDate)) return before
  return after.snapshotTime
}

export function nextMonthKey(month: string): string {
  const year = Number(month.slice(0, 4))
  const next = new Date(year, Number(month.slice(5, 7)), 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
}

// 일본·미국은 스냅샷 시각 목록(시각 문자열)만 받으므로 날짜 기준 항목으로 바꿔 같은 규칙을 쓴다.
// 하루에 5분 시세가 여러 개면 그날의 마지막 시각 하나만 남긴다. 첫 시각을 쓰면 지난 날짜가 종가가 아니라 개장 직후 시세로 열린다(2026-12-24 일본).
export function snapshotTimesAsDays(times: readonly string[]): CloseDay[] {
  const lastTimes = new Map<string, string>()
  for (const time of times) {
    const date = time.slice(0, 10)
    if (time > (lastTimes.get(date) ?? '')) lastTimes.set(date, time)
  }
  return [...lastTimes].map(([date, snapshotTime]) => ({ date, snapshotTime }))
}

// 하루에 시세가 여러 개인 시장(미국: 프리마켓·정규장·애프터마켓 5분 시세)에서 종가 줄만 고른다(2026-11-27).
// 종가 줄(예: 미국 16:00)이 있는 날은 그 줄만 남기고, 아직 종가가 없는 날(오늘 장중)은 그대로 둔다. closeClock이 없는 시장(일본)은 그대로다.
// 날짜를 고르면 "그날의 종가 지도"가 열리게 하려는 것이다.
export function keepCloseRows(times: readonly string[], closeClock: string | null): string[] {
  if (closeClock === null) return [...times]
  const closeDates = new Set(times.filter(time => time.slice(11, 16) === closeClock).map(time => time.slice(0, 10)))
  return times.filter(time => !closeDates.has(time.slice(0, 10)) || time.slice(11, 16) === closeClock)
}

// 가장 최근 종가 줄의 시각. 없으면 null이다(텔레그램 종가 지도가 이 줄로 그린다).
export function latestCloseTime(times: readonly string[], closeClock: string): string | null {
  for (let index = times.length - 1; index >= 0; index--) {
    if (times[index].slice(11, 16) === closeClock) return times[index]
  }
  return null
}
