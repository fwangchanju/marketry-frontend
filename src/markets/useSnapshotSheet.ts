import { useCallback, useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useSession } from '@/hooks/useSession'
import { useLoginGate } from '@/hooks/useLoginGate'
import { mineSheetReturnPath } from '@/utils/mineSheetReturn'
import { useIsMobileMarketryLocked, useTaxonomySelection } from '@/hooks/useTaxonomySelection'

export type SnapshotSheet = 'MARKETRY' | 'MINE'

// 일본·미국 화면의 모드(MARKETRY·내 기준). 한국 화면과 같은 브라우저 공통 선택을 쓰므로, 페이지와 시장을 옮겨도 고른 모드가 유지된다.
// 주소의 ?sheet=MINE·MARKETRY는 그 모드로 고른 뒤 주소에서 지운다(한국 CustomPage와 같다).
// 내 기준은 로그인한 회원 모두가 쓴다(2026-12-06 사용자 결정 — 전에는 관리자만). 비로그인에게는 MARKETRY로 보이고, 내 기준을 누르면
// 한국 화면처럼 로그인 창을 연다. 브라우저에 저장한 선택은 그대로 둔다.
export function useSnapshotSheet(storageKey?: string) {
  const { data: session, isLoading: isSessionLoading } = useSession()
  const { requireLogin } = useLoginGate()
  const { pathname, search, hash } = useLocation()
  const isGuestKnown = !isSessionLoading && session?.authenticated !== true
  const [searchParams, setSearchParams] = useSearchParams()
  const [selected, setSelected] = useTaxonomySelection('MARKETRY', storageKey)
  // 내 기준 버튼은 모두에게 보인다(비로그인은 누르면 로그인 창).
  const canUseMine = true
  const explicit = searchParams.get('sheet')?.toUpperCase() ?? null
  const urlChoice = explicit === 'MINE' || explicit === 'MARKETRY' ? explicit : null
  useEffect(() => {
    if (urlChoice === null) return
    setSelected(urlChoice)
    setSearchParams(previous => {
      const params = new URLSearchParams(previous)
      params.delete('sheet')
      return params
    }, { replace: true })
  }, [urlChoice, setSelected, setSearchParams])
  const mobileMarketryLocked = useIsMobileMarketryLocked(storageKey)
  const sheet: SnapshotSheet = !mobileMarketryLocked && session?.authenticated === true && (urlChoice ?? selected) === 'MINE' ? 'MINE' : 'MARKETRY'
  const selectSheet = useCallback((next: SnapshotSheet) => {
    if (next === 'MINE' && isGuestKnown) {
      void requireLogin(mineSheetReturnPath(pathname, search, hash))
      return
    }
    setSelected(next)
  }, [setSelected, isGuestKnown, requireLogin, pathname, search, hash])
  return { sheet, canUseMine, selectSheet }
}
