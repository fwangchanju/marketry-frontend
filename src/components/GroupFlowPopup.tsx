import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import FlowLine from '@/components/FlowLine'
import { DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS } from '@/components/dropdownStyle'
import KindBadge, { type BadgeKind } from '@/components/KindBadge'
import { CandleIcon, TrashIcon } from '@/components/icons/AppIcons'
import { LoadNote } from '@/components/LoadState'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import type { HeatmapItem } from '@/types/api'
import { appConfirm } from '@/utils/appDialogBus'
import { priceNumber, type CurrencyUnit } from '@/utils/currencyUnit'
import { flowShape, type DayFlow, type FlowSeries } from '@/utils/dayFlow'
import { currentPriceLabel } from '@/utils/flowPriceLabels'
import { toPctSigned } from '@/utils/format'
import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'

const LEVEL_KINDS: BadgeKind[] = ['대분류', '중분류', '소분류']
const MARGIN = 8
const ICON_BUTTON_CLASS = 'ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--ui-popup-border)] bg-ui-selection p-0 text-ui-surface outline-none transition-colors hover:bg-ui-selection-hover'
export const GROUP_FLOW_POPUP_WIDTH = 460
// 크림색 바탕에서 읽히는 상승·하락색 — 사용자가 정한 등락률 색 중 8% 자리의 색을 쓴다.
const INK_RATE = 8
// 지도에 맞춘 등락색은 팝업 바탕의 글자로는 옅어 팝업 글자색(팝업 안의 --ui-white)을 15% 섞는다(2026-12-26 사용자 지시, popupStyle.test.mjs가 명암을 검사한다).
const inkOnPopup = (color: string) => `color-mix(in srgb, ${color} 85%, var(--ui-white))`
// 그래프 칸 124px에서 FlowLine이 위아래로 비우는 5px씩을 뺀 선의 높이.
const CHART_PAD = 5
const CHART_HEIGHT = 114

export interface GroupFlowTarget {
  name: string
  // 분류 단계(1 대분류·2 중분류·3 소분류). 종목 하나의 창이면 'stock'이고 목록을 두지 않는다.
  level: number | 'stock'
  value: number
  items: HeatmapItem[]
  point: { x: number; y: number }
  // 창이 넘지 않을 화면 영역(지도).
  bounds: { right: number; bottom: number }
}

