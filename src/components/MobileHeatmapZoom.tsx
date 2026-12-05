import { useDeferredValue, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { IDENTITY, panTransform, pinchTransform, type Point, type ZoomTransform } from '@/utils/mapZoom'
import { HeatmapLabelZoomContext } from '@/utils/heatmapLabelZoom'

// MOBILE 종목 지도의 지도 자체 확대(finviz 방식). 브라우저 화면 확대 대신 지도 판 안에서만 두 손가락으로 확대하고 한 손가락으로 이동한다.
// 박스는 판 좌표 그대로 두고 판을 키우며, 커진 배율은 종목 박스에 넘겨 커진 박스 크기로 이름을 다시 맞추게 한다.
// 확대·이동은 바로 따라오고 이름 계산은 한 박자 늦게(useDeferredValue) 따라와 손가락 움직임이 끊기지 않게 한다.
// resetKey가 바뀌면(시장·경로 이동) 처음 크기로 돌아간다.
export default function MobileHeatmapZoom({ width, height, resetKey, children }: {
  // 판 좌표 기준 지도 크기(Heatmap이 잰 값). 이동 범위를 막는 데 쓴다.
  width: number
  height: number
  resetKey: string
  children: ReactNode
}) {
  const [zoomState, setZoomState] = useState<{ key: string; transform: ZoomTransform }>({ key: resetKey, transform: IDENTITY })
  const zoom = zoomState.key === resetKey ? zoomState.transform : IDENTITY
  const setZoom = (transform: ZoomTransform) => setZoomState({ key: resetKey, transform })
  // 이름 계산용 배율은 2% 단위로 묶어 손가락이 조금 움직일 때마다 모든 박스를 다시 계산하지 않게 한다.
  const labelZoom = useDeferredValue(Math.round(zoom.scale * 50) / 50)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<{ start: ZoomTransform; origin: Point; distance: number } | null>(null)
  const suppressClick = useRef(false)

  // 판은 화면 폭에 맞춰 줄여 그리므로(transform scale) 손가락 위치를 판 좌표로 바꿔야 손가락과 지도가 같이 움직인다.
  const localPoint = (event: PointerEvent<HTMLDivElement>): Point => {
    const element = event.currentTarget
    const rect = element.getBoundingClientRect()
    const ratio = rect.width > 0 ? element.clientWidth / rect.width : 1
    return { x: (event.clientX - rect.left) * ratio, y: (event.clientY - rect.top) * ratio }
  }
  const beginGesture = () => {
    const points = [...pointers.current.values()]
    if (points.length >= 2) {
      gesture.current = {
        start: zoom,
        origin: { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 },
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
      }
    } else if (points.length === 1) {
      gesture.current = { start: zoom, origin: points[0], distance: 0 }
    } else {
      gesture.current = null
    }
  }
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return
    if (pointers.current.size === 0) suppressClick.current = false
    pointers.current.set(event.pointerId, localPoint(event))
    if (pointers.current.size >= 2) suppressClick.current = true
    beginGesture()
  }
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, localPoint(event))
    const active = gesture.current
    if (!active) return
    const points = [...pointers.current.values()]
    if (points.length >= 2 && active.distance > 0) {
      suppressClick.current = true
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
      setZoom(pinchTransform(active.start, active.distance, active.origin, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y), midpoint, width, height))
    } else if (points.length === 1 && active.start.scale > 1) {
      const dx = points[0].x - active.origin.x
      const dy = points[0].y - active.origin.y
      if (suppressClick.current || Math.hypot(dx, dy) > 8) {
        suppressClick.current = true
        setZoom(panTransform(active.start, dx, dy, width, height))
      }
    }
  }
  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    // 두 손가락 중 하나를 떼면 남은 손가락으로 이어서 이동한다.
    beginGesture()
  }

  return (
    <div
      data-mobile-map-scale={zoom.scale}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClickCapture={event => {
        if (!suppressClick.current) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
      style={{ touchAction: 'none' }}
      className="absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0" style={{ transformOrigin: '0 0', transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
        <HeatmapLabelZoomContext.Provider value={labelZoom}>
          {children}
        </HeatmapLabelZoomContext.Provider>
      </div>
      {zoom.scale > 1.05 && <button type="button" onPointerDown={event => { event.stopPropagation(); suppressClick.current = false }} onClick={() => setZoom(IDENTITY)} className="absolute bottom-2 left-2 z-10 h-[32px] rounded-[4px] border-0 bg-ui-panel/95 px-3 text-[13px] font-medium text-ui-white shadow-lg">원래 크기</button>}
    </div>
  )
}
