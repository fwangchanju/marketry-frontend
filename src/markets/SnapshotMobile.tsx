import MobileScreen from '@/components/MobileScreen'
import { useSnapshotMobileData } from '@/markets/useSnapshotMobileData'
import type { SnapshotMarket } from '@/utils/markets'

// 스냅샷 시장의 MOBILE 그룹 등락률 데이터를 공통 화면에 넘긴다.
export default function SnapshotMobile({ market }: { market: SnapshotMarket }) {
  return <MobileScreen data={useSnapshotMobileData(market)} />
}
