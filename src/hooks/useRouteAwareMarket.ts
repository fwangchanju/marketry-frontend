import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTransientSetting } from './useTransientSetting'
import { marketFromRouteSegment } from '@/utils/marketRoute'
import type { MarketQuery } from '@/types/api'

// 마켓 우선순위: 경로 세그먼트(/map|graph/kospi 등) > 세션스토리지 저장값 > 기본값.
//
// useState(key, routeMarket ?? defaultMarket)처럼 우선순위를 initialValue 하나로 욱여넣으면
// 안 된다 — 저장값이 있으면 그 값이 initialValue를 이기므로
// 브라우저에서는 저장값이 경로를 눌러버린다. 그래서 저장 상태(storedMarket)와 이번 렌더가 실제로 쓰는
// 값(market)을 분리하고, 우선순위 계산 자체는 저장값을 거치지 않고 매 렌더 순수하게 다시 한다.
export function useRouteAwareMarket(
  storageKey: string,
  defaultMarket: MarketQuery,
): [MarketQuery, (market: MarketQuery) => void] {
  const { pathname } = useLocation()
  const [storedMarket, setStoredMarket] = useTransientSetting<MarketQuery>(storageKey, defaultMarket)

  // /map/korea/kospi처럼 코스피·코스닥은 korea 아래에 있으니 마지막 조각을 본다.
  const parts = pathname.split('/')
  const market = marketFromRouteSegment(parts[2] === 'korea' && parts[3] ? parts[3] : parts[2]) ?? storedMarket

  // 경로로 정해진 마켓을 저장해둬야, 마켓 세그먼트가 없는 다음 방문(/sector, /map)에서 폴백으로 쓸 수 있다.
  useEffect(() => {
    if (market !== storedMarket) setStoredMarket(market)
  }, [market, storedMarket, setStoredMarket])

  return [market, setStoredMarket]
}
