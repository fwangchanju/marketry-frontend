import type { MarketScreenData } from '@/markets/marketContract'
import { SECTOR_KOREA } from '@/utils/sheetRoutes'
import { SNAPSHOT_REFRESH_HELP } from '@/components/NavBarPageActions'
import NxtOnlyNotice from '@/components/NxtOnlyNotice'
import DatePicker from '@/components/DatePicker'
import { MarketSessionGroup, TradingSessionChip } from '@/components/ToolbarControls'
import { useKoreaSettings } from '@/markets/useKoreaSettings'
import { MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO, toSnapshotDateLabel } from '@/utils/format'
import { resolveHeatmapColor } from '@/utils/heatmapColorScale'
import { listOnlySessionOf } from '@/utils/listOnlySession'
import { collectItems } from '@/utils/sectorAverage'
import type { MarketQuery } from '@/types/api'

const KOREA_LABELS: Record<MarketQuery, string> = { ALL_STOCK: 'KOREA', KOSPI: 'KOSPI', KOSDAQ: 'KOSDAQ' }
type KoreaSettings = ReturnType<typeof useKoreaSettings>

// 한국의 값을 공통 모양으로 바꾼다. PC와 MOBILE이 함께 쓴다.
export function koreaMarketData(settings: KoreaSettings, indexBars: MarketScreenData['indexBars'], isLoading: boolean): MarketScreenData {
  const { market, settingsModalProps, data, rootNodes, isError, refetchHeatmap, isRefetchingHeatmap, pinnedSnapshotTime, rangeStartTime, rangeExcludedStocks, changeRateChoice, colorScale, nxtOnly, nxtOnlyWindow, liveSnapshotTime, onChangePinnedSnapshotTime, onSelectRange, isAfterHoursControlsVisible, isAfterHoursSelectable, onChangeChangeRateMode, replay, isReplayPending, regularOpen, clockTime } = settings
  const isPastSnapshot = pinnedSnapshotTime !== undefined
  return {
    id: 'KOREA',
    label: KOREA_LABELS[market],
    currencyUnit: '원',
    tree: rootNodes,
    indexBars,
    state: isLoading ? { status: 'loading' } : isError ? { status: 'error', retry: refetchHeatmap } : { status: 'ready' },
    refresh: { run: refetchHeatmap, isRunning: isRefetchingHeatmap, help: SNAPSHOT_REFRESH_HELP },
    // 종가 지도는 정규장이 끝난 시점의 지도라서, 지금이 애프터마켓이어도 시간대 글자는 "장 마감"로 둔다.
    session: <MarketSessionGroup holidayColor={resolveHeatmapColor(5, colorScale)} session={<TradingSessionChip session={changeRateChoice === 'close' ? '장 마감' : undefined} snapshotDate={data?.snapshotTime?.slice(0, 10) ?? null} />} basis={{ visible: isAfterHoursControlsVisible, choice: changeRateChoice, lockedChoices: isAfterHoursSelectable ? [] : ['afterHours'], onChange: onChangeChangeRateMode }} />,
    period: {
      snapshotTime: data?.snapshotTime ?? null,
      clockTime,
      liveSnapshotTime,
      isPast: isPastSnapshot,
      rangeStart: isPastSnapshot && pinnedSnapshotTime ? rangeStartTime ?? null : null,
      excludedStocks: rangeExcludedStocks,
      clear: () => onChangePinnedSnapshotTime(null),
      replay,
      isReplayPending,
      // 지금 시세를 보는데 그날 정규장 시세가 아직 없으면 프리마켓이다(지연 개장일에도 맞는다). MOBILE MAP은 하루 재생이 늘 없어서 시각도 본다.
      listOnlySession: listOnlySessionOf({ isPremarket: Boolean(data?.snapshotTime) && (data?.snapshotTime?.slice(11, 16) ?? '') <= regularOpen && replay === null && !isReplayPending, choice: changeRateChoice, isPast: isPastSnapshot, isReplaying: replay?.isOpen ?? false }),
      picker: (
        <DatePicker
                  market={market}
                  holidayColor={resolveHeatmapColor(5, colorScale)}
                  viewedSnapshotTime={data?.snapshotTime ?? null}
                  liveSnapshotTime={liveSnapshotTime}
                  onSelectSnapshotTime={onChangePinnedSnapshotTime}
                  onSelectRange={onSelectRange}
                  rangeStartTime={rangeStartTime}
                  isPast={isPastSnapshot}
                >
                  <span className={data?.snapshotTime || rangeStartTime ? undefined : 'invisible'}>
                    {toSnapshotDateLabel(rangeStartTime ?? data?.snapshotTime ?? MARKET_MAP_SNAPSHOT_PLACEHOLDER_ISO)}
                  </span>
                  {isPastSnapshot && rangeStartTime && pinnedSnapshotTime && <span>~ {toSnapshotDateLabel(pinnedSnapshotTime)}</span>}
                </DatePicker>
      ),
    },
    isMineEmpty: settingsModalProps.taxonomy === 'MINE' && rootNodes.every(node => collectItems(node).length === 0),
    mineSetupPath: SECTOR_KOREA,
    features: {
      subMarkets: [{ id: 'KOSPI', label: '코스피' }, { id: 'KOSDAQ', label: '코스닥' }],
      afterHours: true,
      timeWindowNotice: <NxtOnlyNotice active={nxtOnly && nxtOnlyWindow !== null && !isPastSnapshot && rangeStartTime === undefined} window={nxtOnlyWindow} ready={!isLoading && !isError && Boolean(data?.snapshotTime)} nodes={rootNodes} />,
      exchangeTaxonomy: true,
    },
  }
}
