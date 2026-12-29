import { useEffect, useEffectEvent, type RefObject } from 'react'
import { wheelStep } from '@/utils/wheelStep'

// 휠을 굴리면 화면이 새로 만들어질 수 있어 마지막으로 굴린 시각은 부품 밖에 둔다.
let lastWheelAt = -Infinity

// 툴바 배지 위에서 휠을 굴리면 한 칸씩 옮긴다(국가 배지·날짜 배지). 아래로 굴리면 1, 위로 굴리면 -1이다.
export function useWheelStep(ref: RefObject<HTMLElement | null>, enabled: boolean, onStep: (step: -1 | 1) => void) {
  const onWheel = useEffectEvent((event: WheelEvent) => {
    // Ctrl+휠은 브라우저 확대다.
    if (event.ctrlKey) return
    event.preventDefault()
    const step = wheelStep(event.deltaY, event.timeStamp, lastWheelAt)
    lastWheelAt = event.timeStamp
    if (step !== 0) onStep(step)
  })
  // React의 onWheel은 화면 스크롤을 막지 못해 직접 건다.
  useEffect(() => {
    const badge = ref.current
    if (!enabled || !badge) return
    const listener = (event: WheelEvent) => onWheel(event)
    badge.addEventListener('wheel', listener, { passive: false })
    return () => badge.removeEventListener('wheel', listener)
  }, [ref, enabled])
}
