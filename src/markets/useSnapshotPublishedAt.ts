import { useQuery } from '@tanstack/react-query'
import client from '@/api/client'
import { marketParams } from '@/api/custom'
import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSession } from '@/hooks/useSession'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'
import { INFREQUENT_DATA_CACHE } from '@/hooks/cacheConfig'

// 설정창 맨 아래 시각. MARKETRY 모드는 지금 보이는 MARKETRY 버전을 올린 시각(모두에게 보인다),
// 거래소 칸은 MARKETRY 시각과 상관없어 비운다. 내 기준 모드는 내 기준을 마지막으로 고친 시각이다. 한국의 내 분류 시각과 같은 뜻이다.
export function useSnapshotPublishedAt(market: SnapshotMarket, taxonomy: SnapshotTaxonomy) {
  const { routeSegment } = snapshotMarketInfo(market)
  const { data: session } = useSession()
  const isMine = taxonomy === 'MINE' && session?.authenticated === true
  const query = useQuery({
    queryKey: ['overseas-time', market, isMine ? 'mine' : 'marketry'],
    queryFn: async () => (isMine
      ? (await client.get<{ editedAt: string | null }>('/custom/sectors/edited-at', { params: marketParams(market) })).data.editedAt
      : (await client.get<{ publishedAt: string | null }>(`/${routeSegment}/classification-published-at`)).data.publishedAt),
    enabled: taxonomy !== 'KRX',
    ...INFREQUENT_DATA_CACHE,
  })
  return taxonomy === 'KRX' ? null : query.data ?? null
}
