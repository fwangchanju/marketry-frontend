import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import type { useCreateSector } from '@/hooks/useMineClassification'
import { appAlert, appConfirm } from '@/utils/appDialogBus'
import { isProtectedSectorName } from '@/utils/protectedSector'

type CreateSectorMutate = ReturnType<typeof useCreateSector>['mutate']
type GuideSector = { id: number; parentId: number | null; name: string }

// 이번 방문에서 시작 안내를 이미 띄운 시장. SECTOR·STOCK을 오가도(일본·미국은 화면 부품이 다르다) 시장마다 한 번만 띄운다.
// 그 시장에 그룹이 생기면 지워서, 전부 지웠다가 다시 비면 또 띄운다.
const startGuideShown = new Set<string>()

// 내 기준 시작 안내 — 한국·일본·미국(이후 대만 등) SECTOR·STOCK이 같이 쓴다(2026-12-06 사용자 결정: 공통으로, 새 시장도 자동으로).
// 기준은 시장마다 따로다: 그 시장에 회원이 만든 대분류가 하나도 없으면 안내가 뜨고, 하나라도 있으면 뜨지 않는다.
// 미분류·신규 상장·거래 정지는 처음부터 주어지는 분류라 세지 않는다.
//   1. 시작 안내(정보 창): 비어 있는 동안 시장마다 한 번.
//   2. 첫 그룹 안내(확인 창): 빈 상태에서 대분류를 처음 추가하면 종목 페이지로 바로 갈 수 있게 한다. withFirstGroupGuide로 추가 동작을 감싼다.
//   3. 첫 종목 안내(확인 창): 내가 만든 그룹에 담긴 종목이 하나도 없다가 처음 담기면(한 종목·일괄·엑셀 모두) 지도 페이지로 갈 수 있게 한다.
//      페이지를 연 뒤 0에서 1 이상이 될 때만 뜬다(처음 받아 온 값으로는 띄우지 않는다). STOCK 화면만 assignedSectorIds를 넘긴다.
// 제목은 세 창이 "내 기준으로 분류하기 (n/3단계)"로 이어진다(2026-12-06 사용자 결정).
// market: 시장 구분 값. sectors: 내 기준 업종 목록(아직 모르면 undefined). isActive: 내 기준을 편집할 수 있고 자료가 다 온 상태.
export function useMineSetupGuide({ market, sectors, isActive, stockPath, mapPath, assignedSectorIds }: {
  market: string
  sectors: readonly GuideSector[] | undefined
  isActive: boolean
  stockPath: string
  mapPath: string
  // 종목마다 담긴 업종 번호(없으면 null). 아직 모르면 undefined.
  assignedSectorIds?: readonly (number | null)[]
}) {
  const navigate = useNavigate()
  const hasOwnTopSector = (sectors ?? []).some(item => item.parentId === null && !isProtectedSectorName(item.name))
  const isEmpty = isActive && sectors !== undefined && !hasOwnTopSector

  useEffect(() => {
    if (sectors !== undefined && hasOwnTopSector) startGuideShown.delete(market)
  }, [market, sectors, hasOwnTopSector])

  useEffect(() => {
    if (!isEmpty || startGuideShown.has(market)) return
    startGuideShown.add(market)
    void appAlert('SECTOR 페이지에서 그룹을 추가해 보세요.', { title: '내 기준으로 분류하기 (1/3단계)' })
  }, [isEmpty, market])

  // 3단계 — 내가 만든 그룹(보호 분류 제외)에 담긴 종목 수가 0에서 늘면 띄운다.
  const ownSectorIds = new Set((sectors ?? []).filter(item => !isProtectedSectorName(item.name)).map(item => item.id))
  const ownAssignedCount = isActive && sectors !== undefined && assignedSectorIds !== undefined
    ? assignedSectorIds.filter(id => id !== null && ownSectorIds.has(id)).length
    : null
  const previousOwnAssigned = useRef<{ market: string; count: number } | null>(null)
  useEffect(() => {
    const previous = previousOwnAssigned.current
    if (ownAssignedCount === null) {
      previousOwnAssigned.current = null
      return
    }
    previousOwnAssigned.current = { market, count: ownAssignedCount }
    if (!previous || previous.market !== market || previous.count !== 0 || ownAssignedCount === 0) return
    void appConfirm('MAP 페이지에서 내 기준 지도를 확인해 보세요.', { title: '내 기준으로 분류하기 (3/3단계)', confirmLabel: 'MAP 페이지로', cancelLabel: '닫기' })
      .then(go => { if (go) navigate(mapPath) })
  }, [ownAssignedCount, market, mapPath, navigate])

  // 처음 여부는 추가하기 전 상태로 정한다.
  const withFirstGroupGuide = (mutate: CreateSectorMutate): CreateSectorMutate => (variables, options) => {
    const isFirstGroup = isActive && !hasOwnTopSector && variables.parentId === null
    mutate(variables, {
      ...options,
      onSuccess: (...args) => {
        options?.onSuccess?.(...args)
        if (!isFirstGroup) return
        void appConfirm('이제 STOCK 페이지로 가서 추가한 그룹에 종목을 담아 보세요.', { title: '내 기준으로 분류하기 (2/3단계)', confirmLabel: 'STOCK 페이지로', cancelLabel: '닫기' })
          .then(go => { if (go) navigate(stockPath) })
      },
    })
  }

  return { withFirstGroupGuide }
}
