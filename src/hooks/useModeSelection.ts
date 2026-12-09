import { useCallback, useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useLoginGate } from '@/hooks/useLoginGate'
import { useSession } from '@/hooks/useSession'
import { useIsMobileModeScreen, useTaxonomySelection, type TaxonomySelection } from '@/hooks/useTaxonomySelection'
import { deleteModeParam, mineModeReturnPath, modeParam } from '@/utils/modeParam'

type ModeSelectionOptions = {
  // 이 화면에서 고를 수 있는 Mode. 한국은 MARKETRY·거래소(KRX)·내 기준, 일본·미국은 MARKETRY·내 기준이다.
  allowed: readonly TaxonomySelection[]
  defaultSelection?: TaxonomySelection
  // 자기 저장 키를 쓰는 화면(MOBILE·관리 기본값)은 주소의 Mode 값을 받지 않는다.
  storageKey?: string
  // false면 주소의 Mode 값을 받지 않는다(텔레그램 판처럼 선택이 정해진 화면).
  readsUrl?: boolean
}

// 주소 값을 이 화면의 Mode로 바꾼다. 옛 값(NXT→거래소, MYMAP→내 기준)도 받는다. 이 화면에 없는 Mode면 null이다.
function urlModeFor(raw: string | null, allowed: readonly TaxonomySelection[]): TaxonomySelection | null {
  const mode = raw === 'NXT' ? 'KRX' : raw === 'MYMAP' ? 'MINE' : raw
  return mode && (allowed as readonly string[]).includes(mode) ? (mode as TaxonomySelection) : null
}

// 세 시장 모든 화면의 Mode 선택(MARKETRY·거래소·내 기준). 고른 Mode는 브라우저에 저장해 페이지·시장을 옮겨도 유지된다.
// - 내 기준은 로그인이 필요하다. 비로그인에게는 MARKETRY로 보이고, 저장해 둔 선택은 그대로 둔다. 비로그인이 내 기준을 고르면 로그인 창을 연다.
// - 주소의 Mode 값(?mode=, 옛 ?sheet=)은 로그인 확인이 끝난 뒤에 저장하고 주소에서 지운다. 확인 전에는 저장이 막혀 있어(settingsStorageGate)
//   그 전에 저장하면 확인 뒤 옛 선택으로 되돌아간다. 비로그인의 내 기준 주소는 선택을 바꾸지 않고 로그인 창만 연다.
// - MOBILE은 폰 전용 저장 칸에서 MARKETRY·내 기준만 고르고(useTaxonomySelection, 설정 창 MODE) 주소 값은 받지 않는다.
export function useModeSelection({ allowed, defaultSelection = 'MARKETRY', storageKey, readsUrl = true }: ModeSelectionOptions) {
  const { data: session, isLoading: isSessionLoading } = useSession()
  const isLoggedIn = session?.authenticated === true
  const isGuestKnown = !isSessionLoading && !isLoggedIn
  const { requireLogin } = useLoginGate()
  const { pathname, search, hash } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [stored, setStored] = useTaxonomySelection(defaultSelection, storageKey)
  const isMobileMode = useIsMobileModeScreen(storageKey)
  const urlMode = readsUrl && !storageKey && !isMobileMode ? urlModeFor(modeParam(searchParams), allowed) : null

  useEffect(() => {
    if (!urlMode || isSessionLoading) return
    if (urlMode === 'MINE' && !isLoggedIn) void requireLogin(mineModeReturnPath(pathname, search, hash))
    else setStored(urlMode)
    setSearchParams(previous => deleteModeParam(previous), { replace: true })
  }, [urlMode, isSessionLoading, isLoggedIn, requireLogin, pathname, search, hash, setStored, setSearchParams])

  // 고른 Mode(저장값, 주소에 값이 있으면 그 값). 비로그인의 내 기준도 그대로 둔다.
  const selection = urlMode ?? stored
  // 화면에 실제로 쓰는 Mode. 내 기준은 로그인이 확인돼야 쓴다.
  const taxonomy: TaxonomySelection = selection === 'MINE' && !isLoggedIn ? 'MARKETRY' : selection
  // 내 기준을 골라 둔 사람이 로그인 확인 전에 다른 분류를 받았다가 바뀌지 않도록, 확인이 끝날 때까지 기다리게 한다.
  const isWaitingForSession = selection === 'MINE' && isSessionLoading

  const select = useCallback((next: TaxonomySelection) => {
    if (next === 'MINE' && isGuestKnown) {
      void requireLogin(mineModeReturnPath(pathname, search, hash))
      return
    }
    setStored(next)
    // 로그인 확인 중에 주소 값이 남아 있으면 새 선택을 덮으므로 함께 지운다.
    if (urlMode) setSearchParams(previous => deleteModeParam(previous), { replace: true })
  }, [isGuestKnown, requireLogin, pathname, search, hash, setStored, urlMode, setSearchParams])

  return { selection, taxonomy, isWaitingForSession, select, isLoggedIn, isSessionLoading }
}
