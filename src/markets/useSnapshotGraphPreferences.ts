import { usePageSetting } from '@/hooks/usePageSetting'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import type { SnapshotMarket } from '@/utils/markets'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'

// 스냅샷 시장의 그래프 표시 설정. 한국처럼 모드마다 따로 저장한다(시장.모드.항목, 2026-12-09):
// 내 기준은 임시값이고 설정창의 저장을 눌러야 계정에 저장되며, MARKETRY는 이 브라우저에 바로 저장된다(usePageSetting).
// 비교 시점의 분 수는 저장 대상이 아니라 이 브라우저에만 둔다.
export function useSnapshotGraphPreferences(market: SnapshotMarket, taxonomy: SnapshotTaxonomy) {
  const prefix = SNAPSHOT_MARKETS[market].graphSettingPrefix
  const keyOf = (name: string) => snapshotSettingKey(`${SNAPSHOT_MARKETS[market].settingPrefix}${name}`, taxonomy)
  const [graphMode, setGraphMode] = usePageSetting<'current' | 'delta'>(keyOf('graphMode'), 'current')
  const [groupDepth, setGroupDepth] = usePageSetting(keyOf('graphDepth'), 1)
  const [avgChangeRateUseSimple, setAvgChangeRateUseSimple] = usePageSetting(keyOf('avgChangeRateUseSimple'), false)
  const [beforeMinutes, setBeforeMinutes] = useTransientSetting(`${prefix}beforeMinutes`, 15)
  return { graphMode, setGraphMode, groupDepth, setGroupDepth, avgChangeRateUseSimple, setAvgChangeRateUseSimple, beforeMinutes, setBeforeMinutes }
}

// 설정창 항목이 적어 둔 변경 점 이름을 이 시장 내 기준의 저장 이름으로 바꾼다(내 기준 모드에서만 쓴다).
export function snapshotGraphDraftKeyMap(market: SnapshotMarket): Readonly<Record<string, string>> {
  const prefix = SNAPSHOT_MARKETS[market].settingPrefix
  return { 'groupPage.depth': `${prefix}graphDepth`, 'groupPage.graphMode': `${prefix}graphMode`, 'heatmap.avgChangeRateUseSimple': `${prefix}avgChangeRateUseSimple` }
}
