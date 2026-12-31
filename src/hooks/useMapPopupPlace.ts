import { useLayoutEffect, useState, type RefObject } from 'react'
import { MAIN_AREA_LOADING_BOTTOM_PX, MAIN_AREA_LOADING_TOP_PX } from '@/components/MainAreaLoading'

interface Point { x: number; y: number }

const GAP = 4
const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(0, max))

// 지도 위 팝업(종목 검색·링크)의 자리. MAP은 centered로 지도 한가운데(로딩 원과 같은 자리)에 둔다(2027-01-01 사용자 결정).
// CHART는 누른 아이콘 바로 아래, 아이콘과 가로 가운데를 맞춰 둔다(2026-12-25 사용자 결정).
// area(지도 영역) 밖으로는 나가지 않는다. offset은 끌어서 옮긴 만큼이다. 창·팝업 크기가 바뀌면 다시 잰다.
export function useMapPopupPlace({ areaRef, popupRef, triggerRef, offset, centered = false }: {
  areaRef: RefObject<HTMLElement | null>
  popupRef: RefObject<HTMLElement | null>
  triggerRef: RefObject<HTMLElement | null>
  offset?: Point
  centered?: boolean
}): { left: number; top: number; clampOffset: (next: Point) => Point } {
  const [base, setBase] = useState({ x: 0, y: 0, maxX: 0, maxY: 0 })
  useLayoutEffect(() => {
    const area = areaRef.current
    const popup = popupRef.current
    if (!area || !popup) return
    const measure = () => {
      const box = area.getBoundingClientRect()
      const maxX = box.width - popup.offsetWidth
      const maxY = box.height - popup.offsetHeight
      let x: number
      let y: number
      if (centered) {
        const main = (area.closest('[data-main-area]') ?? area).getBoundingClientRect()
        x = main.left + main.width / 2 - box.left - popup.offsetWidth / 2
        y = (main.top + MAIN_AREA_LOADING_TOP_PX + main.bottom - MAIN_AREA_LOADING_BOTTOM_PX) / 2 - box.top - popup.offsetHeight / 2
      } else {
        const trigger = triggerRef.current?.getBoundingClientRect()
        if (!trigger) return
        x = trigger.left + trigger.width / 2 - box.left - popup.offsetWidth / 2
        y = trigger.bottom - box.top + GAP
      }
      const next = { x: Math.round(clamp(x, maxX)), y: Math.round(clamp(y, maxY)), maxX, maxY }
      setBase(current => (current.x === next.x && current.y === next.y && current.maxX === maxX && current.maxY === maxY ? current : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    observer.observe(popup)
    return () => observer.disconnect()
  }, [areaRef, popupRef, triggerRef, centered])

  const left = clamp(base.x + (offset?.x ?? 0), base.maxX)
  const top = clamp(base.y + (offset?.y ?? 0), base.maxY)
  const clampOffset = (next: Point) => ({ x: clamp(base.x + next.x, base.maxX) - base.x, y: clamp(base.y + next.y, base.maxY) - base.y })
  return { left, top, clampOffset }
}
