import { useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import FlowLine from '@/components/FlowLine'
import KindBadge, { type BadgeKind } from '@/components/KindBadge'
import { TrashIcon } from '@/components/icons/AppIcons'
import { LoadNote } from '@/components/LoadState'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import type { HeatmapItem } from '@/types/api'
import { appConfirm } from '@/utils/appDialogBus'
import type { DayFlow, FlowSeries } from '@/utils/dayFlow'
import { toPctSigned, toVolume } from '@/utils/format'
import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

const LEVEL_KINDS: BadgeKind[] = ['대분류', '중분류', '소분류']
const MARGIN = 8
// 크림색 바탕에서 읽히는 상승·하락색 — 사용자가 정한 등락률 색 중 8% 자리의 색을 쓴다.
const INK_RATE = 8

export interface GroupFlowTarget {
  rowKey: string
  sectorId: number
  name: string
  // 분류 단계(1 대분류·2 중분류·3 소분류).
  level: number
  value: number
  items: HeatmapItem[]
  // 종목에서 열었으면 그 종목 줄을 진하게 보여 준다.
  stockCode: string | null
  point: { x: number; y: number }
}

// GRAPH의 그룹·종목을 우클릭하면 뜨는 창 — 그룹의 하루 선과 그룹 안 모든 종목의 선·가격·등락률.
export default function GroupFlowPopup({ target, series, flow, flowState, onRetry, startLabel, endLabel, slotCount, valueText, valueOf, colorScale, onExclude, onClose }: {
  target: GroupFlowTarget
  series: FlowSeries | undefined
  flow: DayFlow | null
  // 선을 쓸 수 없는 보기(기간·대만 등)는 none이고 종목 목록만 보여 준다.
  flowState: 'none' | 'loading' | 'error' | 'ready'
  onRetry: () => void
  startLabel: string
  // 장중에는 오른쪽 끝이 아직 오지 않은 시각이라 비워 둔다.
  endLabel: string
  slotCount: number
  valueText: (value: number) => string
  valueOf: (item: HeatmapItem) => number | null
  colorScale: ColorScaleConfig
  onExclude: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pickedRef = useRef<HTMLLIElement>(null)
  useCloseOnOutside(true, onClose, [ref])
  const { x, y } = target.point
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    // 지도 팝업처럼 메인 영역 안에만 띄워 설정창을 덮지 않는다.
    const area = document.querySelector('[data-graph-area]')?.getBoundingClientRect()
    const right = Math.min(window.innerWidth, area?.right ?? window.innerWidth)
    const bottom = Math.min(window.innerHeight, area?.bottom ?? window.innerHeight)
    el.style.left = `${Math.max(MARGIN, Math.min(x, right - width - MARGIN))}px`
    el.style.top = `${Math.max(MARGIN, Math.min(y, bottom - height - MARGIN))}px`
    el.style.visibility = 'visible'
  }, [x, y, flowState])
  useLayoutEffect(() => { pickedRef.current?.scrollIntoView({ block: 'nearest' }) }, [target])
  const stocks = useMemo(
    () => target.items.flatMap(item => {
      const value = valueOf(item)
      return value === null ? [] : [{ item, value }]
    }).sort((a, b) => b.value - a.value),
    [target.items, valueOf],
  )
  const upInk = resolveHeatmapColor(INK_RATE, colorScale)
  const downInk = resolveHeatmapColor(-INK_RATE, colorScale)
  const inkOf = (value: number) => (value > 0 ? upInk : value < 0 ? downInk : undefined)
  const exclude = async () => {
    // 확인 창과 겹쳐 보이지 않게 먼저 닫는다(지도 팝업과 같다).
    onClose()
    if (await appConfirm(`[${target.name}]\n그래프에서 제외하시겠습니까?`, { title: '그룹 제외' })) onExclude()
  }
  return createPortal(
    <div ref={ref} role="dialog" aria-label={`${target.name} 그래프`} data-graph-popup onContextMenu={event => event.preventDefault()} className="invisible fixed z-[9999] w-[460px] max-w-[calc(100vw-16px)] select-none rounded-[9px] px-2.5 pb-2.5 pt-2 text-ui-surface shadow-2xl" style={{ backgroundColor: 'var(--ui-popup)' }}>
      <div className="flex items-center gap-1.5 text-base font-bold">
        <KindBadge kind={LEVEL_KINDS[target.level - 1] ?? '그룹'} />
        <span className="min-w-0 truncate">{target.name}</span>
        <span className="tabular-nums" style={{ color: inkOf(target.value) }}>{valueText(target.value)}</span>
        <button type="button" aria-label={`${target.name} 제외`} onClick={() => void exclude()} className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--ui-popup-border)] bg-ui-selection p-0 text-ui-surface outline-none transition-colors hover:bg-ui-selection-hover">
          <TrashIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {flowState !== 'none' && (
        <>
          <div className="mt-2 flex h-[124px] items-center justify-center">
            {flowState === 'ready' ? <FlowLine series={series} slotCount={slotCount} upColor={upInk} downColor={downInk} /> : (
              <span className="flex items-center gap-2 text-sm text-[var(--ui-popup-muted)]">
                <LoadNote state={flowState} />
                {flowState === 'error' && <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold underline">다시 불러오기</button>}
              </span>
            )}
          </div>
          <div className="mt-1 flex justify-between text-xs text-[var(--ui-popup-muted)]">
            <span>{startLabel}</span><span>점선: 전일 종가</span><span>{endLabel}</span>
          </div>
        </>
      )}
      <ul className="m-0 mt-1.5 max-h-[306px] list-none overflow-y-auto p-0 text-sm">
        {stocks.map(({ item, value }) => (
          <li key={item.stockCode} ref={item.stockCode === target.stockCode ? pickedRef : undefined} aria-current={item.stockCode === target.stockCode || undefined} className={`flex h-[36px] items-center gap-2 border-t border-black/15 pr-1 ${item.stockCode === target.stockCode ? 'bg-black/10 font-bold' : ''}`}>
            <span className="min-w-0 flex-1 truncate pl-1">{item.alias ?? item.stockName}</span>
            {flowState !== 'none' && <span className="h-full w-[140px] shrink-0"><FlowLine series={flow?.changeRates[item.stockCode]} slotCount={slotCount} upColor={upInk} downColor={downInk} /></span>}
            <span className="w-[84px] shrink-0 text-right tabular-nums">{toVolume(item.currentPrice)}</span>
            <span className="w-[58px] shrink-0 text-right font-bold tabular-nums" style={{ color: inkOf(value) }}>{toPctSigned(value, 1)}</span>
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  )
}
