// yyyy-MM-dd에서 months달 전 같은 날. 그 달에 같은 날이 없으면 말일이다(5월 31일의 3개월 전 = 2월 말일).
export function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

// 기준일 종가에서 출발하는 기간의 시작일 — 기준일 다음 첫 거래일. 시작일의 1거래일 전(기준일 이전) 자료가 없으면 고를 수 없다.
export function findPeriodStart<T extends { date: string }>(days: T[], baseDate: string): T | null {
  if (!days.some(day => day.date <= baseDate)) return null
  return days.filter(day => day.date > baseDate).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
}
