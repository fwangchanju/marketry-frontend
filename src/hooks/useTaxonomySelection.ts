import { useCallback, useSyncExternalStore } from 'react'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { canReadSettingsStorage, canWriteSettingsStorage, subscribeSettingsStorageGate } from '@/utils/settingsStorageGate'

export type TaxonomySelection = 'MARKETRY' | 'KRX' | 'MINE'

export const DEFAULT_TAXONOMY_STORAGE_KEY = 'heatmap.taxonomySelection'
const CHANGE_EVENT = 'marketry:taxonomy-selection'
const memorySelections = new Map<string, TaxonomySelection>()
const memoryOnlyKeys = new Set<string>()

function getSelection(storageKey: string): TaxonomySelection | null {
  if (memoryOnlyKeys.has(storageKey)) return memorySelections.get(storageKey) ?? null
  // 비로그인은 저장값을 읽지 않고 이 화면의 메모리에 둔 선택만 쓴다(settingsStorageGate).
  if (!canReadSettingsStorage()) return memorySelections.get(storageKey) ?? null
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (raw === null) return null
    let value: unknown
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
    // 예전에 저장된 값(소문자, mymap)도 새 이름으로 읽는다.
    if (typeof value !== 'string') return null
    const key = value.toLowerCase() === 'mymap' ? 'MINE' : value.toUpperCase()
    return key === 'MARKETRY' || key === 'KRX' || key === 'MINE' ? key : null
  } catch {
    memoryOnlyKeys.add(storageKey)
    return memorySelections.get(storageKey) ?? null
  }
}

function setSelection(storageKey: string, next: TaxonomySelection) {
  memorySelections.set(storageKey, next)
  // 로그인한 사용자만 이 브라우저에 저장한다.
  if (canWriteSettingsStorage()) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
      memoryOnlyKeys.delete(storageKey)
    } catch {
      memoryOnlyKeys.add(storageKey)
    }
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

const getServerSelection = () => null

export const MOBILE_TAXONOMY_STORAGE_KEY = 'mobile.taxonomySelection'
const noopSelect = () => {}

// MOBILE은 MARKETRY 모드로 고정한다(2026-12-06 사용자 결정). PC에서 고른 모드·주소의 sheet 요청과 관계없이 지도·그래프 모두 MARKETRY다.
// 텔레그램 렌더러 판(?capture=mobile)은 관리 기본값을 따로 쓰므로 제외한다. 관리자 기본값 화면처럼 자기 키를 쓰는 곳도 건드리지 않는다.
export function useIsMobileMarketryLocked(storageKey: string = DEFAULT_TAXONOMY_STORAGE_KEY): boolean {
  const isNarrow = useIsNarrowScreen()
  const isCapture = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('capture')
  return isNarrow && !isCapture && (storageKey === DEFAULT_TAXONOMY_STORAGE_KEY || storageKey === MOBILE_TAXONOMY_STORAGE_KEY)
}

// 기본 키는 지도·그룹·커스텀이 공유하며, 로그인한 사용자는 탭을 닫은 뒤에도 이 브라우저에 선택을 저장한다(비로그인은 저장하지 않는다).
// 모바일 지도·그래프는 PC와 선택이 섞이지 않도록 자기 키(storageKey)를 넘긴다.
export function useTaxonomySelection(
  defaultSelection: TaxonomySelection = 'MARKETRY',
  storageKey: string = DEFAULT_TAXONOMY_STORAGE_KEY,
): [TaxonomySelection, (next: TaxonomySelection) => void] {
  const subscribe = useCallback((onChange: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) onChange()
    }
    window.addEventListener(CHANGE_EVENT, onChange)
    window.addEventListener('storage', onStorage)
    // 로그인 여부가 확인되면 저장값을 다시 읽는다(비로그인이면 저장값을 쓰지 않는다).
    const unsubscribeGate = subscribeSettingsStorageGate(onChange)
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange)
      window.removeEventListener('storage', onStorage)
      unsubscribeGate()
    }
  }, [storageKey])
  const getSnapshot = useCallback(() => getSelection(storageKey), [storageKey])
  const select = useCallback((next: TaxonomySelection) => setSelection(storageKey, next), [storageKey])
  const selection = useSyncExternalStore(subscribe, getSnapshot, getServerSelection)
  const mobileLocked = useIsMobileMarketryLocked(storageKey)
  // MOBILE에서는 저장된 선택을 읽지도 바꾸지도 않는다 — PC에서 이 브라우저에 저장해 둔 선택은 그대로 남는다.
  if (mobileLocked) return ['MARKETRY', noopSelect]
  return [selection ?? defaultSelection, select]
}
