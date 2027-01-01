import { useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { HomeGroup, HomeMarket } from '@/api/homeSummary'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import PcPageShell from '@/components/PcPageShell'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import { useElementSize } from '@/hooks/useElementSize'
import type { MarketColors, MarketDataState } from '@/markets/marketContract'
import { COMPARE_COUNTRY_NAMES, compareFlagOf } from '@/utils/compareCountry'
import { toPctSigned, toSnapshotDateLabel } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { homeMapLayout } from '@/utils/homeMapLayout'
import { marketRoute } from '@/utils/marketRoute'
import { SNAPSHOT_MARKET_LIST, snapshotRoute } from '@/utils/markets'
import { LABEL_LINE_HEIGHT, fitStockLabelForZoom, stockFitBaseFontPx, useFontsVersion } from '@/utils/stockLabelFit'
import { usaShownTime } from '@/utils/usaEarlyClose'

const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']

// 칸 순서는 다른 화면의 국가 순서와 같다.
const MARKET_ORDER: readonly HomeMarket['market'][] = ['KOREA', ...SNAPSHOT_MARKET_LIST.map(market => market.id)]

// PC 첫 화면 HOME — 네 국가의 지금을 한 칸씩 요약한다(2027-01-02 사용자 결정).
export default function HomeScreen({ state, markets, colors }: { state: MarketDataState; markets: readonly HomeMarket[]; colors: MarketColors }) {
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
          <div data-home-markets className="grid min-h-0 flex-1 grid-cols-4 grid-rows-[minmax(0,1fr)] gap-1.5 text-ui-white tabular-nums">
            {columns.map(column => <MarketColumn key={column.market} column={column} colorScale={colors.colorScale} />)}
          </div>
        )}
      </div>
      <DisclaimerFooter />
    </PcPageShell>
  )
}

// 국가 한 칸 — 위에서부터 지수와 시각, 대분류 지도(누르면 MAP), 대표 종목, 이달 1위(누르면 CALENDAR).
function MarketColumn({ column, colorScale }: { column: HomeMarket; colorScale: ColorScaleConfig }) {
  const { market, indexes, groups, risers, fallers, monthLeader } = column
  const country = COMPARE_COUNTRY_NAMES[market]
  const time = column.snapshotTime && (market === 'USA' ? usaShownTime(column.snapshotTime) : column.snapshotTime)
  // 12-30 (수) — 연도는 빼고 요일을 둔다(2027-01-02 사용자 결정).
  const date = time ? toSnapshotDateLabel(time).slice(5) : null
  const clock = time?.slice(11, 16)
  return (
    <section data-home-market={market} aria-label={country} className="@container relative min-h-0 min-w-0 overflow-hidden bg-ui-surface px-3 pb-1">
      <div className="flex h-full flex-col">
        <div className="flex h-10 shrink-0 items-center gap-[5px] border-b border-ui-border whitespace-nowrap">
          <MarketFlagIcon flag={compareFlagOf(market)} className="!h-4 @max-[240px]:!h-[13px]" />
          <div className={`flex min-w-0 overflow-hidden text-[13px] font-bold tracking-[-0.02em] ${indexes.length > 1 ? 'gap-2 @max-[240px]:gap-[5px] @max-[240px]:text-[11.5px] @max-[240px]:tracking-[-0.05em]' : ''}`}>
            {indexes.map(index => <span key={index.name}>{index.name}{index.changeRate !== null && <> <RateText value={index.changeRate} colorScale={colorScale} /></>}</span>)}
          </div>
          {time && <span data-home-time className="ml-auto shrink-0 text-right text-[11px] leading-3 text-ui-muted @max-[240px]:hidden">{date}<br />{clock}</span>}
        </div>
        {/* 칸이 좁으면 시각을 지수 아래 한 줄로 내린다. */}
        {time && <div className="hidden shrink-0 pt-2 text-[12px] leading-4 whitespace-nowrap text-ui-muted @max-[240px]:block">{date} {clock}</div>}
        {groups.length === 0 ? (
          <div className="relative min-h-0 flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>
        ) : (
          <>
            <GroupMap groups={groups} to={market === 'KOREA' ? marketRoute('/map', 'ALL_STOCK') : snapshotRoute('/map', market)} label={`${country} MAP 열기`} colorScale={colorScale} />
            <div className="grid shrink-0 grid-cols-2 gap-x-3 @max-[240px]:grid-cols-1">
              {[risers, fallers].map((stocks, side) => (
                <div key={side} className={side === 1 ? '@max-[240px]:border-t @max-[240px]:border-ui-white/10' : undefined}>
                  {stocks.map(stock => (
                    <div key={stock.code} data-home-stock={stock.code} className="flex h-[25px] items-center gap-1 text-[13px] font-semibold whitespace-nowrap @max-[240px]:h-[22px]">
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
          <Link data-home-month-leader to={market === 'KOREA' ? '/calendar/korea' : snapshotRoute('/calendar', market)} className="group mt-1.5 flex h-[30px] shrink-0 items-center gap-1.5 border-t border-ui-border text-[13px] whitespace-nowrap text-ui-white no-underline @max-[240px]:gap-1 @max-[240px]:text-[12px] @max-[240px]:tracking-[-0.03em]">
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
