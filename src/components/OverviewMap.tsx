import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDismissMapPopup } from '@/hooks/useDismissMapPopup'
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'
import { toJoEokDecimal, toPctSigned } from '@/utils/format'
import { resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { layoutOverviewLabel } from '@/utils/overviewLabel'
import { useFontsVersion } from '@/utils/stockLabelFit'
import Popup, { type PopupState } from '@/components/Popup'

export interface OverviewMapItem {
  key: string
  name: string
  // 박스 크기를 정하는 시가총액
  marketValue: number
  // 팝업에 보여 주는 지금 시가총액(현재가 기준) — 없으면 marketValue를 보여 준다.
  currentMarketValue?: number
  // 화면에 그릴 박스의 면적 값 — 없으면 기존처럼 marketValue를 쓴다.
  layoutValue?: number
  // 박스 색과 글자로 쓰는 업종 등락률(%) — 시총 가중 평균이다.
  changeRate: number
  // 우클릭 팝업에 쓰는 값(지도 페이지의 업종 팝업과 같다): 동일 가중 평균(%)과 오른·내린·보합 종목 수.
  simpleAvg?: number | null
  advancers?: number
  decliners?: number
  unchanged?: number
}

// SUMMARY 화면용 약식 지도 — 종목 없이 업종 하나가 박스 하나다. 박스 안에는 업종명과 등락률만 적는다.
export default function OverviewMap({
  items,
  colorScale,
  onSelect,
  large = false,
  decimalPlaces = 2,
}: {
  items: OverviewMapItem[]
  colorScale: ColorScaleConfig
  onSelect?: (name: string) => void
  // 박스가 큰 PC SUMMARY는 글자를 더 키운다(최대 34px). MOBILE은 기존 크기(최대 28px)를 쓴다.
  large?: boolean
  decimalPlaces?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const fontsVersion = useFontsVersion()
  const [size, setSize] = useState({ width: 0, height: 0 })
  // 마우스를 올리면 뜨는 업종 팝업 — 지도가 작아서 우클릭 대신 올리는 것만으로 보이게 한다. 지도 페이지의 "마우스 올리면 팝업" 방식과 같이 커서 근처에 놓이고 커서를 따라 움직이며, 박스를 벗어나면 닫힌다.
  const [popup, setPopup] = useState<PopupState | null>(null)

  useDismissMapPopup(popup, setPopup)

  const openPopup = (item: OverviewMapItem, target: HTMLElement, pointer: { x: number; y: number }) => {
    const map = ref.current
    if (!map) return
    const rect = target.getBoundingClientRect()
    const mapRect = map.getBoundingClientRect()
    const total = (item.advancers ?? 0) + (item.decliners ?? 0) + (item.unchanged ?? 0)
    setPopup({
      title: item.name,
      rows: [
        `시총 가중: ${toPctSigned(item.changeRate)}`,
        ...(item.simpleAvg === undefined ? [] : [`동일 가중: ${item.simpleAvg === null ? '-' : toPctSigned(item.simpleAvg)}`]),
        ...(total > 0 ? [`등락 종목: ▲${item.advancers ?? 0} ▼${item.decliners ?? 0} ■${item.unchanged ?? 0}`] : []),
        `그룹 시총: ${toJoEokDecimal((item.currentMarketValue ?? item.marketValue) / 100_000_000)}`,
      ],
      // 팝업은 키가 `sector:`로 시작하면 업종 배지를 붙인다. tooltip이면 마우스 이벤트를 받지 않고 pointer 근처에서 커서를 따라간다.
      targetKey: `sector:${item.key}`,
      tooltip: true,
      pointer,
      anchorRect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      mapBounds: { left: mapRect.left, right: mapRect.right, top: mapRect.top, bottom: mapRect.bottom },
    })
  }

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
    if (size.width === 0 || size.height === 0 || items.length === 0) return []
    const root = hierarchy<{ item?: OverviewMapItem; children?: { item: OverviewMapItem }[] }>({ children: items.map(item => ({ item })) })
      .sum(node => node.item?.layoutValue ?? node.item?.marketValue ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    treemap<typeof root.data>().tile(treemapSquarify).size([size.width, size.height]).paddingInner(2)(root)
    return (root.leaves() as unknown as { x0: number; y0: number; x1: number; y1: number; data: { item: OverviewMapItem } }[]).map(leaf => ({
      item: leaf.data.item,
      x: leaf.x0,
      y: leaf.y0,
      width: leaf.x1 - leaf.x0,
      height: leaf.y1 - leaf.y0,
    }))
  }, [items, size])

  // 지도 배치는 고정하고, 이름은 박스에서 화면에 보이는 부분을 기준으로 맞춘다. 그래서 박스가 화면 밖으로 일부 이동해도 이름은 남은 부분 안에서 보인다.
  const labels = useMemo(() => new Map(rects.map(({ item, width, height }) => [
    item.key,
    layoutOverviewLabel(item.name, toPctSigned(item.changeRate, decimalPlaces), width, height, fontsVersion, { splitInsideWord: true, large }),
  ] as const)), [decimalPlaces, fontsVersion, large, rects])

  return (
    <div ref={ref} className="relative min-h-0 w-full flex-1">
      <Popup popup={popup} onExcludeSector={() => undefined} onClose={() => setPopup(null)} />
      <div className="absolute inset-0">
      {rects.map(({ item, x, y, width, height }) => {
        const background = resolveHeatmapColor(item.changeRate, colorScale)
        const rateText = toPctSigned(item.changeRate, decimalPlaces)
        const label = labels.get(item.key) ?? { lines: [], nameSize: 12, rateSize: null }
        const isPinned = popup?.targetKey === `sector:${item.key}`
        // 마우스를 올리면 지도 페이지의 종목 박스처럼 흰 막을 씌워 밝아지고 테두리가 생긴다(index.css의 .overview-map-box).
        const boxClassName = `overview-map-box absolute flex flex-col items-center justify-center overflow-hidden border-0 p-0.5 text-center leading-tight ${isPinned ? 'is-pinned' : ''}`
        const boxStyle = { left: x, top: y, width, height, backgroundColor: background, color: '#ffffff', '--heatmap-base-color': background } as React.CSSProperties
        // 마우스를 올리면 업종 정보 팝업을 열고 박스를 벗어나면 닫는다(이름이 안 들어가 빠진 박스도 여기서 이름과 등락률을 본다).
        const handlePointerEnter = (event: React.PointerEvent<HTMLElement>) => {
          // 말풍선은 마우스를 올렸을 때만 띄운다 — 손가락으로 업종을 누르면 바로 그 안으로 들어가서 말풍선이 필요 없고, 손가락을 떼도 닫히지 않고 손가락에 가려진다.
          if (event.pointerType === 'touch') return
          openPopup(item, event.currentTarget, { x: event.clientX, y: event.clientY })
        }
        const handlePointerLeave = () => setPopup(previous => (previous?.targetKey === `sector:${item.key}` ? null : previous))
        const labelContent = (
          <>
            {/* 한 줄이 박스 폭에 안 맞으면 `/`, 공백, 업종 용어 경계에서 두 줄로 나눈다. 그래도 안 들어가면 이름과 등락률을 그리지 않는다(utils/overviewLabel.ts). 잘린 글자나 `…`는 만들지 않는다. */}
            {label.lines.length > 0 && (
              <span className="max-w-full overflow-hidden font-medium" style={{ fontSize: label.nameSize }}>
                {label.lines.map((line, index) => <span key={index} className="block whitespace-nowrap">{line}</span>)}
              </span>
            )}
            {label.rateSize !== null && <span className="tabular-nums" style={{ fontSize: label.rateSize }}>{rateText}</span>}
          </>
        )
        // onSelect가 있으면 그룹 지도로 이동하는 버튼으로 그린다.
        return onSelect ? (
          <button key={item.key} type="button" aria-label={item.name} onClick={() => onSelect(item.name)} onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onPointerEnter={handlePointerEnter} onPointerLeave={handlePointerLeave} className={boxClassName} style={boxStyle}>
            {labelContent}
          </button>
        ) : (
          <div key={item.key} role="img" aria-label={`${item.name} ${rateText}`} onPointerEnter={handlePointerEnter} onPointerLeave={handlePointerLeave} className={boxClassName} style={boxStyle}>
            {labelContent}
          </div>
        )
      })}
      </div>
    </div>
  )
}
