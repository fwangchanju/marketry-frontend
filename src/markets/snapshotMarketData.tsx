import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import type { MarketScreenData } from '@/markets/marketContract'
import MarketDatePicker from '@/components/MarketDatePicker'
import { MarketSessionGroup } from '@/components/ToolbarControls'

import { listOnlySessionOf } from '@/utils/listOnlySession'
import { usaSessionAt } from '@/utils/usaMarketSession'
import { collectItems } from '@/utils/sectorAverage'
import { snapshotRoute } from '@/utils/markets'
import type { SnapshotSource } from '@/markets/snapshotSource'

// 스냅샷 시장의 값을 공통 모양으로 바꾼다. PC와 MOBILE이 함께 쓴다.
export function snapshotMarketData(source: SnapshotSource, taxonomy: SnapshotTaxonomy, holidayColor: string, isLoading: boolean): MarketScreenData {
  const { market, label, currencyUnit, tree, indexBars, isError, isFetching, refetchAll, refreshHelp, sessionChip, snapshotTime, clockTime, liveSnapshotTime, rangeStart, rangeExcludedStocks, select, selectRange, basis } = source
  // 종가 기준 화면(애프터마켓 중 종가 줄을 보는 것)은 지난 날짜를 고른 것이 아니라 같은 날 기준만 바꾼 것이다.
  // 재생 중에는 지금 보이는 시각이 아니라 고른 날짜로 판단한다(오늘을 재생해도 지난 날짜 보기가 아니다).
  const isPastSnapshot = rangeStart !== null || (source.replay?.isOpen
    ? source.isPinned
    : snapshotTime !== null && liveSnapshotTime !== null && snapshotTime !== liveSnapshotTime && basis.isCloseView === false)
  return {
    id: market,
    label,
    currencyUnit,
    tree,
    indexBars,
    state: isLoading ? { status: 'loading' } : isError ? { status: 'error', retry: () => { void refetchAll() } } : { status: 'ready' },
    refresh: { run: () => { void refetchAll() }, isRunning: isFetching, help: refreshHelp },
    session: <MarketSessionGroup holidayColor={holidayColor} session={sessionChip} basis={{ visible: basis.visible, choice: basis.choice, lockedChoices: basis.lockedChoices, onChange: basis.onChange }} />,
    period: {
      snapshotTime,
      clockTime,
      liveSnapshotTime,
      isPast: isPastSnapshot,
      rangeStart,
      excludedStocks: rangeExcludedStocks,
      clear: () => select(null),
      replay: source.replay,
      isReplayPending: source.isReplayPending,
      listOnlySession: listOnlySessionOf({ isPremarket: market === 'USA' && snapshotTime !== null && usaSessionAt(snapshotTime) === '프리마켓', choice: basis.choice, isPast: isPastSnapshot, isReplaying: source.replay?.isOpen ?? false }),
      picker: <MarketDatePicker market={market} snapshotTime={snapshotTime} liveTime={liveSnapshotTime} rangeStart={rangeStart} holidayColor={holidayColor} onSelect={select} onSelectRange={selectRange} />,
    },
    isMineEmpty: taxonomy === 'MINE' && tree.every(node => collectItems(node).length === 0),
    mineSetupPath: snapshotRoute('/sector', market),
    features: { subMarkets: null, afterHours: false, timeWindowNotice: null, exchangeTaxonomy: taxonomy === 'KRX' },
  }
}
