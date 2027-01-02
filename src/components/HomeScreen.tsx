import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import type { HomeGroup, HomeIndicator, HomeMarket } from '@/api/homeSummary'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import HeatmapZoom from '@/components/HeatmapZoom'
import TonightGroupIcon from '@/components/icons/TonightGroupIcon'
import { LoadNote, MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import MarketTime from '@/components/MarketTime'
import PcPageShell from '@/components/PcPageShell'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import { HomeLockedSections } from '@/components/settings/HomeLockedSections'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import KoreaNowChips from '@/components/KoreaNowChips'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useElementSize } from '@/hooks/useElementSize'
import type { MarketColors, MarketDataState } from '@/markets/marketContract'
import { COMPARE_COUNTRY_NAMES, compareFlagOf } from '@/utils/compareCountry'
import { toPctSigned } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { useHeatmapLabelZoom } from '@/utils/heatmapLabelZoom'
import type { HomeEvent } from '@/utils/homeSchedule'
import { homeMapLabelPx, homeMapLayout } from '@/utils/homeMapLayout'
import { tickerRows } from '@/utils/homeTicker'
import { marketRoute } from '@/utils/marketRoute'
import { SNAPSHOT_MARKET_LIST, snapshotRoute } from '@/utils/markets'
import { HOME_INDICATORS } from '@/utils/overnightIndicators'
import { textWidth, useFontsVersion } from '@/utils/stockLabelFit'
import { usaShownTime } from '@/utils/usaEarlyClose'

const SECTION_ORDER: SettingsPanelSectionId[] = ['composition']

// 코스피·코스닥과 날짜·시각이 한 줄에 들어가는 칸 너비.
const MIN_COLUMN_PX = 315
const COLUMN_GAP_PX = 6
// 맨 위 줄은 일정과 지표가 늘 보이게 두 칸보다 줄이지 않는다.
const MIN_TOP_COLUMNS = 2

// 전광판이 다음 그룹으로 넘어가는 간격(2027-01-02 사용자 결정)과 흐려졌다 나타나는 시간(ms).
const TICKER_MS = 8000
const TICKER_FADE_MS = 250

const PANEL_TITLE_CLASS = 'm-0 flex h-10 shrink-0 items-center gap-[7px] border-b border-ui-border text-[15px] font-bold whitespace-nowrap'

// 칸 순서는 다른 화면의 국가 순서와 같다.
const MARKET_ORDER: readonly HomeMarket['market'][] = ['KOREA', ...SNAPSHOT_MARKET_LIST.map(market => market.id)]

