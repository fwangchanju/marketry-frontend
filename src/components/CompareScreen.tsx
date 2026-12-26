import { GRAPH_NAME_CELL_CLASS } from '@/components/graphNameStyle'
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import ChangeRateBar from '@/components/ChangeRateBar'
import CompareLeadButton from '@/components/CompareLeadButton'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import FlowCursor from '@/components/FlowCursor'
import FlowLine from '@/components/FlowLine'
import FlowWithValue from '@/components/FlowWithValue'
import { MainLoadError, MainLoading } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import PcPageShell from '@/components/PcPageShell'
import ScrollArea from '@/components/ScrollArea'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import type { SettingsPanelSectionId } from '@/components/settings/settingsSections'
import Toolbar from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import type { MarketColors, MarketDataState, MarketId } from '@/markets/marketContract'
import { buildCompareRows, type CompareCell } from '@/utils/compareRows'
import type { UsaLead } from '@/utils/compareUsaDay'
import type { FlowSeries } from '@/utils/dayFlow'
import { flowSlotAt, hideFlowCursor, placeFlowCursor } from '@/utils/flowCursor'
import { resolveHeatmapColor, resolveHeatmapExtremeColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { KOREA_FLAG, flagOfSnapshotMarket } from '@/utils/marketFlag'

export interface CompareColumn {
  id: MarketId
  // 이 칸의 시세 시각(그 국가 현지). 보여 줄 장이 없으면 null이다.
  time: string | null
  // 기준 날짜에 쉰 국가의 그 날짜(yyyy-MM-dd). 값은 비우고 머리의 시각 자리에 이 날짜와 휴장을 적는다.
  closedDate?: string
  index: { name: string; value: number | null; series?: FlowSeries }
  cells: readonly CompareCell[]
  slotCount: number
  // 칸마다의 시각(HH:mm, 그 국가 현지). 아직 오지 않은 칸은 없다.
  slotLabels: readonly string[]
}

// 바꿀 수 있는 설정이 없어 SECTOR·STOCK의 읽기 전용 양식으로 비워 둔다(2026-12-26 사용자 결정, 채울 내용은 정하는 중).
const SECTION_ORDER: SettingsPanelSectionId[] = ['sheet']
const COUNTRY_NAMES: Record<MarketId, string> = { KOREA: '한국', JAPAN: '일본', TAIWAN: '대만', USA: '미국' }
const BRAND = 'var(--brand)'
// 아직 장중 시세를 받지 않는 국가. 그룹 선 자료가 하나도 없는 동안만 선 자리에 문구를 흐리게 둔다(2026-12-24 사용자 결정).
// 자료가 들어오면 문구 대신 선이 나오고 세로 점선도 그룹까지 이어진다. 그때 이 목록을 고치지 않아도 된다.
const PENDING_GROUP_LINE_MARKETS: readonly MarketId[] = ['TAIWAN']
const hasGroupLine = (column: CompareColumn) => column.cells.some(cell => cell.series !== undefined)
const noop = () => {}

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
export default function CompareScreen({ columns, lead, onToggleLead, state, colors, taxonomyUpdatedAt, picker, isPast, onClearDate }: {
  columns: readonly CompareColumn[]
  lead: UsaLead
  onToggleLead: () => void
  state: MarketDataState
  colors: MarketColors
  taxonomyUpdatedAt: string | null
  picker: ReactNode
  isPast: boolean
  onClearDate: () => void
}) {
  const { colorScale, legendSwatches } = colors
  // 국가 이름을 누르면 그 국가 순서로 줄이 바뀐다. 처음에는 맨 앞 국가이고, 미국 장을 바꾸면 다시 맨 앞 국가로 돌아간다.
  const [pickedSort, setPickedSort] = useState<MarketId | null>(null)
  // 쉰 국가는 값이 없어 순서의 기준이 되지 못한다. 그때는 장이 열린 맨 앞 국가를 쓴다.
  const sortable = columns.filter(column => column.closedDate === undefined)
  const sortBy = (sortable.find(column => column.id === pickedSort) ?? sortable[0] ?? columns[0]).id
  const rows = useMemo(() => buildCompareRows(Object.fromEntries(columns.map(column => [column.id, column.cells])), sortBy), [columns, sortBy])
  const isReady = state.status === 'ready'
  const { ref: cursorRef, move: moveCursor, hide: hideCursor } = useCompareCursor(columns)
  return (
    <PcPageShell
      screenshot={{ captureReady: isReady }}
      panel={panelState => (
        <SettingsPanel pageLabel="Compare" sheetTabLabel="비교" sheetTabIcon="compare" showPreferenceActions={false} sectionOrder={SECTION_ORDER} taxonomy="MARKETRY" onlyTaxonomy="MARKETRY" hidesModeHint onSelectTaxonomy={noop} snapshotTime={taxonomyUpdatedAt} strongIndustryColor={colors.strongIndustryColor} taxonomyAtBottom {...panelState}>
          <SettingsPanelGroup section="sheet">
            <div className="settings-empty-message"><span className="text-center">읽기 전용</span></div>
          </SettingsPanelGroup>
        </SettingsPanel>
      )}
    >
      <Toolbar>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <ToolbarModeText page="COMPARE" label="COMPARE" />
          <ToolbarChip bare tone={isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>{picker}</ToolbarChip>
          {isPast && <ToolbarChip bare><ToolbarPinButton pinned onUnpin={onClearDate} /></ToolbarChip>}
        </div>
        <CompareLeadButton lead={lead} onToggle={() => { setPickedSort(null); onToggleLead() }} />
      </Toolbar>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === 'loading' ? (
          <MainLoading />
        ) : state.status === 'error' ? (
          <MainLoadError onRetry={state.retry} />
        ) : rows.length === 0 ? (
          <EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" />
        ) : (
          <ScrollArea overlay scrollLabel="비교 표" className="min-h-0 flex-1" contentClassName="flex min-h-full flex-col">
            <div data-compare-table onMouseMove={moveCursor} onMouseLeave={hideCursor} className="relative grid min-w-0 flex-1 grid-cols-[clamp(108px,9%,140px)_repeat(4,minmax(0,1fr))] grid-rows-[62px] auto-rows-[minmax(26px,1fr)] text-[15px]">
              <div />
              {columns.map(column => <CompareHead key={column.id} column={column} isSorted={sortBy === column.id} colorScale={colorScale} onSort={() => setPickedSort(column.id)} />)}
              {rows.map(row => (
                <div key={row.name} data-compare-row={row.name} className="group contents">
                  <div className={`flex min-w-0 items-center border-t border-ui-white/10 px-1 font-bold group-hover:bg-ui-white/10 ${GRAPH_NAME_CELL_CLASS}`}><span className="truncate">{row.name}</span></div>
                  {columns.map(column => <CompareCellView key={column.id} cell={row.cells[column.id]} isPending={PENDING_GROUP_LINE_MARKETS.includes(column.id) && !hasGroupLine(column)} slotCount={column.slotCount} colorScale={colorScale} />)}
                </div>
              ))}
              <FlowCursor ref={cursorRef} />
            </div>
          </ScrollArea>
        )}
      </div>
      <DisclaimerFooter rightContent={<ChangeRateBar swatches={legendSwatches} />} />
    </PcPageShell>
  )
}

function CompareHead({ column, isSorted, colorScale, onSort }: { column: CompareColumn; isSorted: boolean; colorScale: ColorScaleConfig; onSort: () => void }) {
  const { id, time, closedDate, index, slotCount } = column
  return (
    <button type="button" data-compare-head={id} aria-pressed={isSorted} disabled={closedDate !== undefined} onClick={onSort} className="@container flex min-w-0 enabled:cursor-pointer flex-col gap-0.5 border-0 bg-transparent px-2 pt-0.5 pb-0.5 text-left text-ui-white enabled:hover:bg-ui-white/10 focus-visible:outline focus-visible:outline-ui-white">
      <span className="relative flex w-full items-center gap-[7px] @max-[170px]:gap-[5px] text-[16px] font-bold whitespace-nowrap">
        <MarketFlagIcon flag={id === 'KOREA' ? KOREA_FLAG : flagOfSnapshotMarket(id)} className="!h-4" />
        {/* 국기로 구분하므로 국가 이름은 화면에 쓰지 않고 읽어 주는 이름으로만 둔다(2026-12-24 사용자 결정). */}
        <span className="sr-only">{COUNTRY_NAMES[id]}</span>
        <span className="min-w-0 truncate text-[15px] text-[var(--brand)]">{index.name}</span>
        {/* 칸이 좁으면 시각이 밀리지 않게 국기 왼쪽 여백에 둔다. */}
        {isSorted && <span aria-hidden="true" className="text-[11px] text-[var(--brand)] @max-[170px]:absolute @max-[170px]:-left-3">▼</span>}
        {/* 창 너비와 상관없이 날짜와 시각을 두 줄로 둔다(2026-12-24 사용자 결정). 좁은 칸에서도 지수 이름이 잘리지 않는다. 아래 등락률 글자(약 44px, 오른쪽 빈자리 8px)와 가운데를 맞춘 자리다. */}
        {(time || closedDate) && (
          <span className="mr-[14px] ml-auto flex w-[32px] shrink-0 flex-col items-center text-[11px] leading-[12px] font-medium tabular-nums text-ui-muted">
            <span>{(closedDate ?? time)?.slice(5, 10)}</span>
            {/* 달력의 휴장일과 같은 색이다. 날짜는 다른 국가와 같은 회색으로 둔다(2026-12-26 사용자 결정). */}
            {closedDate ? <span style={{ color: resolveHeatmapColor(5, colorScale) }}>휴장</span> : <span>{time?.slice(11, 16)}</span>}
          </span>
        )}
      </span>
      {/* 아래 그룹 줄과 같은 폭으로 그려 같은 시각이 위아래로 맞는다. */}
      <span className="flex min-h-0 w-full flex-1 items-center">
        <FlowWithValue size="compare" value={index.value} colorScale={colorScale}>
          <span data-compare-index-line className="block h-full min-w-0 flex-1"><FlowLine series={index.series} slotCount={slotCount} upColor={BRAND} downColor={BRAND} showEnd={false} /></span>
        </FlowWithValue>
      </span>
    </button>
  )
}

function CompareCellView({ cell, isPending, slotCount, colorScale }: { cell: CompareCell | undefined; isPending: boolean; slotCount: number; colorScale: ColorScaleConfig }) {
  return (
    <div className="flex min-w-0 items-center border-t border-ui-white/10 px-2 group-hover:bg-ui-white/10">
      {cell && (
        <FlowWithValue size="compare" value={cell.value} colorScale={colorScale}>
          <div className="h-full max-h-[44px] min-w-0 flex-1">
            {isPending
              ? <span className="flex h-full items-center justify-center truncate text-[12px] text-ui-muted opacity-50">준비 중</span>
              : <FlowLine series={cell.series} slotCount={slotCount} upColor={resolveHeatmapExtremeColor(1, colorScale)} downColor={resolveHeatmapExtremeColor(-1, colorScale)} showEnd={false} />}
          </div>
        </FlowWithValue>
      )}
    </div>
  )
}
