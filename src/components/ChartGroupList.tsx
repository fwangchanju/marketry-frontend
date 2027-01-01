import { useEffect, useMemo, useRef, useState } from 'react'
import EmptyMessage from '@/components/EmptyMessage'
import { LoadNote } from '@/components/LoadState'
import ScrollArea from '@/components/ScrollArea'
import { InlineSortHeader } from '@/components/StockSortHeader'
import type { HeatmapSectorNode } from '@/types/api'
import { findStockInTree, type ChartStock } from '@/utils/chartTreeLookup'
import { groupStocks, nextGroupSort, sortGroupStocks, type GroupSort, type GroupSortKey } from '@/utils/chartGroupStocks'
import { toJoEokDecimal, toPctSigned } from '@/utils/format'

const ROW_PX = 44
const LEVELS = ['대분류', '중분류', '소분류']
const COLUMNS: readonly { key: GroupSortKey; label: string; className: string }[] = [
  { key: 'name', label: '종목명', className: 'min-w-0 flex-1 pl-8' },
  { key: 'marketValue', label: '시가총액', className: 'w-16 justify-end' },
  { key: 'changeRate', label: '등락률', className: 'w-[72px] justify-end' },
]
// 색은 왼쪽 차트의 현재가·등락률과 같다.
const rateClass = (rate: number) => (rate === 0 ? 'text-ui-white' : rate > 0 ? 'text-[#f04452]' : 'text-[#3182f6]')

