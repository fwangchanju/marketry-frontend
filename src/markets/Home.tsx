import { useQuery } from '@tanstack/react-query'
import { getHomeSummary } from '@/api/homeSummary'
import HomeScreen from '@/components/HomeScreen'
import { MARKET_DATA_CACHE } from '@/hooks/cacheConfig'
import { useColorScaleSettings } from '@/hooks/useColorScaleSettings'
import { buildMarketColors } from '@/markets/marketColors'

// PC HOME의 데이터 — 네 국가를 서버가 미리 계산한 요약 하나로 받는다. 누구에게나 DEFAULT 설정으로 계산한 같은 값이다(2027-01-02).
export default function Home() {
  const { data, isError, refetch } = useQuery({ queryKey: ['home-summary'], queryFn: getHomeSummary, ...MARKET_DATA_CACHE })
  const colors = buildMarketColors(useColorScaleSettings({ settingsProfile: 'marketry' }), false)
  return (
    <HomeScreen
      state={data ? { status: 'ready' } : isError ? { status: 'error', retry: () => { void refetch() } } : { status: 'loading' }}
      markets={data ?? []}
      colors={colors}
    />
  )
}
