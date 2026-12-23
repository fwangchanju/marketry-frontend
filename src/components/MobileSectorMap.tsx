import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'
import { useLongPress } from '@/hooks/useLongPress'
import { toPctSignedGrouped } from '@/utils/format'
import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { layoutOverviewLabel } from '@/utils/overviewLabel'
import { useFontsVersion } from '@/utils/stockLabelFit'

export interface MobileSectorMapItem {
  key: string
  name: string
  marketValue: number
  layoutValue?: number
  changeRate: number
}

// 모바일 그룹 지도 전용 레이아웃. PC OverviewMap의 변경이 모바일 박스 배치에 전파되지 않도록 별도로 둔다.
export default function MobileSectorMap({
  items,
  colorScale,
  onSelect,
  onLongPress,
  decimalPlaces = 1,
}: {
  items: MobileSectorMapItem[]
  colorScale: ColorScaleConfig
  onSelect: (name: string, item: MobileSectorMapItem) => void
  onLongPress?: (item: MobileSectorMapItem, target: HTMLElement) => void
  decimalPlaces?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { bind: bindLongPress, consumeClick } = useLongPress()
  const fontsVersion = useFontsVersion()
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const rects = useMemo(() => {
    if (!size.width || !size.height || items.length === 0) return []
    const root = hierarchy<{ item?: MobileSectorMapItem; children?: { item: MobileSectorMapItem }[] }>({ children: items.map(item => ({ item })) })
      .sum(node => node.item?.layoutValue ?? node.item?.marketValue ?? 0)
      // 박스 면적은 설정값으로, 나열 순서는 원래 시가총액 합으로 결정한다.
      .sort((a, b) => (b.data.item?.marketValue ?? b.value ?? 0) - (a.data.item?.marketValue ?? a.value ?? 0))
    treemap<typeof root.data>().tile(treemapSquarify).size([size.width, size.height]).paddingInner(2)(root)
    return (root.leaves() as unknown as { x0: number; y0: number; x1: number; y1: number; data: { item: MobileSectorMapItem } }[]).map(leaf => ({
      item: leaf.data.item,
      x: leaf.x0,
      y: leaf.y0,
      width: leaf.x1 - leaf.x0,
      height: leaf.y1 - leaf.y0,
    }))
  }, [items, size])

  const labels = useMemo(() => new Map(rects.map(({ item, width, height }) => {
    const rateText = toPctSignedGrouped(item.changeRate, decimalPlaces)
    return [item.key, layoutOverviewLabel(item.name, rateText, width, height, fontsVersion, { splitInsideWord: true, paddingX: 20 })] as const
  })), [decimalPlaces, fontsVersion, rects])

  return (
    <div ref={ref} className="relative min-h-0 w-full flex-1 overflow-hidden">
      <div className="absolute inset-0">
        {rects.map(({ item, x, y, width, height }) => {
          const background = resolveHeatmapColor(item.changeRate, colorScale)
          const rateText = toPctSignedGrouped(item.changeRate, decimalPlaces)
          const label = labels.get(item.key) ?? { lines: [], nameSize: 12, rateSize: null }
          const press = bindLongPress(onLongPress ? target => onLongPress(item, target) : undefined)
          return (
            <button key={item.key} type="button" aria-label={`${item.name} ${rateText}`} onClick={() => { if (!consumeClick()) onSelect(item.name, item) }} onPointerDown={event => press.onPointerDown(event)} onPointerMove={press.onPointerMove} onPointerUp={press.onPointerUp} onPointerCancel={press.onPointerCancel} onContextMenu={press.onContextMenu} onPointerLeave={press.onPointerLeave} className="overview-map-box absolute flex flex-col items-center justify-center overflow-hidden border-0 p-0.5 text-center leading-tight select-none [-webkit-touch-callout:none]" style={{ left: x, top: y, width, height, backgroundColor: background, color: '#fff', '--heatmap-base-color': background } as React.CSSProperties}>
              <span aria-hidden="true" className="pointer-events-none flex flex-col items-center justify-center overflow-hidden p-0.5 text-center leading-tight">
                {label.lines.length > 0 && <span className="max-w-full overflow-hidden font-medium" style={{ fontSize: label.nameSize }}>{label.lines.map((line, index) => <span key={index} className="block whitespace-nowrap">{line}</span>)}</span>}
                {label.rateSize !== null && <span className="tabular-nums" style={{ fontSize: label.rateSize }}>{rateText}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
