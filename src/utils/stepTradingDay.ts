import type { CloseDay } from './snapshotPick.ts'

// 날짜 배지에서 휠을 한 번 굴렸을 때 갈 거래일. days에는 거래일만 있어 휴장일은 저절로 건너뛴다.
// 최근일(liveDate)에 닿으면 snapshotTime이 null(실시간)이고, 더 갈 곳이 없으면 null을 돌려준다.
export function stepTradingDay(days: readonly CloseDay[], date: string, liveDate: string, step: -1 | 1): { snapshotTime: string | null } | null {
  let best: CloseDay | null = null
  for (const day of days) {
    if (day.date >= liveDate) continue
    if (step === -1 ? day.date < date && (best === null || day.date > best.date) : day.date > date && (best === null || day.date < best.date)) best = day
  }
  if (best !== null) return { snapshotTime: best.snapshotTime }
  return step === 1 && date < liveDate ? { snapshotTime: null } : null
}
