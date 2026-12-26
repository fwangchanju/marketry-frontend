import { keepCloseRows, snapshotTimesAsDays, type CloseDay } from './snapshotPick.ts'

// COMPARE 달력의 날짜 기준(2026-12-26 사용자 결정). 다른 화면은 그 시장 하나의 거래일을 쓰지만, COMPARE는 네 국가 중 한 곳이라도 장이 열린 날이 거래일이다.
// 휴장일은 네 국가가 모두 쉰 평일이다.

// 한 달의 거래일. korea는 한국의 그 달 종가 목록, others는 다른 국가의 시세 시각 목록과 종가 시각이다.
// 시각은 달력이 날짜를 넘기는 데만 쓴다. 각 국가는 그 날짜로 자기 종가를 다시 찾는다.
export function compareOpenDays(month: string, korea: readonly CloseDay[], others: readonly { times: readonly string[]; closeClock: string | null }[]): CloseDay[] {
  const days = new Map(korea.map(day => [day.date, day]))
  for (const { times, closeClock } of others) {
    for (const day of snapshotTimesAsDays(keepCloseRows(times.filter(time => time.startsWith(month)), closeClock))) {
      if (!days.has(day.date)) days.set(day.date, day)
    }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

// 그 달에서 네 국가가 모두 쉰 평일. 최신 날짜(liveDate) 뒤는 아직 알 수 없어 넣지 않는다.
export function compareHolidays(dates: readonly string[], openDays: readonly CloseDay[], liveDate: string | null): Set<string> {
  const open = new Set(openDays.map(day => day.date))
  return new Set(dates.filter(date => {
    const weekday = new Date(`${date}T00:00:00`).getDay()
    return weekday >= 1 && weekday <= 5 && liveDate !== null && date <= liveDate && !open.has(date)
  }))
}
