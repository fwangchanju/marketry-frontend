import type { MarketId } from '@/markets/marketContract'
import { KOREA_FLAG, flagOfSnapshotMarket } from '@/utils/marketFlag'

export const COMPARE_COUNTRY_NAMES: Record<MarketId, string> = { KOREA: '한국', JAPAN: '일본', TAIWAN: '대만', USA: '미국' }
export const compareFlagOf = (id: MarketId) => (id === 'KOREA' ? KOREA_FLAG : flagOfSnapshotMarket(id))
