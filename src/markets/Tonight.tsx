import { useQuery } from '@tanstack/react-query'
import { getOvernightIndicators } from '@/api/overnightIndicators'
import TonightScreen from '@/components/TonightScreen'
import { useColorScaleSettings } from '@/hooks/useColorScaleSettings'
import { buildMarketColors } from '@/markets/marketColors'

// 서버가 5분마다 새로 받는다.
const REFRESH_MS = 5 * 60_000

// TONIGHT의 데이터 — 요청은 하나다.
export default function Tonight() {
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ['overnight-indicators'],
    queryFn: getOvernightIndicators,
    staleTime: 60_000,
    refetchInterval: REFRESH_MS,
  })
  const colors = buildMarketColors(useColorScaleSettings({ settingsProfile: 'marketry' }), false)
  const night = data?.start && data.end && data.regularOpen && data.regularClose
    ? { start: data.start, end: data.end, regularOpen: data.regularOpen, regularClose: data.regularClose }
    : null
  return (
    <TonightScreen
      state={data ? { status: 'ready' } : isError ? { status: 'error', retry: () => { void refetch() } } : { status: 'loading' }}
      night={night}
      indicators={data?.indicators ?? []}
      receivedAt={dataUpdatedAt}
      colors={colors}
    />
  )
}
