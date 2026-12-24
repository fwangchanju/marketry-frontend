import { useQueryClient } from '@tanstack/react-query'
import MarketryPublishControls from '@/components/MarketryPublishControls'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'

// 일본·대만·미국 MARKETRY 업데이트·롤백. 한국과 같은 부품이고, 올리거나 되돌리면 이 시장의 MARKETRY 자료와 설정창 시각을 다시 받는다.
export default function SnapshotPublishControls({ market }: { market: SnapshotMarket }) {
  const queryClient = useQueryClient()
  const { routeSegment } = snapshotMarketInfo(market)
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: [routeSegment] }), queryClient.invalidateQueries({ queryKey: ['edited-time', market] })])
  return <MarketryPublishControls market={market} onChanged={refresh} />
}
