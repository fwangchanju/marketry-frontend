import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMapReplay } from '@/hooks/useMapReplay'
import { hasSnapshotReplay, snapshotReplaySlotCount, snapshotReplayTimes } from '@/utils/replayTimes'
import client from '@/api/client'
import { useCrossMarketPeriod } from '@/hooks/useCrossMarketPeriod'
import { useSnapshotClassification } from '@/markets/useSnapshotClassification'
import { useSnapshotMarketIndex } from '@/markets/useSnapshotMarketIndex'
import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import type { SnapshotSource } from '@/markets/snapshotSource'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { useMarketStocks } from '@/markets/useMarketStocks'
import { marketQuotesQuery, useMarketPeriodQuotes, useMarketPreviousTradingDay, useMarketQuotes, useMarketSnapshotTimes, type MarketQuoteSnapshot } from '@/markets/useMarketQuotes'
import { buildSnapshotTree, excludePreviousCloseQuotes, findCloseSnapshotTime, staleQuoteQueryState, shouldFilterStaleQuotes } from '@/utils/snapshotTree'
import { snapshotMarketInfo, type SnapshotMarket } from '@/utils/markets'
import { snapshotSettingKey } from '@/utils/snapshotSettingKey'
import { latestCloseTime } from '@/utils/snapshotPick'
import { afterHoursCloseTime, applyAfterHoursBasis, latestSnapshotTime } from '@/utils/afterHoursBasis'
import { useUserPreferences } from '@/hooks/useUserPreferences'
import { useDefaultPreferences } from '@/hooks/useDefaultPreferences'
import { useIsLoggedIn } from '@/hooks/useSession'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import type { ChangeRateChoice } from '@/api/heatmap'
import { INFREQUENT_DATA_CACHE } from '@/hooks/cacheConfig'
import { indexHiddenReason } from '@/utils/indexChange'
import { koreaTimeHelp } from '@/utils/koreaTimeHelp'
import { usaSessionAt } from '@/utils/usaMarketSession'
import { usaShownTime } from '@/utils/usaEarlyClose'

// 화면이 날짜를 직접 정할 때(COMPARE) 넘기는 하루. time이 null이면 최신 시세다. 달력에서 고른 기간은 쓰지 않는다.
export interface SnapshotFixedDay { time: string | null; isResolving: boolean }