// MAP의 그룹·종목을 우클릭하면 뜨는 창 — 그룹의 하루 선과 그룹 안 모든 종목의 선·가격·등락률. 종목은 같은 창에서 목록만 뺀다.
// GRAPH에서는 선 위에 또 선이 겹쳐 정신없어서 뺐다(2026-12-26 사용자 결정).
export default function GroupFlowPopup({ target, series, flow, flowState, onRetry, startLabel, endLabel, slotCount, valueText, valueOf, colorScale, summary, prices, currencyUnit, onExclude, onOpenChart, onClose }: {
  target: GroupFlowTarget
  series: FlowSeries | undefined
  flow: DayFlow | null
  // 그날 하루 시세가 없으면 empty다. 선 자리와 시각은 그대로 두고 안내 문구를 적는다(2026-12-26 사용자 결정).
  flowState: 'empty' | 'loading' | 'error' | 'ready'
  onRetry: () => void
  startLabel: string
  endLabel: string
  slotCount: number
  valueText: (value: number) => string
  valueOf: (item: HeatmapItem) => number | null
  colorScale: ColorScaleConfig
  // 제목 아래에 작게 적는 숫자(MAP — 그룹은 가중 등락률·등락 종목·시총, 종목은 현재가·전일종가·시가총액).
  summary?: readonly string[]
  // 종목 창에서 그래프 위에 적을 현재가와 전일종가.
  prices?: { current: number; last: number }
  currencyUnit: CurrencyUnit
  // 제외할 수 없는 그룹이면 넘기지 않는다.
  onExclude?: () => void
  // 있으면 제목 줄 오른쪽에 차트 아이콘을 둔다(종목 창).
  onOpenChart?: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useCloseOnOutside(true, onClose, [ref])
  const { x, y } = target.point
  const { bounds } = target
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    // 지도 팝업처럼 메인 영역 안에만 띄워 설정창을 덮지 않는다.
    const right = Math.min(window.innerWidth, bounds.right)
    const bottom = Math.min(window.innerHeight, bounds.bottom)
    el.style.left = `${Math.max(MARGIN, Math.min(x, right - width - MARGIN))}px`
    el.style.top = `${Math.max(MARGIN, Math.min(y, bottom - height - MARGIN))}px`
    el.style.visibility = 'visible'
  }, [x, y, bounds, flowState])
  const stocks = useMemo(
    () => target.items.flatMap(item => {
      const value = valueOf(item)
      return value === null ? [] : [{ item, value }]
    }).sort((a, b) => b.value - a.value),
    [target.items, valueOf],
  )
  const upInk = inkOnPopup(resolveHeatmapColor(INK_RATE, colorScale))
  const downInk = inkOnPopup(resolveHeatmapColor(-INK_RATE, colorScale))
  const inkOf = (value: number) => (value > 0 ? upInk : value < 0 ? downInk : undefined)
  const shape = useMemo(() => (prices && flowState === 'ready' && series ? flowShape(series, slotCount) : null), [prices, flowState, series, slotCount])
  const priceLabel = shape && currentPriceLabel(shape, CHART_HEIGHT, target.value < 0)
  const exclude = async () => {
    // 확인 창과 겹쳐 보이지 않게 먼저 닫는다(지도 팝업과 같다).
    onClose()
    if (await appConfirm(`[${target.name}]\n지도에서 제외하시겠습니까?`, { title: '그룹 제외' })) onExclude?.()
  }
  return createPortal(
    <div ref={ref} role="dialog" aria-label={`${target.name} 그래프`} data-heatmap-popup onContextMenu={event => event.preventDefault()} className={`invisible fixed z-[9999] max-w-[calc(100vw-16px)] select-none ${POPUP_FRAME_CLASS} px-2.5 pb-2.5 pt-2`} style={{ width: GROUP_FLOW_POPUP_WIDTH }}>
      <div className="flex items-center gap-1.5 text-base font-bold">
        <KindBadge kind={target.level === 'stock' ? '종목' : LEVEL_KINDS[target.level - 1] ?? '그룹'} />
        <span className="min-w-0 truncate">{target.name}</span>
        <span className="tabular-nums" style={{ color: inkOf(target.value) }}>{valueText(target.value)}</span>
        {onExclude && <button type="button" aria-label={`${target.name} 제외`} onClick={() => void exclude()} className={ICON_BUTTON_CLASS}>
          <TrashIcon className="h-4 w-4" aria-hidden="true" />
        </button>}
        {onOpenChart && <button type="button" aria-label={`${target.name} 차트`} onClick={() => { onClose(); onOpenChart() }} className={ICON_BUTTON_CLASS}>
          <CandleIcon className="h-4 w-4" aria-hidden="true" />
        </button>}
      </div>
      {summary && <p className="m-0 mt-1 flex flex-wrap justify-between gap-x-2 pl-1 text-xs tabular-nums text-ui-muted">{summary.map(text => <span key={text} className="whitespace-nowrap">{text}</span>)}</p>}
      <div className="mt-2 flex">
        {/* 전일 종가는 점선이 시작하는 왼쪽에 적는다. 자리는 숫자 길이만큼만 쓴다. */}
        {prices && <span className="relative mr-1.5 self-start whitespace-nowrap text-xs tabular-nums text-ui-muted" style={{ top: shape ? CHART_PAD + (shape.zeroY / 100) * CHART_HEIGHT : 0, transform: 'translateY(-50%)', visibility: shape ? undefined : 'hidden' }}>{priceNumber(prices.last, currencyUnit)}</span>}
        {/* 시각의 가운데를 선의 양 끝에 맞춘다(2026-12-26 사용자 결정). 선은 끝점 자리 6px을 비우므로 오른쪽 여백이 6px 작다. */}
        <div className={`min-w-0 flex-1 ${prices ? '' : 'ml-[11px]'}`}>
          <div className="relative mr-[5px] flex h-[124px] items-center justify-center">
            {flowState === 'empty' ? (
              <>
                <span className="text-sm text-ui-muted">{EMPTY_DATA_MESSAGE}</span>
                {/* 전일 종가 점선. FlowLine과 같은 모양이고 끝점 자리 6px을 비운다. */}
                <svg aria-hidden="true" viewBox="0 0 100 1" preserveAspectRatio="none" className="absolute bottom-[5px] left-0 h-px w-[calc(100%-6px)] overflow-visible"><path d="M0 0.5H100" stroke="var(--ui-muted)" strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" /></svg>
              </>
            ) : flowState === 'ready' ? <FlowLine series={series} slotCount={slotCount} upColor={upInk} downColor={downInk} /> : (
              <span className="flex items-center gap-2 text-sm text-ui-muted">
                <LoadNote state={flowState} />
                {flowState === 'error' && <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold underline">다시 불러오기</button>}
              </span>
            )}
            {prices && shape && priceLabel && (
              <span
                className="absolute whitespace-nowrap text-[13px] font-bold leading-none tabular-nums"
                style={{
                  color: inkOf(target.value),
                  top: CHART_PAD + priceLabel.y,
                  ...(priceLabel.side === 'right' ? { left: `calc((100% - 6px) * ${shape.end.x / 100} + 8px)` } : { right: 0 }),
                  transform: 'translateY(-50%)',
                  // 선 위에 겹쳐도 읽히게 창 바탕색으로 두른다.
                  textShadow: '0 0 2px var(--ui-panel), 0 0 2px var(--ui-panel), 0 0 3px var(--ui-panel)',
                }}
              >{priceNumber(prices.current, currencyUnit)}</span>
            )}
          </div>
          <div className="mr-[11px] mt-1 flex justify-between text-xs tabular-nums text-ui-muted">
            <span className="flex w-0 justify-center whitespace-nowrap">{startLabel}</span><span className="flex w-0 justify-center whitespace-nowrap">{endLabel}</span>
          </div>
        </div>
      </div>
      {/* 한 줄 36px × 8 = 288px. 드롭다운처럼 줄 단위로 멈춰 마지막 줄이 잘리지 않는다. */}
      {target.level !== 'stock' && <ul className={`m-0 mt-1.5 max-h-[288px] list-none p-0 text-sm ${DROPDOWN_SCROLL_CLASS}`}>
        {stocks.map(({ item, value }) => (
          <li key={item.stockCode} className={`${DROPDOWN_SNAP_ITEM_CLASS} flex h-[36px] items-center gap-2 border-t border-ui-border pr-1`}>
            <span className="min-w-0 flex-1 truncate pl-1">{item.stockName}</span>
            {flowState !== 'empty' && <span className="h-full w-[140px] shrink-0"><FlowLine series={flow?.changeRates[item.stockCode]} slotCount={slotCount} upColor={upInk} downColor={downInk} /></span>}
            <span className="w-[84px] shrink-0 text-right tabular-nums">{priceNumber(item.currentPrice, currencyUnit)}</span>
            <span className="w-[58px] shrink-0 text-right font-bold tabular-nums" style={{ color: inkOf(value) }}>{toPctSigned(value, 1)}</span>
          </li>
        ))}
      </ul>}
    </div>,
    document.body,
  )
}
