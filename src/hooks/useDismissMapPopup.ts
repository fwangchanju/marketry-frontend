import type { RefObject } from 'react'
import type { PopupState } from '@/components/Popup'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'

// 지도 팝업이 떠 있는 동안 팝업 밖을 누르거나 Esc를 누르면 닫는다.
// 우클릭 창이 떠 있으면 지도를 누를 때 창만 닫고 그룹·차트로 들어가지 않는다(2027-01-01 사용자 결정). 마우스를 따라다니는 팝업은 그대로 들어간다.
export function useDismissMapPopup(popup: PopupState | null, setPopup: (popup: null) => void, mapRef: RefObject<HTMLElement | null>) {
  useCloseOnOutside(popup !== null, () => setPopup(null), ['[data-heatmap-popup]'], { swallowTap: popup?.tooltip ? undefined : mapRef })
}
