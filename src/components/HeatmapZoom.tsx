import { useCallback, useDeferredValue, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { clampTransform, IDENTITY, interpolateTransform, focusTransform, nextWheelScale, panTransform, pinchTransform, type Point, type ZoomTransform } from '@/utils/mapZoom'
import { HeatmapFocusContext, type HeatmapFocus } from '@/utils/heatmapFocus'
import { HeatmapLabelZoomContext } from '@/utils/heatmapLabelZoom'
import ZoomResetButton from '@/components/ZoomResetButton'

// 휠 한 칸·원래 크기 버튼의 확대가 움직이는 시간(ms).
const WHEEL_MS = 220
const RESET_MS = 300
// 검색한 종목으로 옮겨 가는 시간과, 지도 배치가 잡히기를 기다리는 한도(ms).
const FOCUS_MS = 500
const FOCUS_WAIT_MS = 2000
// 이미 확대한 검색. 날짜·기간·모드를 바꾸면 로딩 동안 지도가 사라졌다 새로 만들어지므로, 부품 안에 기억하면 지난 검색으로 또 확대된다(2026-12-17 사용자 제보).
const handledFocuses = new WeakSet<HeatmapFocus>()
// 이만큼 굴러야 휠 한 칸으로 본다. 잘게 나눠 보내는 마우스·트랙패드가 한 번에 여러 단계를 건너뛰지 않게 한다.
const WHEEL_NOTCH = 40

// 종목 지도의 지도 자체 확대(finviz 방식) — MOBILE과 PC가 같이 쓴다. 브라우저 화면 확대 대신 지도 판 안에서만 확대한다.
// 두 손가락·마우스 휠로 확대하고, 확대한 뒤에는 손가락 하나·마우스 왼쪽 버튼으로 끌어 옮긴다.
// 박스는 판 좌표 그대로 두고 판을 키우며, 커진 배율은 종목 박스에 넘겨 커진 박스 크기로 이름을 다시 맞추게 한다.
// 확대·이동은 바로 따라오고 이름 계산은 한 박자 늦게(useDeferredValue) 따라와 손가락 움직임이 끊기지 않게 한다.
// resetKey가 바뀌면(시장·경로 이동) 처음 크기로 돌아간다.
export default function HeatmapZoom({ width, height, resetKey, focus = null, children }: {
  // 판 좌표 기준 지도 크기(Heatmap이 잰 값). 이동 범위를 막는 데 쓴다.
  width: number
  height: number
  resetKey: string
  // 검색에서 고른 종목. 새 객체가 오면 그 종목을 가운데에 두고 확대한다.
  focus?: HeatmapFocus | null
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

  // 진행 중인 확대 움직임. target은 도착할 배율이라, 움직이는 중에 휠을 더 굴리면 그다음 단계로 이어 간다.
  const animation = useRef<{ frame: number; target: number } | null>(null)
  const stopAnimation = useCallback(() => {
    if (animation.current) cancelAnimationFrame(animation.current.frame)
    animation.current = null
  }, [])
  const animateTo = useCallback((to: ZoomTransform, duration: number) => {
    stopAnimation()
    const { zoom: from, resetKey: key } = latestRef.current
    const startedAt = performance.now()
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration))
      const eased = 1 - (1 - progress) ** 3
      const { width: w, height: h } = latestRef.current
      setZoomState({ key, transform: clampTransform(interpolateTransform(from, to, eased), w, h) })
      animation.current = progress < 1 ? { frame: requestAnimationFrame(step), target: to.scale } : null
    }
    animation.current = { frame: requestAnimationFrame(step), target: to.scale }
  }, [stopAnimation])
  // 시장·경로를 옮기거나 화면을 떠나면 움직임을 멈춘다.
  useEffect(() => stopAnimation, [resetKey, stopAnimation])

  // 검색에서 고른 종목을 가운데로 — 분류 안에 들어가 있다가 전체로 나온 경우 새 배치가 그려질 때까지 기다린다.
  const planeRef = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState<{ key: string; code: string } | null>(null)
  useEffect(() => {
    if (!focus || handledFocuses.has(focus)) return
    const startedAt = performance.now()
    let frame = 0
    const find = () => {
      const plane = planeRef.current
      const box = plane?.querySelector<HTMLElement>(`[data-stock-code="${CSS.escape(focus.stockCode)}"]`)
      if (!plane || !box) {
        if (performance.now() - startedAt < FOCUS_WAIT_MS) frame = requestAnimationFrame(find)
        // 끝내 못 찾은 검색도 끝난 것으로 본다. 나중에 그 종목이 있는 지도가 뜰 때 뒤늦게 확대되지 않게 한다.
        else handledFocuses.add(focus)
        return
      }
      handledFocuses.add(focus)
      const { width: w, height: h, resetKey: key } = latestRef.current
      const planeRect = plane.getBoundingClientRect()
      const rect = box.getBoundingClientRect()
      const ratio = plane.clientWidth / planeRect.width
      setFocused({ key, code: focus.stockCode })
      animateTo(focusTransform({ x: (rect.left - planeRect.left) * ratio, y: (rect.top - planeRect.top) * ratio, width: rect.width * ratio, height: rect.height * ratio }, w, h), FOCUS_MS)
    }
    frame = requestAnimationFrame(find)
    return () => cancelAnimationFrame(frame)
  }, [focus, animateTo])
  // 다시 처음 크기로 돌아오거나 시장·경로를 옮기면 표시를 지운다.
  const focusedCode = focused?.key === resetKey ? focused.code : null

  // 마우스 휠 한 칸마다 정해진 단계로 부드럽게 확대·축소한다(finviz 방식). 커서 아래 지점이 제자리에 있게 키운다.
  // React의 onWheel은 페이지 스크롤을 막을 수 없어 passive: false로 직접 붙인다.
  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    let rolled = 0
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      // 줄 단위(deltaMode 1)로 오는 마우스는 픽셀로 바꾼다.
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      rolled = Math.sign(rolled) === Math.sign(delta) ? rolled + delta : delta
      if (Math.abs(rolled) < WHEEL_NOTCH) return
      const zoomIn = rolled < 0
      rolled = 0
      const { zoom: start, width: w, height: h } = latestRef.current
      const scale = nextWheelScale(animation.current?.target ?? start.scale, zoomIn)
      if (scale === null) return
      if (scale === IDENTITY.scale) setFocused(null)
      const rect = element.getBoundingClientRect()
      const ratio = rect.width > 0 ? element.clientWidth / rect.width : 1
      const point = { x: (event.clientX - rect.left) * ratio, y: (event.clientY - rect.top) * ratio }
      animateTo(pinchTransform(start, start.scale, point, scale, point, w, h), WHEEL_MS)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [animateTo])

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
    stopAnimation()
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
      <div ref={planeRef} className="absolute inset-0" style={{ transformOrigin: '0 0', transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
        <HeatmapLabelZoomContext.Provider value={labelZoom}>
          <HeatmapFocusContext.Provider value={focusedCode}>
            {children}
          </HeatmapFocusContext.Provider>
        </HeatmapLabelZoomContext.Provider>
      </div>
      {zoom.scale > 1.05 && <ZoomResetButton onPointerDown={() => { suppressClick.current = false }} onReset={() => { setFocused(null); animateTo(IDENTITY, RESET_MS) }} />}
    </div>
  )
}
