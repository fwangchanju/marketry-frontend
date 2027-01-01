import { KoreaMineStock, KoreaReadOnlyStock } from '@/markets/KoreaStock'
import { useMemo } from 'react'
import { useNewStockNotice } from '@/hooks/useNewStockNotice'
import { sheetMenu } from '@/utils/marketMenu'
import { useLocation, useSearchParams } from 'react-router-dom'
import GroupTable from '@/components/GroupTable'
import MarketryPublishControls from '@/components/MarketryPublishControls'
import { MARKET_LABEL } from '@/utils/marketOptions'
import ReadOnlyTaxonomySheet from '@/components/ReadOnlyTaxonomySheet'
import { useModeSelection } from '@/hooks/useModeSelection'
import { useMineGroups, useStockGroups } from '@/hooks/useMineClassification'
import { useHeatmap, useStockCatalog } from '@/hooks/useHeatmap'
import { useSession } from '@/hooks/useSession'
import { useLoginGate } from '@/hooks/useLoginGate'
import { useMineSetupGuide } from '@/hooks/useMineSetupGuide'
import { isAdminSession } from '@/utils/adminAccess'
import { STOCK_KOREA } from '@/utils/sheetRoutes'
import { buildGroupStats } from '@/utils/groupOrder'

import SheetScreen from '@/components/SheetScreen'
import { useCreateGroup, useRenameGroup, useReparentGroup } from '@/hooks/useMineClassification'
import { useGroupDeleteFlow } from '@/hooks/useGroupDeleteFlow'
import { GROUP_KOREA } from '@/utils/sheetRoutes'
import { getProtectedGroupHint } from '@/utils/protectedGroup'

// 한국 GROUP·STOCK의 데이터와 편집 동작을 공통 화면에 넘긴다. 누구든 로그인하면 자신의 분류를 고칠 수 있고,
// 비로그인도 MARKETRY·거래소 분류는 읽을 수 있다. 내 기준을 누르면 로그인 팝업이 뜬다.
const KOREA_MODES = ['MARKETRY', 'KRX', 'MINE'] as const

