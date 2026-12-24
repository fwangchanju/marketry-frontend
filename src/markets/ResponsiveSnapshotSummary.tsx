import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import MobileSummaryRedirect from '@/components/MobileSummaryRedirect'
import SnapshotSummary from '@/markets/SnapshotSummary'
import type { SnapshotMarket } from '@/utils/markets'

export default function ResponsiveSnapshotSummary({ market }: { market: SnapshotMarket }) {
  return useIsNarrowScreen() ? <MobileSummaryRedirect /> : <SnapshotSummary key={market} market={market} />
}
