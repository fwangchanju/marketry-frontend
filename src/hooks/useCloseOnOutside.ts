import { useEffect, type RefObject } from 'react'

// 툴바 팝업이 열려 있는 동안 바깥을 누르거나 Esc를 누르면 닫는다.
// MOBILE에서는 팝업이 document.body로 옮겨지므로, 버튼 묶음(root) 밖이라도 팝업(popup) 안을 누른 것은 닫지 않는다.
export function useCloseOnOutside(isOpen: boolean, setIsOpen: (open: boolean) => void, rootRef: RefObject<HTMLElement | null>, popupRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !popupRef.current?.contains(target)) setIsOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, setIsOpen, rootRef, popupRef])
}
