import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { getHeatmap } from '@/api/heatmap'
import { getMarketIndexHistory } from '@/api/marketSummary'
import { MARKET_DATA_CACHE } from '@/hooks/cacheConfig'
import { heatmapKeys } from '@/hooks/queryKeys'
import { useHeatmap, useSnapshotDays } from '@/hooks/useHeatmap'
import { useMarketSummary } from '@/hooks/useMarketSummary'
import { useTradingSession } from '@/hooks/useTradingSession'
import type { CalendarDay, CalendarSource } from '@/markets/calendarSource'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { leadingGroups } from '@/utils/leadingGroups'
import { queued } from '@/utils/requestQueue'

const INDEXES = [{ market: 'KOSPI', name: '코스피' }, { market: 'KOSDAQ', name: '코스닥' }] as const

// 한국 CALENDAR의 한 달. month가 null이면 최근 달이다. 분류는 COMPARE처럼 MARKETRY만 쓴다.
export function useKoreaCalendar(month: string | null): CalendarSource {
  const settings = useKoreaSettings({ compare: true })
  const { avgChangeRateUseSimple, excludedMarketValueTiers, isMarketValueTierRangeReady, colors } = settings
  const { excludedIds } = settings.sectorExclusion
  const session = useTradingSession()
  const live = useHeatmap('ALL_STOCK', 'MARKETRY', false)
  const summary = useMarketSummary()
  const liveDate = live.data?.snapshotTime?.slice(0, 10) ?? null
  const shownMonth = month ?? liveDate?.slice(0, 7) ?? ''
  const closeDays = useSnapshotDays('ALL_STOCK', shownMonth, { enabled: shownMonth !== '' })
  const indexHistory = useQuery({ queryKey: ['market-index-history', shownMonth], queryFn: () => getMarketIndexHistory(shownMonth), enabled: shownMonth !== '', ...MARKET_DATA_CACHE })

  // 지도 한 장이 커서 원본은 남기지 않고 그날의 상위 그룹만 남긴다. 결과를 바꾸는 설정은 조회 이름에 넣는다.
  const isSettingsReady = !settings.isLoading && isMarketValueTierRangeReady
  const { marketValueRange } = excludedMarketValueTiers
  const settingKey = JSON.stringify([avgChangeRateUseSimple, [...excludedIds].sort(), marketValueRange ?? [...excludedMarketValueTiers].sort()])
  const results = useQueries({
    queries: (closeDays.data ?? []).map(({ snapshotTime }) => ({
      queryKey: [...heatmapKeys.all, 'leading-groups', snapshotTime, settingKey],
      queryFn: ({ signal }: { signal: AbortSignal }) => queued(async () => leadingGroups((await getHeatmap('ALL_STOCK', 'MARKETRY', snapshotTime)).items, excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple), signal),
      enabled: isSettingsReady,
      staleTime: Infinity,
      gcTime: 30 * 60_000,
    })),
  })

  const liveGroups = useMemo(() => leadingGroups(live.data?.items ?? [], excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple), [live.data, excludedIds, excludedMarketValueTiers, avgChangeRateUseSimple])
  const days = new Map<string, CalendarDay>((closeDays.data ?? []).map(({ date }, index) => [date, {
    groups: results[index]?.data ?? null,
    indexes: INDEXES.map(({ market, name }) => ({ name, value: indexHistory.data?.find(row => row.market === market && row.snapshotTime.startsWith(date))?.changeRate ?? null })),
  }]))
  // 오늘은 종가가 나오기 전까지 지금 시세로 채운다. 프리마켓에는 지수가 움직이지 않아 비워 둔다.
  if (liveDate !== null && liveDate.startsWith(shownMonth) && closeDays.data && !days.has(liveDate) && session !== '프리마켓') {
    const overviews = summary.data?.marketOverviews
    const items = overviews?.snapshotTime?.startsWith(liveDate) ? overviews.items : []
    days.set(liveDate, { groups: isSettingsReady ? liveGroups : null, indexes: INDEXES.map(({ market, name }) => ({ name, value: items.find(item => item.market === market)?.changeRate ?? null })) })
  }

  const queries = [live, closeDays, indexHistory, ...results]
  const isError = settings.isError || queries.some(query => query.isError)
  const isLoading = live.isLoading || closeDays.isLoading || indexHistory.isLoading || !isSettingsReady
  const retry = () => { void Promise.all([settings.refetchHeatmap(), ...queries.filter(query => query.isError).map(query => query.refetch())]) }
  return {
    days,
    liveDate,
    state: isError ? { status: 'error', retry } : isLoading ? { status: 'loading' } : { status: 'ready' },
    colors,
    isComplete: !isLoading && !isError && results.every(result => result.isSuccess),
  }
}