// 스냅샷 목록으로 시세를 주는 시장의 화면 데이터(MAP·GRAPH·COMPARE·CALENDAR·MOBILE이 함께 쓴다). 시장마다 다른 값은 SNAPSHOT_MARKETS에서만 온다.
// allowReplay — PC MAP·GRAPH의 하루 재생과 GRAPH·COMPARE·MOBILE GRAPH의 하루 흐름 선에 켠다(텔레그램 캡처는 끈다, 한국과 같다).
export function useSnapshotMarketSummary(market: SnapshotMarket, taxonomy: SnapshotTaxonomy, hideStaleQuotes = false, allowReplay = false, fixedDay: SnapshotFixedDay | null = null): SnapshotSource {
  const { hidesStaleQuotes, currencyUnit, settingPrefix, session, refreshHelp } = SNAPSHOT_MARKETS[market]
  const { routeSegment, badgeLabel } = snapshotMarketInfo(market)
  // 내 기준 모드(관리자)는 MARKETRY에 올리기 전 사본 분류로 그린다.
  const { sectors, classifications } = useSnapshotClassification(market, taxonomy)
  const names = useQuery({ queryKey: [routeSegment, 'names'], queryFn: async () => (await client.get<Record<string, string>>(`/${routeSegment}/stock-names`)).data, ...INFREQUENT_DATA_CACHE })
  const listed = useMarketStocks(market)
  // 이름표에 없는 종목은 번들 목록이면 그 이름, 서버 목록이면 티커로 보인다.
  const stocks = listed.stocks
  // 애프터마켓인데 그날 종가 줄이 아직 없으면 시각 목록을 1분마다 다시 받는다.
  const { closeClock, hasAfterHoursBasis } = SNAPSHOT_MARKETS[market]
  const liveQuotes = useMarketQuotes(market, null)
  const liveSnapshotTime = liveQuotes.data?.snapshotTime ?? null
  const times = useMarketSnapshotTimes(market, true, hasAfterHoursBasis ? afterHoursCloseTime(liveSnapshotTime, closeClock) : null)
  // 날짜·기간은 지도·그래프와 같은 저장소를 쓴다(다른 화면에서 고른 기간이 이어진다).
  const crossPeriod = useCrossMarketPeriod(market, times.data)
  const { select, selectRange } = crossPeriod
  const { selectedTime, rangeStart, isResolving } = fixedDay ? { selectedTime: fixedDay.time, rangeStart: null, isResolving: fixedDay.isResolving } : crossPeriod
  // 하루 재생 — 고른 날짜(없으면 최신 시세의 날짜)에 저장된 정규장 시각을 차례로 보여 준다. 기간 보기에서는 쓰지 않는다.
  const queryClient = useQueryClient()
  const replayDay = (selectedTime ?? liveSnapshotTime)?.slice(0, 10) ?? null
  const replayMarket = allowReplay && hasSnapshotReplay(market) ? market : null
  const replayTimes = useMemo(
    () => (replayMarket !== null && replayDay !== null && rangeStart === null && times.data ? snapshotReplayTimes(replayMarket, times.data, replayDay) : null),
    [replayMarket, replayDay, rangeStart, times.data],
  )
  const replay = useMapReplay({
    times: replayTimes,
    slotCount: replayMarket !== null && replayTimes ? snapshotReplaySlotCount(replayMarket, replayTimes) : 0,
    isFrameReady: time => queryClient.getQueryData(marketQuotesQuery(market, time).queryKey) !== undefined,
    prefetchFrame: time => queryClient.prefetchQuery({ ...marketQuotesQuery(market, time), staleTime: Infinity }),
    clockTimeOf: market === 'USA' ? usaShownTime : undefined,
  })
  const replayTime = replay?.snapshotTime ?? null
  // 애프터마켓 등락률 기준(종가·합산·별도, 한국과 같다). 애프터마켓 시세가 최신일 때만 고를 수 있고(종가·별도는 그날 종가 줄이 들어온 뒤), 그 밖에는 합산(전일 종가 대비 최신)이다.
  // 텔레그램 종가 지도(?capture=mobile&basis=close)는 저장한 선택과 상관없이 종가로 그린다. 종가 줄 목록을 받을 때까지 기다린다.
  const [storedChoice, setStoredChoice] = useTransientSetting<ChangeRateChoice>('heatmap.changeRateMode', 'daily')
  const isCaptureClose = closeClock !== null && isCloseCapture()
  const todayCloseTime = hasAfterHoursBasis && times.data ? afterHoursCloseTime(latestSnapshotTime(times.data, liveSnapshotTime), closeClock) : null
  // 재생하는 동안은 한국과 같이 그날 등락률(전일 종가 대비)로만 보여 준다.
  const basisVisible = selectedTime === null && rangeStart === null && replayTime === null && todayCloseTime !== null
  const isCloseReady = todayCloseTime !== null && times.data?.includes(todayCloseTime) === true
  const choice: ChangeRateChoice = isCaptureClose ? 'close' : basisVisible && isCloseReady && replayTime === null ? storedChoice : 'daily'
  const closeTime = closeClock !== null && times.data ? latestCloseTime(times.data, closeClock) : null
  const closeViewTime = choice === 'close' && selectedTime === null ? closeTime : null
  const quotes = useMarketQuotes(market, replayTime ?? selectedTime ?? closeViewTime, !(isCaptureClose && times.data === undefined), replay?.isOpen ?? false)
  const needsClosePrices = choice === 'afterHours' && closeTime !== null
  const closeQuotes = useMarketQuotes(market, closeTime, needsClosePrices)
  const periodQuotes = useMarketPeriodQuotes(market, rangeStart, selectedTime)
  // 기간이면 기간 등락률 시세를, 아니면 고른 날짜(없으면 최신)의 시세를 쓴다.
  const baseQuotes = useMemo(() => {
    if (rangeStart) return periodQuotes.data
    if (needsClosePrices && quotes.data && closeQuotes.data) return { ...quotes.data, quotes: applyAfterHoursBasis(quotes.data.quotes, closeQuotes.data.quotes) }
    return quotes.data
  }, [rangeStart, periodQuotes.data, needsClosePrices, quotes.data, closeQuotes.data])
  const snapshotTime = quotes.data?.snapshotTime ?? null
  // 장 중에 아직 전일 종가 그대로인 종목을 뺀다(그 시장이 쓰고, 화면이 원할 때만).
  const filtersStale = hideStaleQuotes && hidesStaleQuotes && shouldFilterStaleQuotes(snapshotTime, new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }), rangeStart)
  const previousDay = useMarketPreviousTradingDay(market, snapshotTime?.slice(0, 10) ?? null, filtersStale)
  const previousTime = filtersStale && previousDay.data ? findCloseSnapshotTime(times.data ?? [], previousDay.data) : null
  const previousQuotes = useMarketQuotes(market, previousTime, previousTime !== null)
  const shownQuotes = useMemo(() => {
    if (!filtersStale || !baseQuotes || !quotes.data || !previousQuotes.data) return baseQuotes
    const valid = new Set(excludePreviousCloseQuotes(quotes.data.quotes, previousQuotes.data.quotes).map(quote => quote.stockCode))
    return { ...baseQuotes, quotes: baseQuotes.quotes.filter(quote => valid.has(quote.stockCode)) }
  }, [filtersStale, baseQuotes, quotes.data, previousQuotes.data])
  const staleState = staleQuoteQueryState(filtersStale, times.isLoading || previousDay.isLoading, times.isError, previousTime, previousQuotes.isLoading, previousQuotes.isError)
  const treeOf = useCallback((snapshot: MarketQuoteSnapshot | undefined) => {
    if (!sectors.data || !classifications.data || !snapshot?.snapshotTime || !stocks || !names.data) return []
    return buildSnapshotTree(stocks, sectors.data, classifications.data, names.data, snapshot.quotes, snapshot.snapshotTime, taxonomy === 'MINE')
  }, [sectors.data, classifications.data, names.data, stocks, taxonomy])
  const tree = useMemo(() => treeOf(shownQuotes), [treeOf, shownQuotes])
  const rawIndex = useSnapshotMarketIndex(market, snapshotTime, liveSnapshotTime, rangeStart, times.data)
  // 프리마켓(미국만 있다)과 애프터 별도 보기에서는 지수 막대를 뺀다(indexHiddenReason). 기간 보기는 날짜 단위라 그대로다.
  const indexHidden = indexHiddenReason({
    isPremarket: market === 'USA' && rangeStart === null && snapshotTime !== null && usaSessionAt(snapshotTime) === '프리마켓',
    isAfterHoursOnly: choice === 'afterHours',
  })
  const index = useMemo(() => (indexHidden === null ? rawIndex : {
    ...rawIndex,
    graphIndexItems: [],
    indexBars: rawIndex.indexBars.map(bar => ({ key: bar.key, name: bar.name, value: null, reason: indexHidden })) as typeof rawIndex.indexBars,
  }), [rawIndex, indexHidden])
  // 저장한 설정과 기본값을 받기 전에 그리면 화면이 한 번 바뀌어 보인다(한국과 같이 기다린다).
  const isLoggedIn = useIsLoggedIn()
  const preferences = useUserPreferences()
  const defaults = useDefaultPreferences()
  const isSettingsLoading = defaults.isLoading || (isLoggedIn && !preferences.isLoaded && !preferences.isError)
  const clockTime = market === 'USA' && snapshotTime !== null ? usaShownTime(snapshotTime) : snapshotTime
  const required = [quotes, sectors, classifications, names, listed, ...(needsClosePrices ? [closeQuotes] : [])]
  return {
    market,
    label: badgeLabel,
    tree,
    treeOf,
    snapshotTimes: times.data,
    snapshotTime,
    clockTime,
    liveSnapshotTime,
    rangeStart,
    isPinned: selectedTime !== null,
    replay,
    isReplayPending: replayMarket !== null && rangeStart === null && replay === null && (isResolving || times.isLoading || liveQuotes.isLoading),
    select,
    selectRange,
    rangeExcludedStocks: periodQuotes.excluded.map(stock => ({ stockCode: stock.stockCode, stockName: names.data?.[stock.stockCode] ?? stock.stockCode })),
    isLoading: isSettingsLoading || isResolving || required.some(query => query.isLoading) || periodQuotes.isLoading || staleState.isLoading,
    isError: required.some(query => query.isError) || times.isError || periodQuotes.isError || staleState.isError,
    isIndexLoading: index.isLoading || times.isLoading,
    isIndexFetching: index.isFetching,
    isFetching: quotes.isFetching || sectors.isFetching || classifications.isFetching || index.isFetching,
    graphIndexItems: index.graphIndexItems,
    indexBars: index.indexBars,
    refetchAll: () => Promise.all([...required.map(query => query.refetch()), times.refetch(), ...(previousTime ? [previousQuotes.refetch()] : []), ...(rangeStart ? [periodQuotes.refetch()] : [])]),
    sessionChip: snapshotTime ? session(snapshotTime) : null,
    refreshHelp: [refreshHelp(snapshotTime), koreaTimeHelp(market, clockTime)].filter(Boolean).join('\n'),
    basis: { choice, visible: basisVisible, lockedChoices: isCloseReady ? [] : ['close', 'afterHours'], onChange: setStoredChoice, isCloseView: closeViewTime !== null },
    tabStorageName: 'Summary',
    settingPrefix: snapshotSettingKey(settingPrefix, taxonomy),
    currencyUnit,
    totalCount: stocks?.length ?? 0,
  }
}

// 렌더러(텔레그램 발송)가 ?capture=mobile&basis=close 로 열었는지.
function isCloseCapture(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.get('capture') === 'mobile' && params.get('basis') === 'close'
}
