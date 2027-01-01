import { GRAPH_NAME_CELL_CLASS } from '@/components/graphNameStyle'
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import ChangeRateBar from '@/components/ChangeRateBar'
import CalendarDirectionButton from '@/components/CalendarDirectionButton'
import CompareLeadButton from '@/components/CompareLeadButton'
import CompareTime from '@/components/CompareTime'
import CountryLeaders from '@/components/CountryLeaders'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import FlowCursor from '@/components/FlowCursor'
import FlowLine from '@/components/FlowLine'
import FlowWithValue from '@/components/FlowWithValue'
import GraphFlowButton from '@/components/GraphFlowButton'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import PcPageShell from '@/components/PcPageShell'
import RankBarTrack from '@/components/RankBarTrack'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import type { MarketColors, MarketDataState, MarketId } from '@/markets/marketContract'
import { buildCompareRows, type CompareCell } from '@/utils/compareRows'
import type { UsaLead } from '@/utils/compareUsaDay'
import type { FlowSeries } from '@/utils/dayFlow'
import { flowSlotAt, hideFlowCursor, placeFlowCursor } from '@/utils/flowCursor'
import { resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { COMPARE_COUNTRY_NAMES, compareFlagOf } from '@/utils/compareCountry'
import { testMenu } from '@/utils/marketMenu'
import type { RateDirection } from '@/utils/leadingGroups'
import { buildRankAxis, RANK_AXIS_BREAK_GAP_PX } from '@/utils/rankAxis'

// 네 국가를 나란히 보는 두 화면 — 비교 표(COMPARE)와 주도 종목(COUNTRY).
export type ComparePage = 'COMPARE' | 'COUNTRY'

export interface CompareColumn {
  id: MarketId
  // 이 칸의 시세 시각(그 국가 현지). 보여 줄 장이 없으면 null이다.
  time: string | null
  // 기준 날짜에 쉰 국가의 그 날짜(yyyy-MM-dd). 값은 비우고 머리의 시각 자리에 이 날짜와 휴장을 적는다.
  closedDate?: string
  index: { name: string; value: number | null; series?: FlowSeries }
  cells: readonly CompareCell[]
  // 하루 선 자료를 처음 받는 중인가.
  isFlowLoading?: boolean
  // 하루 선 자료를 받지 못했을 때 다시 받는 함수.
  retryFlow?: () => unknown
  // 종목마다의 하루 등락률. COUNTRY의 선이 쓴다.
  stockFlows?: Readonly<Record<string, FlowSeries>>
  slotCount: number
  // 칸마다의 시각(HH:mm, 그 국가 현지). 아직 오지 않은 칸은 없다.
  slotLabels: readonly string[]
}

// 바꿀 수 있는 설정이 없어 GROUP·STOCK의 읽기 전용 양식으로 비워 둔다(2026-12-26 사용자 결정, 채울 내용은 정하는 중).
const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']
const BRAND = 'var(--brand)'
const SHEET_TABS = { COMPARE: { label: '비교', icon: 'compare' }, COUNTRY: { label: '국가', icon: 'country' } } as const
// 막대 옆 숫자(-10.5%)가 들어갈 자리.
const BAR_VALUE_PX = 58
// COUNTRY에서 보던 상승·하락. 다른 페이지에 다녀와도 그대로이고, 새로고침하면 상승으로 돌아온다.
let lastDirection: RateDirection = 'up'
// 5분 시세가 지워진 지난 날짜에는 종가 한 점만 남아 있어 선이 되지 않는다.
const hasGroupLine = (column: CompareColumn) => column.cells.some(cell => (cell.series?.filter(rate => rate !== null).length ?? 0) > 1)

// 마우스를 올린 시각의 세로 점선(2026-12-24 사용자 결정). 지수 선과 그룹 선의 폭이 같아 한 줄이 칸 전체에서 같은 시각이다.
// 장 시간이 국가마다 달라 그 국가 칸에만 세운다.
function useCompareCursor(columns: readonly CompareColumn[]) {
  const ref = useRef<HTMLDivElement>(null)
  const hide = () => hideFlowCursor(ref.current)
  const move = (event: MouseEvent<HTMLDivElement>) => {
    const line = ref.current
    const table = event.currentTarget
    if (!line) return
    for (const column of columns) {
      const { id, slotCount, slotLabels } = column
      const head = table.querySelector(`[data-compare-head="${id}"]`)
      const chart = head?.querySelector('[data-compare-index-line] svg')?.getBoundingClientRect()
      const slot = chart ? flowSlotAt(event.clientX, chart, slotCount) : null
      if (!head || !chart || slot === null) continue
      const label = slotLabels[slot]
      if (label === undefined) break
      const headBottom = head.getBoundingClientRect().bottom
      const isIndexOnly = !hasGroupLine(column)
      if (event.clientY < chart.top || (isIndexOnly && event.clientY > headBottom)) break
      const area = table.getBoundingClientRect()
      placeFlowCursor(line, { area, chart, slot, slotCount, label, mouseY: event.clientY, top: chart.top, bottom: isIndexOnly ? chart.bottom : area.bottom })
      return
    }
    hide()
  }
  return { ref, move, hide }
}

// 네 국가 비교 화면. 줄은 그룹, 칸은 국가다. 칸은 폭과 안쪽 여백이 모두 같아 미국 칸을 옮겨도 자리가 틀어지지 않는다(2026-12-24 사용자 결정).
export default function CompareScreen({ page, columns, lead, onToggleLead, state, colors, picker, isPast, onClearDate }: {
  page: ComparePage
  columns: readonly CompareColumn[]
  lead: UsaLead
  onToggleLead: () => void
  state: MarketDataState
  colors: MarketColors
  picker: ReactNode
  isPast: boolean
  onClearDate: () => void
}) {
  const { colorScale, legendSwatches } = colors
  // 국가 이름을 누르면 그 국가 순서로 줄이 바뀐다. 처음에는 맨 앞 국가이고, 미국 장을 바꾸면 다시 맨 앞 국가로 돌아간다.
  const [pickedSort, setPickedSort] = useState<MarketId | null>(null)
  // 그룹 값이 없는 국가(휴장, 개장 전의 대만)는 순서의 기준이 되지 못한다. 그때는 값이 있는 맨 앞 국가를 쓴다.
  const sortable = columns.filter(column => column.cells.length > 0)
  const sortBy = (sortable.find(column => column.id === pickedSort) ?? sortable[0] ?? columns[0]).id
  const rows = useMemo(() => buildCompareRows(Object.fromEntries(columns.map(column => [column.id, column.cells])), sortBy), [columns, sortBy])
  // 처음은 막대이고, 하루 선은 5분 시세가 있는 국가가 하나라도 있을 때만 고를 수 있다(2026-12-30 사용자 결정).
  // 자료를 받지 못한 국가가 있으면 버튼을 숨기지 않고, 선을 보려 할 때 실패를 알린다.
  const flowRetries = columns.flatMap(column => column.retryFlow ?? [])
  const [prefersFlow, setPrefersFlow] = useLocalPersistedState(page === 'COMPARE' ? 'compare.flowView' : 'country.flowView', false)
  // 선을 고른 채로 열면 자료가 올 때까지 막대 대신 로딩을 보인다.
  const isFlowPending = prefersFlow && columns.some(column => column.isFlowLoading)
  const canShowFlow = isFlowPending || flowRetries.length > 0 || columns.some(hasGroupLine)
  const isFlowView = canShowFlow && prefersFlow
  // 표는 한 줄에서 국가끼리 견주므로 네 국가의 막대가 같은 축을 쓴다.
  const axis = useMemo(() => buildRankAxis(columns.flatMap(column => [
    ...column.cells.map(cell => ({ groupName: cell.name, value: cell.value })),
    ...(column.index.value === null ? [] : [{ groupName: column.index.name, value: column.index.value }]),
  ]), true), [columns])
  const graph: GraphProps = { isFlowView, axis, colorScale }
  const [direction, setDirection] = useState(lastDirection)
  const toggleDirection = () => {
    lastDirection = direction === 'up' ? 'down' : 'up'
    setDirection(lastDirection)
  }
  const isReady = state.status === 'ready'
  const { ref: cursorRef, move: moveCursor, hide: hideCursor } = useCompareCursor(columns)
  return (
    <PcPageShell
      screenshot={{ captureReady: isReady && !isFlowPending }}
      panel={panelState => (
        <SettingsPanel pageLabel={page === 'COMPARE' ? 'Compare' : 'Country'} sheetTabLabel={SHEET_TABS[page].label} sheetTabIcon={SHEET_TABS[page].icon} showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <div className="settings-empty-message"><span className="text-center">읽기 전용</span></div>
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <ToolbarModeText label={page} showChevron menu={testMenu(page)} />
          <ToolbarChip bare tone={isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>{picker}</ToolbarChip>
          {isPast && <ToolbarChip bare><ToolbarPinButton pinned onUnpin={onClearDate} /></ToolbarChip>}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {page === 'COUNTRY' && <CalendarDirectionButton direction={direction} onToggle={toggleDirection} />}
          {isReady && canShowFlow && <GraphFlowButton isOn={isFlowView} onToggle={() => setPrefersFlow(!isFlowView)} />}
          <CompareLeadButton lead={lead} onToggle={() => { setPickedSort(null); onToggleLead() }} />
        </div>
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : rows.length === 0 ? (
          <EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" />
        ) : isFlowView && flowRetries.length > 0 ? (
          <MainLoadError onRetry={() => flowRetries.forEach(retry => { void retry() })} />
        ) : isFlowPending ? (
          <MainLoading />
        ) : page === 'COUNTRY' ? (
          <ScrollArea overlay scrollLabel="주도 종목" className="min-h-0 flex-1" contentClassName="flex h-full min-h-[570px] flex-col">
            <CountryLeaders columns={columns} direction={direction} isFlowView={isFlowView} colorScale={colorScale} />
          </ScrollArea>
        ) : (
          <ScrollArea overlay scrollLabel="비교 표" className="min-h-0 flex-1" contentClassName="flex min-h-full flex-col">
            <div data-compare-table onMouseMove={isFlowView ? moveCursor : undefined} onMouseLeave={hideCursor} className="relative grid min-w-0 flex-1 grid-cols-[clamp(108px,9%,140px)_repeat(4,minmax(0,1fr))] grid-rows-[62px] auto-rows-[minmax(26px,1fr)] text-[15px]">
              <div />
              {columns.map(column => <CompareHead key={column.id} column={column} isSorted={sortBy === column.id} graph={graph} onSort={() => setPickedSort(column.id)} />)}
              {rows.map(row => (
                <div key={row.name} data-compare-row={row.name} className="group contents">
                  <div className={`flex min-w-0 items-center border-t border-ui-white/10 px-1 font-bold group-hover:bg-ui-white/10 ${GRAPH_NAME_CELL_CLASS}`}><span className="truncate">{row.name}</span></div>
                  {columns.map(column => <CompareCellView key={column.id} cell={row.cells[column.id]} slotCount={column.slotCount} graph={graph} />)}
                </div>
              ))}
              {isFlowView && <FlowCursor ref={cursorRef} />}
            </div>
          </ScrollArea>
        )}
      </div>
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={legendSwatches} />} />
    </PcPageShell>
  )
}

interface GraphProps {
  isFlowView: boolean
  axis: ReturnType<typeof buildRankAxis>
  colorScale: ColorScaleConfig
}

// 비교 표 한 칸의 막대. 모양은 GRAPH의 막대와 같다.
function CompareBar({ name, value, isIndex = false, axis, colorScale }: { name: string; value: number; isIndex?: boolean } & GraphProps) {
  const item = { key: name, groupName: name, value, isReference: isIndex }
  return (
    <span data-compare-bar className="relative block h-[60%] max-h-[26px] min-w-0 flex-1 text-[14px]">
      <RankBarTrack item={item} bar={axis.barOf(item)} reservedWidth={BAR_VALUE_PX + (axis.hasBreak ? RANK_AXIS_BREAK_GAP_PX : 0)} highlightColor={BRAND} colorScale={colorScale} decimalPlaces={1} />
    </span>
  )
}

function CompareHead({ column, isSorted, graph, onSort }: { column: CompareColumn; isSorted: boolean; graph: GraphProps; onSort: () => void }) {
  const { isFlowView, colorScale } = graph
  const { id, time, closedDate, index, slotCount } = column
  return (
    <button type="button" data-compare-head={id} aria-pressed={isSorted} disabled={column.cells.length === 0} onClick={onSort} className="@container flex min-w-0 enabled:cursor-pointer flex-col gap-0.5 border-0 bg-transparent px-2 pt-0.5 pb-0.5 text-left text-ui-white enabled:hover:bg-ui-white/10 focus-visible:outline focus-visible:outline-ui-white">
      <span className="relative flex w-full items-center gap-[7px] @max-[170px]:gap-[5px] text-[16px] font-bold whitespace-nowrap">
        <MarketFlagIcon flag={compareFlagOf(id)} className="!h-4" />
        {/* 국기로 구분하므로 국가 이름은 화면에 쓰지 않고 읽어 주는 이름으로만 둔다(2026-12-24 사용자 결정). */}
        <span className="sr-only">{COMPARE_COUNTRY_NAMES[id]}</span>
        <span className="min-w-0 truncate text-[15px] text-[var(--brand)]">{index.name}</span>
        {/* 칸이 좁으면 시각이 밀리지 않게 국기 왼쪽 여백에 둔다. */}
        {isSorted && <span aria-hidden="true" className="text-[11px] text-[var(--brand)] @max-[170px]:absolute @max-[170px]:-left-3">▼</span>}
        {/* 아래 등락률 글자(약 44px, 오른쪽 빈자리 8px)와 가운데를 맞춘 자리다(2026-12-24 사용자 결정). 좁은 칸에서도 지수 이름이 잘리지 않는다. */}
        <CompareTime time={time} closedDate={closedDate} colorScale={colorScale} className="mr-[14px] ml-auto" />
      </span>
      {/* 아래 그룹 줄과 같은 폭으로 그려 같은 시각이 위아래로 맞는다. */}
      <span className="flex min-h-0 w-full flex-1 items-center">
        {isFlowView ? (
          <FlowWithValue size="compare" value={index.value} colorScale={colorScale}>
            <span data-compare-index-line className="block h-full min-w-0 flex-1"><FlowLine series={index.series} slotCount={slotCount} upColor={BRAND} downColor={BRAND} showEnd={false} /></span>
          </FlowWithValue>
        ) : index.value !== null && <CompareBar name={index.name} value={index.value} isIndex {...graph} />}
      </span>
    </button>
  )
}

function CompareCellView({ cell, slotCount, graph }: { cell: CompareCell | undefined; slotCount: number; graph: GraphProps }) {
  const { isFlowView, colorScale } = graph
  return (
    <div className="flex min-w-0 items-center border-t border-ui-white/10 px-2 group-hover:bg-ui-white/10">
      {cell && (isFlowView ? (
        <FlowWithValue size="compare" value={cell.value} colorScale={colorScale}>
          <div className="h-full max-h-[44px] min-w-0 flex-1">
            <FlowLine series={cell.series} slotCount={slotCount} upColor={resolveHeatmapExtremeColor(1, colorScale)} downColor={resolveHeatmapExtremeColor(-1, colorScale)} showEnd={false} />
          </div>
        </FlowWithValue>
      ) : <CompareBar name={cell.name} value={cell.value} {...graph} />)}
    </div>
  )
}
