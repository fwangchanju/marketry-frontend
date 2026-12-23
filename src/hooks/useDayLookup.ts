import type { MarketQuery } from '@/types/api'
import { nextMonthKey, previousMonthKey, resolveRangeStartSnapshot, resolveSnapshotOnOrBefore } from '@/utils/snapshotPick'
import { useSnapshotDays } from './useHeatmap'

// 다른 시장에서 고른 날짜(date, yyyy-MM-dd)를 이 한국 시장의 종가 스냅샷 시각으로 옮긴다. 이번 달과 지난달 목록을 함께 본다.
// 목록을 받는 중이면 undefined다(호출하는 쪽은 아직 정해지지 않은 것으로 본다).
export function useSnapshotTimeOnOrBefore(market: MarketQuery, date: string | null, enabled: boolean): string | undefined {
  const active = enabled && date !== null
  const month = date?.slice(0, 7) ?? ''
  const current = useSnapshotDays(market, month, { enabled: active, retry: 1 })
  const previous = useSnapshotDays(market, previousMonthKey(month), { enabled: active, retry: 1 })
  if (!active || current.data === undefined || previous.data === undefined) return undefined
  return resolveSnapshotOnOrBefore([...previous.data, ...current.data], date)
}

// 다른 시장에서 고른 기간 시작일을 이 한국 시장의 종가 스냅샷 시각으로 옮긴다. 휴장일이면 이후 거래일로 옮기므로 다음 달 목록도 본다.
// 이후 거래일이 종료일(endDate)보다 뒤거나 없으면 이전 거래일을 쓴다(resolveRangeStartSnapshot 참고). 목록을 받는 중이면 undefined다.
export function useRangeStartSnapshotTime(market: MarketQuery, date: string | null, endDate: string | null, enabled: boolean): string | undefined {
  const active = enabled && date !== null
  const month = date?.slice(0, 7) ?? ''
  const current = useSnapshotDays(market, month, { enabled: active, retry: 1 })
  const previous = useSnapshotDays(market, previousMonthKey(month), { enabled: active, retry: 1 })
  const next = useSnapshotDays(market, nextMonthKey(month), { enabled: active, retry: 1 })
  if (!active || current.data === undefined || previous.data === undefined || next.data === undefined) return undefined
  return resolveRangeStartSnapshot([...previous.data, ...current.data, ...next.data], date, endDate)
}
