import { useEffect } from 'react'
import type { PopupState } from '@/components/Popup'

// 지도 팝업(MAP·SUMMARY)이 떠 있는 동안 팝업 밖을 누르거나 Esc를 누르면 닫는다.
export function useDismissMapPopup(popup: PopupState | null, setPopup: (popup: null) => void) {
  useEffect(() => {
    if (!popup) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-heatmap-popup]')) return
      setPopup(null)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setPopup(null)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [popup, setPopup])
}
