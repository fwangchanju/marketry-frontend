import { useCallback, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'

// 폭이 1024px보다 좁은 PC 화면(태블릿 세로 등)에서는 설정창을 열면 툴바 아이콘·SUMMARY 막대가 들어갈 자리가 없어 닫힌 채로 시작한다(2026-12-23 사용자 결정).
const COMPACT_QUERY = '(max-width: 1023.98px)'

// 좁은 폭에서 연 상태는 저장하지 않고 이 창의 메모리에만 둔다. 페이지를 옮겨도 유지되고, 새로 열면 다시 닫힌 채로 시작한다.
let compactOpen = false
const listeners = new Set<() => void>()
const subscribeCompactOpen = (onChange: () => void) => {
  listeners.add(onChange)
  return () => { listeners.delete(onChange) }
}
const subscribeCompactWidth = (onChange: () => void) => {
  const query = window.matchMedia(COMPACT_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

// 설정창·정보 패널의 열림 상태 — 모든 페이지가 이 훅만 쓴다. 넓은 화면의 저장값(settingsPanel.open)은 좁은 폭에서 읽지도 바꾸지도 않는다.
export function useSettingsPanelOpen(): [boolean, Dispatch<SetStateAction<boolean>>] {
  const isCompact = useSyncExternalStore(subscribeCompactWidth, () => window.matchMedia(COMPACT_QUERY).matches, () => false)
  const compactValue = useSyncExternalStore(subscribeCompactOpen, () => compactOpen, () => false)
  const [wideValue, setWideValue] = useLocalPersistedState('settingsPanel.open', true)
  const setCompactValue = useCallback<Dispatch<SetStateAction<boolean>>>(value => {
    compactOpen = value instanceof Function ? value(compactOpen) : value
    listeners.forEach(listener => listener())
  }, [])
  return isCompact ? [compactValue, setCompactValue] : [wideValue, setWideValue]
}
