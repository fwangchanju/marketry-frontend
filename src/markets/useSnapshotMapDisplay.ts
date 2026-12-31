import type { FilteredHeatmapSectorNode } from '@/hooks/useFilteredHeatmap'
import { useDepthMetric } from '@/hooks/useDepthMetric'
import { useTopPickSectorKeys } from '@/hooks/useTopPickSectorKeys'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import type { SnapshotMapPreferences } from '@/utils/japanMapSettings'
import { mapTileMethod } from '@/utils/mapStretch'
import type { SnapshotMarket } from '@/utils/markets'

// 스냅샷 시장의 지도에 무엇을 적을지 — MAP과, MOBILE GRAPH에서 MAP으로 밀 때의 미리보기가 같은 값을 써야 도착한 뒤 그림이 바뀌지 않는다.
export function useSnapshotMapDisplay({ market, preferences, filteredRootNodes, availableMaxDepth }: {
  market: SnapshotMarket
  preferences: SnapshotMapPreferences
  filteredRootNodes: FilteredHeatmapSectorNode[]
  availableMaxDepth: number
}) {
  const { mapDepth, fixed } = SNAPSHOT_MARKETS[market]
  const [depthMetric, setDepthMetric] = useDepthMetric()
  const topPickMaxSelectableDepth = preferences.maxDepth === null ? Math.max(mapDepth, availableMaxDepth) : preferences.maxDepth
  const topPickSectorKeys = useTopPickSectorKeys({ nodes: filteredRootNodes, enabled: preferences.topPickEnabled, depth: preferences.topPickDepth, maxDepth: topPickMaxSelectableDepth, count: preferences.topPickCount, metric: depthMetric })
  const depthRange: [number, number] = [preferences.depthMetricMinIndex, preferences.depthMetricMaxIndex]
  const metricRange = (metric: typeof depthMetric) => (depthMetric === metric ? depthRange : null)
  return {
    // 업종 단계를 끄면 박스를 묶지 않고 종목만 그린다.
    maxDepth: preferences.sectorLevelEnabled ? preferences.maxDepth : 0,
    topPickMaxSelectableDepth,
    depthMetric,
    setDepthMetric,
    heatmap: {
      marketValueDepthRange: metricRange('marketValue'),
      weightedAvgDepthRange: metricRange('weightedAvgChangeRate'),
      simpleAvgDepthRange: metricRange('simpleAvgChangeRate'),
      upDownCountDepthRange: metricRange('upDownCount'),
      tile: mapTileMethod(),
      labelMinAreaPercent: fixed.boxLabelMinAreaPercent,
      decimalPlaces: preferences.decimalPlaces,
      topPickSectorKeys,
    },
  }
}