// CHART 설정창(PC)의 그룹 종목 목록 — 보고 있는 종목이 속한 MARKETRY 분류의 종목을 늘어놓고, 누르면 그 종목 차트로 바꾼다(2027-01-01 사용자 결정).
// 그룹 이름은 경로 줄과 겹쳐서 적지 않는다. 고른 단계는 경로 줄의 이름에 같은 회색 칸을 켜서 알린다.
export default function ChartGroupList({ nodes, isError, code, level, onLevelChange, onSelect }: {
  nodes: readonly HeatmapSectorNode[] | undefined
  isError: boolean
  code: string
  // 고른 단계(0 = 대분류). 종목의 분류가 그만큼 깊지 않으면 가장 깊은 단계를 보인다.
  level: number
  onLevelChange: (level: number) => void
  onSelect: (stock: ChartStock) => void
}) {
  const [sort, setSort] = useState<GroupSort>({ key: 'marketValue', direction: 'desc' })
  const path = useMemo(() => (nodes ? findStockInTree(nodes, code)?.sectorPath : undefined), [nodes, code])
  const groups = useMemo(() => (nodes && path ? path.map((_, depth) => groupStocks(nodes, path.slice(0, depth + 1))) : []), [nodes, path])
  const depth = Math.min(level, groups.length - 1)
  const group = groups[depth]
  const stocks = useMemo(() => (group ? sortGroupStocks(group, sort) : []), [group, sort])

  // 고른 종목이 목록 밖에 있으면 보이는 곳까지만 내린다. 목록에서 누른 종목은 이미 보이므로 움직이지 않는다.
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const isReady = group !== undefined
  useEffect(() => {
    const viewport = viewportRef.current
    const row = viewport?.querySelector('[aria-current="true"]')
    if (!viewport || !row) return
    const view = viewport.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    if (rect.top < view.top) viewport.scrollTop -= view.top - rect.top
    else if (rect.bottom > view.bottom) viewport.scrollTop += rect.bottom - view.bottom
  }, [code, isReady])

  // 정렬이나 단계를 바꾸면 보고 있는 종목을 따라가지 않고 맨 위부터 보인다(2027-01-01 사용자 결정) — 새 목록의 첫 종목을 보려고 누르는 것이다.
  const scrollToTop = () => { if (viewportRef.current) viewportRef.current.scrollTop = 0 }
  const changeSort = (key: GroupSortKey) => {
    setSort(nextGroupSort(sort, key))
    scrollToTop()
  }
  const changeLevel = (next: number) => {
    onLevelChange(next)
    scrollToTop()
  }

  if (!nodes) return <div className="flex flex-1 items-center justify-center text-sm text-ui-muted"><LoadNote state={isError ? 'error' : 'loading'} /></div>
  if (!group) return <div className="relative flex-1"><EmptyMessage message="분류가 없는 종목입니다." topClass="top-0" /></div>
  return (
    <>
      <div role="radiogroup" aria-label="그룹 단계" className="mx-3 mt-2.5 flex shrink-0 gap-0.5 rounded-md bg-ui-surface p-0.5">
        {LEVELS.map((label, index) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={index === depth}
            disabled={index >= groups.length}
            onClick={() => changeLevel(index)}
            className={`h-7 min-w-0 flex-1 cursor-pointer whitespace-nowrap rounded border-0 p-0 text-sm transition-colors disabled:cursor-default disabled:opacity-35 ${index === depth ? 'bg-ui-control font-bold text-ui-white' : 'bg-transparent text-ui-muted enabled:hover:text-ui-white'}`}
          >
            {label}{index < groups.length && <span className="ml-1 text-xs font-normal">{groups[index].length}</span>}
          </button>
        ))}
      </div>
      <div className="mx-2 mt-1 flex shrink-0 items-center pr-2.5 text-xs text-ui-muted">
        {COLUMNS.map(({ key, label, className }) => (
          <div key={key} className={`flex shrink-0 ${className}`}>
            <InlineSortHeader className={`h-7 ${sort.key === key ? 'text-ui-white' : ''}`} label={label} state={sort.key === key ? sort.direction : null} onSort={() => changeSort(key)} />
          </div>
        ))}
      </div>
      {/* 줄 단위로 멈추고, 보이는 높이에 줄이 딱 떨어지게 줄 높이를 조금 늘린다. headerPx 1은 표의 마지막 줄 선 몫(1px)을 빼는 값이다 — 이 목록에는 선이 없다. */}
      <ScrollArea overlay scrollLabel="그룹 종목" viewportRef={viewportRef} rowPx={ROW_PX} headerPx={1} className="mx-2 mb-2 min-h-0 flex-1 [&>.scroll-area-viewport]:snap-y [&>.scroll-area-viewport]:snap-mandatory">
        {stocks.map((stock, index) => {
          const isCurrent = stock.code === code
          return (
            <button
              // 종목이 아니라 자리로 구분한다 — 종목으로 구분하면 순서가 바뀔 때 브라우저가 맨 위에 있던 종목을 따라 스크롤한다.
              key={index}
              type="button"
              aria-current={isCurrent || undefined}
              onClick={() => { if (!isCurrent) onSelect(stock) }}
              className={`flex snap-start h-[var(--sheet-row,44px)] w-full cursor-pointer items-center rounded border-0 p-0 pr-2.5 text-left text-sm tabular-nums ${isCurrent ? 'bg-brand-surface text-ui-white' : 'bg-transparent hover:bg-ui-white/10'}`}
            >
              <span className={`w-8 shrink-0 text-center text-xs ${isCurrent ? '' : 'text-ui-muted'}`}>{index + 1}</span>
              <span title={stock.name} className={`min-w-0 flex-1 truncate text-ui-white ${isCurrent ? 'font-bold' : 'font-medium'}`}>{stock.name}</span>
              <span className={`w-16 shrink-0 text-right text-xs ${isCurrent ? '' : 'text-ui-muted'}`}>{toJoEokDecimal(stock.marketValue / 100_000_000)}</span>
              <span className={`w-[72px] shrink-0 text-right font-medium ${isCurrent ? '' : rateClass(stock.changeRate)}`}>{toPctSigned(stock.changeRate)}</span>
            </button>
          )
        })}
      </ScrollArea>
    </>
  )
}
