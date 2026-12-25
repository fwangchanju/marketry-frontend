import { useLayoutEffect, useState, type RefObject } from 'react'

interface Point { x: number; y: number }

const GAP = 4
const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(0, max))

// 지도 위 팝업(종목 검색·링크)을 누른 툴바 아이콘 바로 아래, 아이콘과 가로 가운데를 맞춰 둔다(2026-12-25 사용자 결정, 예전에는 지도 가운데).
// area(지도 영역) 밖으로는 나가지 않는다. offset은 끌어서 옮긴 만큼이다. 창·팝업 크기가 바뀌면 다시 잰다.
export function usePopupBelowTrigger({ areaRef, popupRef, triggerRef, offset }: {
  areaRef: RefObject<HTMLElement | null>
  popupRef: RefObject<HTMLElement | null>
  triggerRef: RefObject<HTMLElement | null>
  offset?: Point
}): { left: number; top: number; clampOffset: (next: Point) => Point } {
  const [base, setBase] = useState({ x: 0, y: 0, maxX: 0, maxY: 0 })
  useLayoutEffect(() => {
    const area = areaRef.current
    const popup = popupRef.current
    if (!area || !popup) return
    const measure = () => {
      const trigger = triggerRef.current?.getBoundingClientRect()
      if (!trigger) return
      const box = area.getBoundingClientRect()
      const maxX = box.width - popup.offsetWidth
      const maxY = box.height - popup.offsetHeight
      const next = { x: clamp(trigger.left + trigger.width / 2 - box.left - popup.offsetWidth / 2, maxX), y: clamp(trigger.bottom - box.top + GAP, maxY), maxX, maxY }
      setBase(current => (current.x === next.x && current.y === next.y && current.maxX === maxX && current.maxY === maxY ? current : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    observer.observe(popup)
    return () => observer.disconnect()
  }, [areaRef, popupRef, triggerRef])

  const left = clamp(base.x + (offset?.x ?? 0), base.maxX)
  const top = clamp(base.y + (offset?.y ?? 0), base.maxY)
  const clampOffset = (next: Point) => ({ x: clamp(base.x + next.x, base.maxX) - base.x, y: clamp(base.y + next.y, base.maxY) - base.y })
  return { left, top, clampOffset }
}
