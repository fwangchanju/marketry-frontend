import type { PopupState } from '@/components/Popup'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'

// 지도 팝업(MAP·SUMMARY)이 떠 있는 동안 팝업 밖을 누르거나 Esc를 누르면 닫는다.
export function useDismissMapPopup(popup: PopupState | null, setPopup: (popup: null) => void) {
  useCloseOnOutside(popup !== null, () => setPopup(null), ['[data-heatmap-popup]'])
}
