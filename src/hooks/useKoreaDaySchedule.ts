import { useQuery } from '@tanstack/react-query'
import { getMarketTradingSchedule } from '@/api/heatmap'
import { INFREQUENT_DATA_CACHE } from './cacheConfig'
import { heatmapKeys } from './queryKeys'

// 고른 날짜(yyyy-MM-dd)의 한국 시간표. 오늘 시간표(useMarketTradingSchedule)와 같은 저장소를 쓴다.
export function useKoreaDaySchedule(date: string | null) {
  return useQuery({
    queryKey: heatmapKeys.tradingSchedule(date ?? ''),
    queryFn: () => getMarketTradingSchedule(date ?? ''),
    enabled: date !== null,
    ...INFREQUENT_DATA_CACHE,
  })
}
