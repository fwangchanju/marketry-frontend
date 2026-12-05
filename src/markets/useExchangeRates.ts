import { useQuery } from '@tanstack/react-query'
import client from '@/api/client'
import type { ExchangeRate } from '@/utils/exchangeRate'
import type { SnapshotMarket } from '@/utils/markets'

// 서버가 받아 둔 시장별 원화 환율. 서버는 매시 다시 받으므로 한 시간 동안은 다시 묻지 않는다. 실패하면 화면이 고정값을 쓴다.
export function useExchangeRates() {
  return useQuery({
    queryKey: ['exchange-rates'],
    queryFn: async () => (await client.get<Partial<Record<SnapshotMarket, ExchangeRate>>>('/exchange-rates')).data,
    staleTime: 60 * 60_000,
    retry: false,
  })
}
