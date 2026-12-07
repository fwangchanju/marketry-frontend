import { useCallback, useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'
import { useLoginGate } from '@/hooks/useLoginGate'
import { deleteModeParam, mineModeReturnPath, modeParam } from '@/utils/modeParam'
import { useIsMobileMarketryLocked, useTaxonomySelection } from '@/hooks/useTaxonomySelection'

export type SnapshotTaxonomy = 'MARKETRY' | 'MINE'

// 일본·미국 화면의 모드(MARKETRY·내 기준). 한국 화면과 같은 브라우저 공통 선택을 쓰므로, 페이지와 시장을 옮겨도 고른 모드가 유지된다.
// 주소의 ?mode=MINE·MARKETRY(옛 ?sheet=도)는 그 모드로 고른 뒤 주소에서 지운다(한국 SECTOR·STOCK 화면과 같다).
// 내 기준은 로그인한 회원 모두가 쓴다(2026-12-06 사용자 결정 — 전에는 관리자만). 비로그인에게는 MARKETRY로 보이고, 내 기준을 누르면
// 한국 화면처럼 로그인 창을 연다. 브라우저에 저장한 선택은 그대로 둔다.
export function useSnapshotTaxonomy(storageKey?: string) {
  const { data: session, isLoading: isSessionLoading } = useSession()
  const { requireLogin } = useLoginGate()
  const { pathname, search, hash } = useLocation()
  const isGuestKnown = !isSessionLoading && session?.authenticated !== true
  const [searchParams, setSearchParams] = useSearchParams()
  const [selected, setSelected] = useTaxonomySelection('MARKETRY', storageKey)
  // 내 기준 버튼은 모두에게 보인다(비로그인은 누르면 로그인 창).
  const canUseMine = true
  const explicit = modeParam(searchParams)
  const urlChoice = explicit === 'MINE' || explicit === 'MARKETRY' ? explicit : null
  // 로그인 확인이 끝난 뒤에 처리한다. 확인 전에는 브라우저 저장이 막혀 있어(settingsStorageGate) 선택이 메모리에만 들어갔다가,
  // 확인이 끝나면 저장된 옛 선택으로 되돌아간다(2026-12-07 운영에서 확인).
  useEffect(() => {
    if (urlChoice === null || isSessionLoading) return
    setSelected(urlChoice)
    setSearchParams(previous => deleteModeParam(previous), { replace: true })
  }, [urlChoice, isSessionLoading, setSelected, setSearchParams])
  const mobileMarketryLocked = useIsMobileMarketryLocked(storageKey)
  const taxonomy: SnapshotTaxonomy = !mobileMarketryLocked && session?.authenticated === true && (urlChoice ?? selected) === 'MINE' ? 'MINE' : 'MARKETRY'
  const selectTaxonomy = useCallback((next: SnapshotTaxonomy) => {
    if (next === 'MINE' && isGuestKnown) {
      void requireLogin(mineModeReturnPath(pathname, search, hash))
      return
    }
    setSelected(next)
  }, [setSelected, isGuestKnown, requireLogin, pathname, search, hash])
  return { taxonomy, canUseMine, selectTaxonomy }
}