export default function KoreaSheet() {
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  // /group/korea는 GROUP 화면이고, /stock/korea는 종목 화면이다.
  const mode = pathname === STOCK_KOREA || searchParams.get('mode') === 'stock' ? 'stock' : 'group'
  // 분류 시트 — 내 기준(mine)만 편집할 수 있다. ?mode=krx는 읽기 전용 KRX 시트, ?mode=marketry는 올린
  // MARKETRY를 읽기 전용으로 보여준다(MARKETRY는 내 기준에서 올려서 바꾼다).
  // 예전 주소(?mode=nxt·?sheet=nxt)는 KRX 시트로 연다.
  const { data: session } = useSession()
  const isAdmin = isAdminSession(session)
  const { requireLogin } = useLoginGate()
  const { taxonomy, isWaitingForSession, select: handleSelectTaxonomy, isLoggedIn, isSessionLoading } = useModeSelection({ allowed: KOREA_MODES })
  const isReadOnlyTaxonomy = taxonomy !== 'MINE'
  const {
    data: groups,
    isLoading: isGroupsLoading,
    isError: isGroupsError,
    refetch: refetchGroups,
  } = useMineGroups({ enabled: isLoggedIn, market: 'KOREA' })
  const {
    data: stockGroups,
    isLoading: isStockGroupsLoading,
    isError: isStockGroupsError,
    refetch: refetchStockGroups,
  } = useStockGroups({ enabled: isLoggedIn })

  // 선택한 분류에 맞는 최종 갱신 시각을 가져오며 거래소 시트에서는 본문 데이터도 함께 쓴다.
  // 비로그인에게는 시트가 MARKETRY·거래소뿐이라 지도 조회는 항상 열려 있다. 내 기준은 로그인과 세션 확인을 마친 뒤에만 받는다.
  const canReadTaxonomy = (isLoggedIn || taxonomy !== 'MINE') && !isWaitingForSession
  const {
    data: taxonomyMap,
    isLoading: isTaxonomyLoading,
    isError: isTaxonomyError,
    refetch: refetchTaxonomy,
  } = useHeatmap('ALL_STOCK', taxonomy, false, { enabled: canReadTaxonomy, includeSuspended: true })

  // 업종별 시가총액 합·종목 수(필터 전 전체 종목 기준) — MARKETRY·거래소 업종 표와 같은 계산이다. 내 기준 업종 표의 숫자 칸·기본 순서와 업종 선택 목록의 "시가총액 순"에 쓴다.
  const groupStats = useMemo(() => buildGroupStats(taxonomyMap?.items), [taxonomyMap])

  // 읽기 전용 시트의 시장·거래소 분류명은 회원 데이터가 아니라 공통 종목 정보에서 받는다.
  // 종목 표의 마켓·거래소 분류 열은 세 시트(MARKETRY·거래소·내 기준)가 모두 쓰므로, 종목 화면에서는 시트와 상관없이 불러온다.
  const {
    data: stockCatalog,
    isLoading: isStockCatalogLoading,
    isError: isStockCatalogError,
    refetch: refetchStockCatalog,
  } = useStockCatalog({ enabled: isReadOnlyTaxonomy || mode === 'stock' })
  const stockMarkets = useMemo(
    () => new Map((stockCatalog ?? []).map(item => [item.stockCode, item.market])),
    [stockCatalog],
  )

  const createGroup = useCreateGroup({ market: 'KOREA' })
  const renameGroup = useRenameGroup('KOREA')
  const reparentGroup = useReparentGroup('KOREA')
  const { remove: removeGroup } = useGroupDeleteFlow('KOREA')
  // 내 기준 시작 안내·첫 그룹 안내는 네 시장이 같은 훅을 쓴다(시장마다 그룹이 없을 때만 뜬다).
  const { withFirstGroupGuide } = useMineSetupGuide({
    market: 'KOREA',
    groups,
    isActive: !isReadOnlyTaxonomy && isLoggedIn && !isGroupsLoading,
    stockPath: `${STOCK_KOREA}${search}`,
    mapPath: '/map/korea',
    assignedGroupIds: mode === 'stock' && !isStockGroupsLoading && stockGroups ? stockGroups.items.map(item => item.sectorId ?? null) : undefined,
  })
  const handleCreateGroup = withFirstGroupGuide(createGroup.mutate)
  // 내 기준 STOCK에 들어오면 신규 상장 그룹에 새로 들어온 종목을 알린다(일본·미국과 같은 훅).
  const mineGroupIdByCode = useMemo(
    () => (stockGroups ? new Map(stockGroups.items.map(item => [item.stockCode, item.sectorId ?? null])) : undefined),
    [stockGroups],
  )
  useNewStockNotice({ market: 'KOREA', groups, groupIdByCode: mineGroupIdByCode, isActive: mode === 'stock' && !isReadOnlyTaxonomy && isLoggedIn && !isGroupsLoading && !isStockGroupsLoading })

  // 세션 확인 중이거나(로그인 여부를 아직 모름) 로그인 사용자의 그룹 목록을 받아오는 동안은 본문 자리에 로딩 원만 보여준다 —
  // 비로그인용 안내와 실제 표가 뒤섞여 잠깐 보였다 사라지는 걸 막는다. 위쪽 바·툴바·설정창은 그대로 두어서(다른 페이지처럼)
  // 로딩이 길어져도 설정창이 사라졌다가 다시 생기지 않는다.
  const isPageLoading = isSessionLoading || (isLoggedIn && isGroupsLoading)

  const isStock = mode === 'stock'
  const isSheetLoading = isReadOnlyTaxonomy ? isTaxonomyLoading || (isStock && isStockCatalogLoading) : isStock && isStockGroupsLoading
  const isSheetError = isReadOnlyTaxonomy ? isTaxonomyError || (isStock && isStockCatalogError) : isGroupsError || (isStock && isStockGroupsError)
  const retrySheet = () => {
    if (isReadOnlyTaxonomy) { void refetchTaxonomy(); if (isStock) void refetchStockCatalog() }
    else { void refetchGroups(); if (isStock) void refetchStockGroups() }
  }
  return (
    <SheetScreen
      page={mode === 'stock' ? 'STOCK' : 'GROUP'}
      label={MARKET_LABEL.ALL_STOCK}
      menu={sheetMenu(mode === 'stock' ? 'stock' : 'group', 'KOREA', true, taxonomy === 'MINE')}
      taxonomy={taxonomy}
      // 내 기준의 업종 목록을 받지 못하면 표를 그리지 않는다 — 비어 있다고 오해하거나 분류 선택지 없이 반쪽 표에서 고치지 않게 한다.
      state={isPageLoading || isSheetLoading ? { status: 'loading' } : isSheetError ? { status: 'error', retry: retrySheet } : { status: 'ready' }}
      canEdit={!isReadOnlyTaxonomy}
      editItems={mode === 'stock' ? ['bulk', 'excel', 'reset'] : []}
      readOnlyNote={null}
      // MARKETRY 분류 업데이트·롤백(관리자 탭)은 그룹·종목 화면에 모두 둔다(2026-12-24 사용자 결정).
      publishControls={isAdmin && taxonomy === 'MINE' ? <MarketryPublishControls market="KOREA" /> : null}
      isCaptureReady={!isPageLoading && (mode !== 'stock' || !isStockGroupsLoading)}
      isMineEmpty={!isReadOnlyTaxonomy && isLoggedIn && !isGroupsLoading && !isGroupsError && !isStockGroupsLoading && !isStockGroupsError && (stockGroups?.items ?? []).every(item => item.sectorId == null)}
      mineSetupPath={GROUP_KOREA}
      panel={{ onRequestLogin: () => requireLogin(pathname), snapshotTime: taxonomyMap?.taxonomyUpdatedAt, onSelectTaxonomy: next => handleSelectTaxonomy(next === 'KRX' || next === 'NXT' ? 'KRX' : next) }}
    >
      {slots => mode === 'stock' ? (isReadOnlyTaxonomy
        ? <KoreaReadOnlyStock key={taxonomy} data={taxonomyMap} isExchange={taxonomy !== 'MARKETRY'} markets={stockMarkets} slots={slots} />
        : <KoreaMineStock items={stockGroups?.items ?? []} groups={groups ?? []} groupStats={groupStats} snapshotTime={stockGroups?.snapshotTime ?? null} slots={slots} />
      ) : isReadOnlyTaxonomy ? (
        <ReadOnlyTaxonomySheet data={taxonomyMap} source={taxonomy === 'MARKETRY' ? 'MARKETRY' : 'KRX'} toolbarContainer={slots.toolbar} />
      ) : (
        <GroupTable
          groups={groups ?? []}
          settingsActionsTarget={slots.history}
          toolbarContainer={slots.toolbar}
          groupStats={groupStats}
          actions={{ create: handleCreateGroup, rename: renameGroup.mutate, reparent: reparentGroup.mutate, remove: removeGroup }}
          currency="원"
          maxDepth={3}
          protectedHint={getProtectedGroupHint}
        />
      )}
    </SheetScreen>
  )
}
