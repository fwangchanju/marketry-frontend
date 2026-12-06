import { useDeferredValue, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { IDENTITY, panTransform, pinchTransform, type Point, type ZoomTransform } from '@/utils/mapZoom'
import { HeatmapLabelZoomContext } from '@/utils/heatmapLabelZoom'
import ZoomResetButton from '@/components/ZoomResetButton'

// 종목 지도의 지도 자체 확대(finviz 방식) — MOBILE과 PC가 같이 쓴다. 브라우저 화면 확대 대신 지도 판 안에서만 확대한다.
// 두 손가락·마우스 휠로 확대하고, 확대한 뒤에는 손가락 하나·마우스 왼쪽 버튼으로 끌어 옮긴다.
// 박스는 판 좌표 그대로 두고 판을 키우며, 커진 배율은 종목 박스에 넘겨 커진 박스 크기로 이름을 다시 맞추게 한다.
// 확대·이동은 바로 따라오고 이름 계산은 한 박자 늦게(useDeferredValue) 따라와 손가락 움직임이 끊기지 않게 한다.
// resetKey가 바뀌면(시장·경로 이동) 처음 크기로 돌아간다.
export default function HeatmapZoom({ width, height, resetKey, children }: {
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
  const containerRef = useRef<HTMLDivElement>(null)
  // 휠 확대는 직접 붙인 이벤트에서 처리하므로 최신 확대 값·크기를 ref로 읽는다.
  const latestRef = useRef({ zoom, width, height, resetKey })
  useEffect(() => { latestRef.current = { zoom, width, height, resetKey } })

  // 마우스 휠로도 확대·축소한다(PC 브라우저에서 배포 없이 확인하려고, 나중에 PC 지도에도 같은 동작을 쓴다). 커서 아래 지점이 제자리에 있게 키운다.
  // React의 onWheel은 페이지 스크롤을 막을 수 없어 passive: false로 직접 붙인다.
  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { zoom: start, width: w, height: h, resetKey: key } = latestRef.current
      const rect = element.getBoundingClientRect()
      const ratio = rect.width > 0 ? element.clientWidth / rect.width : 1
      const point = { x: (event.clientX - rect.left) * ratio, y: (event.clientY - rect.top) * ratio }
      // 줄 단위(deltaMode 1)로 오는 마우스는 픽셀로 바꾼다. 한 칸에 약 20%씩 커지고 작아진다.
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      const factor = Math.exp(-delta * 0.002)
      setZoomState({ key, transform: pinchTransform(start, 1, point, factor, point, w, h) })
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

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
    // 마우스는 왼쪽 버튼으로 끌 때만 손가락 하나와 같이 지도를 옮긴다(PC 브라우저에서 MOBILE 화면을 확인할 때).
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (pointers.current.size === 0) suppressClick.current = false
    pointers.current.set(event.pointerId, localPoint(event))
    if (pointers.current.size >= 2) suppressClick.current = true
    beginGesture()
  }
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    // 판 밖에서 마우스 버튼을 뗐으면 끌기를 끝낸다(버튼을 뗀 채 지나가는 마우스가 지도를 끌지 않게).
    if (event.pointerType === 'mouse' && event.buttons === 0) { handlePointerEnd(event); return }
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
        // 실제로 끌기 시작한 뒤에만 마우스를 붙잡는다. 누르자마자 붙잡으면 클릭 대상이 지도 전체로 바뀌어 업종 헤더·종목 클릭이 먹히지 않는다.
        if (event.pointerType === 'mouse' && !event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.setPointerCapture?.(event.pointerId)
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
      ref={containerRef}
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
      // 원래 크기에서는 위아래 당기기를 브라우저에 넘겨 당겨서 새로고침이 되게 한다. 확대했을 때만 모든 손가락 동작을 직접 받아 지도를 옮긴다
      // (2026-12-06 사용자 제보: 지도 위에서 새로고침이 안 됨. 'none'이면 브라우저가 당기기를 시작하지 못했다).
      style={{ touchAction: zoom.scale > 1.001 ? 'none' : 'pan-y' }}
      className="absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0" style={{ transformOrigin: '0 0', transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
        <HeatmapLabelZoomContext.Provider value={labelZoom}>
          {children}
        </HeatmapLabelZoomContext.Provider>
      </div>
      {zoom.scale > 1.05 && <ZoomResetButton onPointerDown={() => { suppressClick.current = false }} onReset={() => setZoom(IDENTITY)} />}
    </div>
  )
}