// PC 첫 화면 HOME — 네 국가의 지금을 한 칸씩 요약한다(2027-01-02 사용자 결정).
export default function HomeScreen({ state, markets, indicators, schedule, isScheduleError, colors }: {
  state: MarketDataState
  markets: readonly HomeMarket[]
  indicators: readonly HomeIndicator[]
  // 받는 동안은 null이다.
  schedule: readonly HomeEvent[] | null
  isScheduleError: boolean
  colors: MarketColors
}) {
  const columns = MARKET_ORDER.flatMap(id => markets.find(({ market }) => market === id) ?? [])
  return (
    <PcPageShell
      screenshot={{ captureReady: state.status === 'ready' }}
      panel={panelState => (
        <SettingsPanel pageLabel="Home" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="composition">
            <HomeLockedSections />
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <ToolbarModeText label="HOME" />
          <KoreaNowChips />
        </div>
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : (
          <HomeBody columns={columns} indicators={indicators} schedule={schedule} isScheduleError={isScheduleError} colorScale={colors.colorScale} />
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

// 위는 네 칸 한 줄(일정·간밤 지표와 아직 정하지 않은 두 칸), 아래는 국가 칸. 두 줄의 칸 너비가 같다(2027-01-02 사용자 결정).
// 창이 좁으면 칸을 줄이지 않고 국가 수를 앞에서부터 남기며, 위 줄도 같이 줄인다.
function HomeBody({ columns, indicators, schedule, isScheduleError, colorScale }: { columns: readonly HomeMarket[]; indicators: readonly HomeIndicator[]; schedule: readonly HomeEvent[] | null; isScheduleError: boolean; colorScale: ColorScaleConfig }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(ref)
  const count = Math.min(columns.length, Math.max(1, Math.floor((width + COLUMN_GAP_PX) / (MIN_COLUMN_PX + COLUMN_GAP_PX))))
  const topCount = Math.max(MIN_TOP_COLUMNS, count)
  const ticker = useTicker(ref)
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col text-[13px] text-ui-white tabular-nums" style={{ gap: COLUMN_GAP_PX }}>
      <div className="grid h-[222px] shrink-0" style={{ gap: COLUMN_GAP_PX, gridTemplateColumns: `repeat(${topCount}, minmax(0, 1fr))` }}>
        <SchedulePanel events={schedule} isError={isScheduleError} />
        <IndicatorPanel indicators={indicators} colorScale={colorScale} />
        {Array.from({ length: topCount - MIN_TOP_COLUMNS }, (_, index) => <div key={index} data-home-vacant className="bg-ui-surface" />)}
      </div>
      <div data-home-markets className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]" style={{ gap: COLUMN_GAP_PX, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {columns.slice(0, count).map(column => <MarketColumn key={column.market} column={column} ticker={ticker} colorScale={colorScale} />)}
      </div>
    </div>
  )
}

interface TickerState {
  turn: number
  isFading: boolean
}

// 네 국가가 같은 박자로 넘어간다. 한 국가의 전광판에 마우스를 올리면 모두 멈춘다(2027-01-02 사용자 결정).
function useTicker(ref: RefObject<HTMLElement | null>): TickerState {
  const [state, setState] = useState<TickerState>({ turn: 0, isFading: false })
  useEffect(() => {
    let fade = 0
    const timer = window.setInterval(() => {
      if (ref.current?.querySelector('[data-home-ticker]:hover')) return
      setState(({ turn }) => ({ turn, isFading: true }))
      fade = window.setTimeout(() => setState(({ turn }) => ({ turn: turn + 1, isFading: false })), TICKER_FADE_MS)
    }, TICKER_MS)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(fade)
    }
  }, [ref])
  return state
}

function TopPanel({ title, note, children, ...rest }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-ui-surface px-3 pb-2.5" {...rest}>
      <h2 className={PANEL_TITLE_CLASS}>
        <TonightGroupIcon group={title} />{title}
        {note && <span className="ml-auto text-[12px] font-normal text-ui-muted">{note}</span>}
      </h2>
      {children}
    </section>
  )
}

// 날짜·시각·국기·일정 사이는 모두 16px이고, 칸 너비는 고정하지 않고 글자에 맞춘다(2027-01-02 사용자 결정).
function SchedulePanel({ events, isError }: { events: readonly HomeEvent[] | null; isError: boolean }) {
  return (
    <TopPanel title="주요 일정" data-home-schedule>
      <ScrollArea overlay scrollLabel="주요 일정" className="min-h-0 flex-1">
        {events === null || isError ? (
          <LoadNote state={isError ? 'error' : 'loading'} className="leading-7 text-ui-muted" />
        ) : events.length === 0 ? (
          <span className="leading-7 text-ui-muted">예정된 일정이 없습니다.</span>
        ) : (
          <div className="grid grid-cols-[auto_auto_auto_minmax(0,1fr)] gap-x-4 pt-0.5 whitespace-nowrap">
            {events.map(event => (
              <div key={event.key} data-home-event className={`col-span-full grid h-6 grid-cols-subgrid items-center ${event.isFirstOfDay ? 'not-first:border-t not-first:border-ui-white/10' : ''}`}>
                <span className="text-ui-muted">{event.isFirstOfDay && event.dateLabel}</span>
                <span className="text-center text-ui-muted">{event.time}</span>
                <MarketFlagIcon flag={event.flag} className="!h-3.5" />
                <span className="truncate">{event.title}</span>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </TopPanel>
  )
}

// 방문자도 보는 화면이라 전일 대비만 적는다. 20시 대비는 관리자가 보는 TONIGHT에만 있다(2027-01-02 사용자 결정).
function IndicatorPanel({ indicators, colorScale }: { indicators: readonly HomeIndicator[]; colorScale: ColorScaleConfig }) {
  const half = HOME_INDICATORS.length / 2
  return (
    <TopPanel title="간밤 해외 지표" note="전일 대비" data-home-indicators>
      {indicators.length === 0 ? (
        <div className="relative min-h-0 flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>
      ) : (
        <div className="relative grid min-h-0 flex-1 grid-cols-2 gap-x-6 font-semibold whitespace-nowrap after:absolute after:top-2.5 after:bottom-0.5 after:left-1/2 after:border-l after:border-ui-white/12 after:content-['']">
          {[HOME_INDICATORS.slice(0, half), HOME_INDICATORS.slice(half)].map((labels, side) => (
            <div key={side} className="flex min-h-0 min-w-0 flex-col justify-evenly pt-0.5">
              {labels.map(({ code, name }) => {
                const indicator = indicators.find(item => item.code === code)
                return (
                  <div key={code} data-home-indicator={code} className="flex items-center gap-1">
                    <span className="min-w-0 truncate">{name}</span>
                    <span className="ml-auto font-bold">{indicator ? <RateText value={indicator.changeRate} decimals={2} colorScale={colorScale} /> : '-'}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </TopPanel>
  )
}

// 국가 한 칸 — 위에서부터 지수와 시각(누르면 MAP), 대분류 지도, 전광판, 이달 1위(누르면 CALENDAR).
function MarketColumn({ column, ticker, colorScale }: { column: HomeMarket; ticker: TickerState; colorScale: ColorScaleConfig }) {
  const { market, indexes, groups, monthLeader } = column
  const country = COMPARE_COUNTRY_NAMES[market]
  const time = column.snapshotTime && (market === 'USA' ? usaShownTime(column.snapshotTime) : column.snapshotTime)
  return (
    <section data-home-market={market} aria-label={country} className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-ui-surface px-3">
      <Link to={market === 'KOREA' ? marketRoute('/map', 'ALL_STOCK') : snapshotRoute('/map', market)} aria-label={`${country} MAP 열기`} data-home-map-link className="group flex h-9 shrink-0 items-center gap-[5px] whitespace-nowrap text-ui-white no-underline">
        <MarketFlagIcon flag={compareFlagOf(market)} className="!h-4" />
        <div className={`flex min-w-0 overflow-hidden text-[15px] font-bold ${indexes.length > 1 ? 'gap-1.5 tracking-[-0.04em]' : 'tracking-[-0.02em]'}`}>
          {indexes.map(index => <span key={index.name}><span className="group-hover:text-brand">{index.name}</span>{index.changeRate !== null && <> <RateText value={index.changeRate} colorScale={colorScale} /></>}</span>)}
        </div>
        <MarketTime time={time} colorScale={colorScale} />
      </Link>
      {groups.length === 0 ? (
        <div className="relative min-h-0 flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>
      ) : (
        <>
          <GroupMap groups={groups} market={market} label={`${country} 그룹 지도`} colorScale={colorScale} />
          <GroupTicker groups={groups} ticker={ticker} colorScale={colorScale} />
        </>
      )}
      {monthLeader && (
        <Link data-home-month-leader to={market === 'KOREA' ? '/calendar/korea' : snapshotRoute('/calendar', market)} className="group mt-[3px] flex h-[33px] shrink-0 items-center gap-1.5 border-t border-ui-border whitespace-nowrap text-ui-white no-underline">
          <span className="text-ui-muted">{Number(monthLeader.month.slice(5))}월 1위</span>
          <b className="min-w-0 truncate group-hover:text-brand">{monthLeader.name}</b>
          <b><RateText value={monthLeader.changeRate} colorScale={colorScale} /></b>
          <span aria-hidden="true" className="ml-auto text-ui-muted group-hover:text-brand">›</span>
        </Link>
      )}
    </section>
  )
}

// 이 크기보다 작게는 줄이지 않는다.
const MIN_TICKER_FONT_PX = 9

// 전광판 — `그룹 등락률 › 대표 종목 등락률` 세 줄. 꺾쇠는 네 국가 모두 칸의 한가운데이고, 마우스를 올린 줄만 밝아진다(2027-01-02 사용자 결정).
function GroupTicker({ groups, ticker, colorScale }: { groups: readonly HomeGroup[]; ticker: TickerState; colorScale: ColorScaleConfig }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(ref)
  const fontsVersion = useFontsVersion()
  const rows = tickerRows(groups, ticker.turn)
  const names = rows.flatMap(({ name, leadingStock }) => [name, leadingStock.name]).join('|')
  // 칸을 넘는 아주 긴 이름만 글자를 줄여 자르지 않는다(2027-01-02 사용자 결정).
  useLayoutEffect(() => {
    for (const element of ref.current?.querySelectorAll<HTMLElement>('[data-ticker-name]') ?? []) {
      element.style.fontSize = ''
      let size = parseFloat(getComputedStyle(element).fontSize)
      while (element.scrollWidth > element.clientWidth && size > MIN_TICKER_FONT_PX) {
        size -= 0.5
        element.style.fontSize = `${size}px`
      }
    }
  }, [names, width, fontsVersion])
  return (
    <div ref={ref} data-home-ticker className={`shrink-0 pb-[3px] tracking-[-0.03em] transition-opacity duration-250 motion-reduce:transition-none ${ticker.isFading ? 'opacity-0' : ''}`}>
      {rows.map(({ name, changeRate, leadingStock }) => (
        <div key={name} data-home-ticker-row={name} className="-mx-[7px] grid h-6 grid-cols-[minmax(0,1fr)_8px_minmax(0,1fr)] items-center gap-x-3 px-[7px] whitespace-nowrap hover:bg-ui-white/10">
          <TickerCell name={name} rate={changeRate} className="text-ui-muted" colorScale={colorScale} />
          <svg viewBox="0 0 8 12" aria-hidden="true" className="h-3 w-2 text-ui-muted"><path d="M2 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth={1.5} /></svg>
          <TickerCell name={leadingStock.name} rate={leadingStock.changeRate} className="font-semibold" colorScale={colorScale} />
        </div>
      ))}
    </div>
  )
}

function TickerCell({ name, rate, className, colorScale }: { name: string; rate: number; className: string; colorScale: ColorScaleConfig }) {
  return (
    <span className="flex min-w-0 items-center gap-[3px]">
      <span data-ticker-name className={`min-w-0 truncate ${className}`}>{name}</span>
      <span className="ml-auto font-bold"><RateText value={rate} colorScale={colorScale} /></span>
    </span>
  )
}

// 적히는 자리에서 0이면 부호와 색이 없다.
function RateText({ value, decimals = 1, colorScale }: { value: number; decimals?: number; colorScale: ColorScaleConfig }) {
  const shown = Number(value.toFixed(decimals)) || 0
  return <span style={{ color: shown === 0 ? 'var(--ui-white)' : resolveHeatmapExtremeColor(shown, colorScale) }}>{toPctSigned(shown, decimals)}</span>
}

// 대분류만 그리는 작은 지도. MAP처럼 휠로 확대하고 끌어서 옮긴다. 그룹을 눌러도 이동하지 않는다(2027-01-02 사용자 결정).
function GroupMap({ groups, market, label, colorScale }: { groups: readonly HomeGroup[]; market: string; label: string; colorScale: ColorScaleConfig }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width, height } = useElementSize(ref)
  const boxes = useMemo(() => homeMapLayout(groups, width, height), [groups, width, height])
  return (
    <div ref={ref} role="group" aria-label={label} data-home-map className="relative -mx-0.5 mb-1 min-h-0 flex-1 overflow-hidden">
      <HeatmapZoom width={width} height={height} resetKey={market}>
        {boxes.map(({ group, ...box }) => (
          <div key={group.name} className="absolute" style={{ left: box.x, top: box.y, width: box.width, height: box.height }}>
            <MapBox group={group} width={box.width} height={box.height} colorScale={colorScale} />
          </div>
        ))}
      </HeatmapZoom>
    </div>
  )
}

// 그룹 사이 틈 4px의 절반.
const BOX_INSET_PX = 2

// 판은 통째로 확대되므로 틈과 글자는 배율로 나눠, 확대해도 화면에서 틈 4px·글자 15px을 넘지 않게 한다. 확대하면 숨었던 작은 그룹의 이름이 나타난다.
function MapBox({ group, width, height, colorScale }: { group: HomeGroup; width: number; height: number; colorScale: ColorScaleConfig }) {
  const zoom = useHeatmapLabelZoom()
  const fontsVersion = useFontsVersion()
  const rateText = toPctSigned(Number(group.changeRate.toFixed(1)) || 0, 1)
  const fontPx = useMemo(
    () => homeMapLabelPx(size => Math.max(textWidth(group.name, size), textWidth(rateText, size)), width * zoom, height * zoom, zoom),
    // fontsVersion은 글꼴이 늦게 로드돼 글자 폭이 달라졌을 때 다시 계산하려는 값이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [group.name, rateText, width, height, zoom, fontsVersion],
  )
  const backgroundColor = resolveHeatmapColor(group.changeRate, colorScale)
  return (
    <div className="h-full w-full" style={{ padding: BOX_INSET_PX / zoom }}>
      <div data-home-group={group.name} className="flex h-full w-full flex-col items-center justify-center overflow-hidden leading-[1.2] whitespace-nowrap" style={{ backgroundColor, color: isLightColor(backgroundColor) ? 'var(--ui-surface)' : 'white', fontSize: fontPx === null ? undefined : fontPx / zoom }}>
        {fontPx !== null && <><span className="font-semibold">{group.name}</span><span>{rateText}</span></>}
      </div>
    </div>
  )
}
