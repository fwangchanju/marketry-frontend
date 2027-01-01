import { useQueries, useQuery } from '@tanstack/react-query'
import { getMarketTradingSchedule } from '@/api/heatmap'
import { getHomeSummary } from '@/api/homeSummary'
import HomeScreen from '@/components/HomeScreen'
import { INFREQUENT_DATA_CACHE, MARKET_DATA_CACHE } from '@/hooks/cacheConfig'
import { heatmapKeys } from '@/hooks/queryKeys'
import { useColorScaleSettings } from '@/hooks/useColorScaleSettings'
import { useMarketTradingSchedule } from '@/hooks/useMarketTradingSchedule'
import { buildMarketColors } from '@/markets/marketColors'
import { homeSchedule, homeScheduleDates } from '@/utils/homeSchedule'
import { getKstDate } from '@/utils/tradingWindow'

// PC HOME의 데이터 — 네 국가를 서버가 미리 계산한 요약 하나로 받는다. 누구에게나 DEFAULT 설정으로 계산한 같은 값이다(2027-01-02).
export default function Home() {
  const { data, isError, refetch } = useQuery({ queryKey: ['home-summary'], queryFn: getHomeSummary, ...MARKET_DATA_CACHE })
  // 자정이 지나면 날짜도 바뀐다.
  const today = getKstDate(useMarketTradingSchedule().now)
  const koreaDays = useQueries({
    queries: homeScheduleDates(today).map(date => ({ queryKey: heatmapKeys.tradingSchedule(date), queryFn: () => getMarketTradingSchedule(date), ...INFREQUENT_DATA_CACHE })),
  })
  const schedule = koreaDays.some(day => day.isLoading) ? null : homeSchedule(today, new Map(koreaDays.flatMap(({ data: day }) => (day ? [[day.date, day] as const] : []))))
  const colors = buildMarketColors(useColorScaleSettings({ settingsProfile: 'marketry' }), false)
  return (
    <HomeScreen
      state={data ? { status: 'ready' } : isError ? { status: 'error', retry: () => { void refetch() } } : { status: 'loading' }}
      markets={data ?? []}
      schedule={schedule}
      isScheduleError={koreaDays.some(day => day.isError)}
      colors={colors}
    />
  )
}
