import { useEffect, useEffectEvent, type RefObject } from 'react'
import { useMobileToolbar } from '@/components/MobileToolbarContext'
import { swallowNextClick } from '@/utils/swallowNextClick'

interface Options {
  // Esc를 눌렀을 때 할 일. 안 주면 닫기와 같고, null이면 Esc를 듣지 않는다(팝업이 자기 안에서 Esc를 처리할 때).
  onEscape?: ((event: KeyboardEvent) => void) | null
  // 바깥 누름은 창만 닫고 아래 화면은 누르지 않는다. MOBILE 툴바 안의 팝업은 안 줘도 켜진다. ref를 주면 그 안을 눌렀을 때만 막는다.
  swallowTap?: boolean | RefObject<HTMLElement | null>
}

// 팝업이 열려 있는 동안 바깥을 누르거나 Esc를 누르면 닫는다. 모든 팝업·드롭다운이 이 훅 하나를 쓴다(2026-12-24 공통화).
// inside는 눌러도 닫지 않는 곳이다. 여는 버튼과 팝업의 ref, 또는 CSS 선택자를 넣는다. MOBILE 팝업은 document.body로 옮겨지므로 팝업 ref를 꼭 따로 넣는다.
// 지도 확대처럼 누름을 스스로 처리하고 위로 알리지 않는 곳을 눌러도 닫히도록 누름은 내려가는 길(capture)에서 듣는다.
export function useCloseOnOutside(isOpen: boolean, onClose: () => void, inside: readonly (RefObject<HTMLElement | null> | string)[], { onEscape, swallowTap }: Options = {}) {
  const { isMobile } = useMobileToolbar()
  const handlePointerDown = useEffectEvent((event: PointerEvent) => {
    const target = event.target
    if (target instanceof Element && inside.some(area => (typeof area === 'string' ? target.closest(area) : area.current?.contains(target)))) return
    // 닫기와 같은 자리에서 불러야 팝업이 먼저 사라져 누름 막기를 놓치는 일이 없다.
    const swallows = typeof swallowTap === 'object' ? target instanceof Node && swallowTap.current?.contains(target) : swallowTap ?? isMobile
    if (swallows) swallowNextClick()
    onClose()
  })
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || onEscape === null) return
    if (onEscape) onEscape(event)
    else onClose()
  })
  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (event: PointerEvent) => handlePointerDown(event)
    const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])
}
