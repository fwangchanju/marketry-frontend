import { useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { HomeGroup, HomeMarket } from '@/api/homeSummary'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { LoadNote, MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import MarketTime from '@/components/MarketTime'
import PcPageShell from '@/components/PcPageShell'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useElementSize } from '@/hooks/useElementSize'
import type { MarketColors, MarketDataState } from '@/markets/marketContract'
import { COMPARE_COUNTRY_NAMES, compareFlagOf } from '@/utils/compareCountry'
import { toPctSigned, toShortDate } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import type { HomeEventDay } from '@/utils/homeSchedule'
import { homeMapLayout } from '@/utils/homeMapLayout'
import { marketRoute } from '@/utils/marketRoute'
import { SNAPSHOT_MARKET_LIST, snapshotRoute } from '@/utils/markets'
import { LABEL_LINE_HEIGHT, fitStockLabelForZoom, stockFitBaseFontPx, useFontsVersion } from '@/utils/stockLabelFit'
import { usaShownTime } from '@/utils/usaEarlyClose'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']

// 코스피·코스닥과 날짜·시각이 한 줄에 들어가는 칸 너비.
const MIN_COLUMN_PX = 315
const COLUMN_GAP_PX = 6

// 칸 순서는 다른 화면의 국가 순서와 같다.
const MARKET_ORDER: readonly HomeMarket['market'][] = ['KOREA', ...SNAPSHOT_MARKET_LIST.map(market => market.id)]

// PC 첫 화면 HOME — 네 국가의 지금을 한 칸씩 요약한다(2027-01-02 사용자 결정).
export default function HomeScreen({ state, markets, schedule, isScheduleError, colors }: {
  state: MarketDataState
  markets: readonly HomeMarket[]
  // 받는 동안은 null이다.
  schedule: readonly HomeEventDay[] | null
  // 한국 시간표를 받지 못하면 지연 개장을 알 수 없다.
  isScheduleError: boolean
  colors: MarketColors
}) {
  const columns = MARKET_ORDER.flatMap(id => markets.find(({ market }) => market === id) ?? [])
  return (
    <PcPageShell
      screenshot={{ captureReady: state.status === 'ready' }}
      panel={panelState => (
        <SettingsPanel pageLabel="Home" sheetTabLabel="홈" sheetTabIcon="home" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <div className="settings-empty-message"><span>읽기 전용</span></div>
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <ToolbarModeText label="HOME" />
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 text-ui-white tabular-nums">
            <SchedulePanel days={schedule} isError={isScheduleError} />
            <MarketColumns columns={columns} colorScale={colors.colorScale} />
          </div>
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

// 주요 일정 — 오늘·내일·모레를 한 목록에 날짜순으로 적는다(2027-01-02 사용자 결정). 일정이 없는 날은 적지 않는다.
function SchedulePanel({ days, isError }: { days: readonly HomeEventDay[] | null; isError: boolean }) {
  const shown = days?.filter(day => day.events.length > 0) ?? []
  return (
    <section data-home-schedule aria-labelledby="home-schedule-title" className="shrink-0 bg-ui-surface px-3 pb-2 text-[13px] whitespace-nowrap">
      <h2 id="home-schedule-title" className="m-0 flex h-10 items-center border-b border-ui-border text-[15px] font-bold">주요 일정</h2>
      <div className="min-h-[26px] pt-0.5">
        {shown.flatMap(({ date, label, events }) => events.map((event, index) => (
          <div key={`${date}-${event.market}-${event.title}`} data-home-event className={`flex h-6 items-center gap-2 ${index === 0 ? 'not-first:border-t not-first:border-ui-white/10' : ''}`}>
            <span className={`w-[68px] shrink-0 font-semibold ${label === '오늘' ? 'text-brand' : ''}`}>{index === 0 && <>{label} <span className="font-normal text-ui-muted">{toShortDate(date)}</span></>}</span>
            <span className="w-[38px] shrink-0 text-ui-muted">{event.time ?? '종일'}</span>
            <MarketFlagIcon flag={compareFlagOf(event.market)} className="!h-3.5" />
            <span className="min-w-0 truncate">{event.title}</span>
          </div>
        )))}
        {(days === null || isError) ? <LoadNote state={isError ? 'error' : 'loading'} className="leading-6 text-ui-muted" /> : shown.length === 0 && <span className="leading-6 text-ui-muted">사흘 안에 예정된 일정이 없습니다.</span>}
      </div>
    </section>
  )
}

// 창이 좁으면 칸을 줄이지 않고 국가 수를 앞에서부터 남긴다(2027-01-02 사용자 결정).
function MarketColumns({ columns, colorScale }: { columns: readonly HomeMarket[]; colorScale: ColorScaleConfig }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(ref)
  const count = Math.min(columns.length, Math.max(1, Math.floor((width + COLUMN_GAP_PX) / (MIN_COLUMN_PX + COLUMN_GAP_PX))))
  return (
    <div ref={ref} data-home-markets className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]" style={{ gap: COLUMN_GAP_PX, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
      {columns.slice(0, count).map(column => <MarketColumn key={column.market} column={column} colorScale={colorScale} />)}
    </div>
  )
}

// 국가 한 칸 — 위에서부터 지수와 시각, 대분류 지도(누르면 MAP), 대표 종목, 이달 1위(누르면 CALENDAR).
function MarketColumn({ column, colorScale }: { column: HomeMarket; colorScale: ColorScaleConfig }) {
  const { market, indexes, groups, risers, fallers, monthLeader } = column
  const country = COMPARE_COUNTRY_NAMES[market]
  const time = column.snapshotTime && (market === 'USA' ? usaShownTime(column.snapshotTime) : column.snapshotTime)
  return (
    <section data-home-market={market} aria-label={country} className="relative min-h-0 min-w-0 overflow-hidden bg-ui-surface px-3 pb-1">
      <div className="flex h-full flex-col">
        <div className="flex h-10 shrink-0 items-center gap-[5px] border-b border-ui-border whitespace-nowrap">
          <MarketFlagIcon flag={compareFlagOf(market)} className="!h-4" />
          <div className="flex min-w-0 gap-2 overflow-hidden text-[13px] font-bold tracking-[-0.02em]">
            {indexes.map(index => <span key={index.name}>{index.name}{index.changeRate !== null && <> <RateText value={index.changeRate} colorScale={colorScale} /></>}</span>)}
          </div>
          <MarketTime time={time} colorScale={colorScale} />
        </div>
        {groups.length === 0 ? (
          <div className="relative min-h-0 flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>
        ) : (
          <>
            <GroupMap groups={groups} to={market === 'KOREA' ? marketRoute('/map', 'ALL_STOCK') : snapshotRoute('/map', market)} label={`${country} MAP 열기`} colorScale={colorScale} />
            <div className="grid shrink-0 grid-cols-2 gap-x-3">
              {[risers, fallers].map((stocks, side) => (
                <div key={side}>
                  {stocks.map(stock => (
                    <div key={stock.code} data-home-stock={stock.code} className="flex h-[25px] items-center gap-1 text-[13px] font-semibold whitespace-nowrap">
                      <span className="min-w-0 truncate">{stock.name}</span>
                      <span className="ml-auto font-bold"><RateText value={stock.changeRate} colorScale={colorScale} /></span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
        {monthLeader && (
          <Link data-home-month-leader to={market === 'KOREA' ? '/calendar/korea' : snapshotRoute('/calendar', market)} className="group mt-1.5 flex h-[30px] shrink-0 items-center gap-1.5 border-t border-ui-border text-[13px] whitespace-nowrap text-ui-white no-underline">
            <span className="text-ui-muted">{Number(monthLeader.month.slice(5))}월 1위</span>
            <b className="min-w-0 truncate group-hover:text-brand">{monthLeader.name}</b>
            <b><RateText value={monthLeader.changeRate} colorScale={colorScale} /></b>
            <span aria-hidden="true" className="ml-auto text-ui-muted group-hover:text-brand">›</span>
          </Link>
        )}
      </div>
    </section>
  )
}

function RateText({ value, colorScale }: { value: number; colorScale: ColorScaleConfig }) {
  return <span style={{ color: value === 0 ? 'var(--ui-white)' : resolveHeatmapExtremeColor(value, colorScale) }}>{toPctSigned(value, 1)}</span>
}

// 대분류만 그리는 작은 지도. 지도 전체가 그 국가 MAP으로 가는 링크 하나다.
function GroupMap({ groups, to, label, colorScale }: { groups: readonly HomeGroup[]; to: string; label: string; colorScale: ColorScaleConfig }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const { width, height } = useElementSize(ref)
  const boxes = useMemo(() => homeMapLayout(groups, width, height), [groups, width, height])
  return (
    <Link ref={ref} to={to} aria-label={label} data-home-map className="relative my-2 block min-h-0 flex-1 overflow-hidden no-underline">
      {boxes.map(({ group, ...box }) => (
        <div key={group.name} className="absolute" style={{ left: box.x, top: box.y, width: box.width, height: box.height }}>
          <MapBox group={group} width={box.width} height={box.height} colorScale={colorScale} />
        </div>
      ))}
    </Link>
  )
}

// 글자 맞춤과 색은 MAP 그룹 보기의 박스(GroupBox)와 같다.
function MapBox({ group, width, height, colorScale }: { group: HomeGroup; width: number; height: number; colorScale: ColorScaleConfig }) {
  const fontsVersion = useFontsVersion()
  const rateText = toPctSigned(group.changeRate, 1)
  const fit = useMemo(
    () => fitStockLabelForZoom({ name: group.name, rateText, width, height, baseFont: stockFitBaseFontPx(width, height, true), wantName: true, wantRate: true, market: 'group' }, 1).base,
    // fontsVersion은 글꼴이 늦게 로드돼 글자 폭이 달라졌을 때 다시 계산하려는 값이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [group.name, rateText, width, height, fontsVersion],
  )
  const backgroundColor = resolveHeatmapColor(group.changeRate, colorScale)
  return (
    <div data-home-group={group.name} className="flex h-full w-full flex-col items-center justify-center overflow-hidden" style={{ backgroundColor, color: isLightColor(backgroundColor) ? 'var(--ui-surface)' : 'white' }}>
      {fit.nameLines?.map((line, index) => <span key={`${index}:${line}`} className="whitespace-nowrap" style={{ fontSize: fit.nameSize, lineHeight: LABEL_LINE_HEIGHT }}>{line}</span>)}
      {fit.rateSize !== null && <span style={{ fontSize: fit.rateSize, lineHeight: LABEL_LINE_HEIGHT }}>{rateText}</span>}
    </div>
  )
}
