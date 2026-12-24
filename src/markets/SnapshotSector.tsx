import { getProtectedSectorHint, UNCLASSIFIED_SECTOR_NAME } from '@/utils/protectedSector'
import { SNAPSHOT_MAX_DEPTH, useSnapshotSectors } from '@/markets/snapshotSectors'
import { useSectorDeleteFlow } from '@/hooks/useSectorDeleteFlow'
import { useCreateSector, useRenameSector, useReparentSector } from '@/hooks/useMineClassification'
import { useSnapshotPublishedAt } from '@/markets/useSnapshotPublishedAt'
import { snapshotModeLimit } from '@/markets/marketPanel'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotClassification } from '@/markets/useSnapshotClassification'
import { sheetMenu } from '@/utils/marketMenu'
import SnapshotPublishControls from '@/markets/SnapshotPublishControls'
import { isAdminSession } from '@/utils/adminAccess'
import SectorTable from '@/components/SectorTable'
import { useSession } from '@/hooks/useSession'
import { snapshotMarketInfo } from '@/utils/markets'

import SheetScreen from '@/components/SheetScreen'
import { useMineSetupGuide } from '@/hooks/useMineSetupGuide'
import { useMarketStocks } from '@/markets/useMarketStocks'
import { useMarketQuotes } from '@/markets/useMarketQuotes'
import { SNAPSHOT_MARKETS } from '@/markets/snapshotMarkets'
import { snapshotRoute, type SnapshotMarket } from '@/utils/markets'

// 일본·미국에는 거래 정지·재개가 없어 미분류 안내는 분류 없음과의 차이만 적는다(2026-12-06). 신규 편입은 공통 안내를 쓴다.
const protectedHint = (name: string) => (name === UNCLASSIFIED_SECTOR_NAME ? '미분류와 분류 없음의 차이는 지도 표시 여부입니다.' : getProtectedSectorHint(name))
// 스냅샷 시장의 SECTOR 데이터와 편집 동작을 공통 화면에 넘긴다.
export default function SnapshotSector({ market }: { market: SnapshotMarket }) {
  const { currencyUnit } = SNAPSHOT_MARKETS[market]
  const { data: session } = useSession()
  // 분류 편집은 내 기준에서만 한다. MARKETRY 모드는 MARKETRY 분류를 읽기만 한다.
  const { taxonomy, selectTaxonomy } = useSnapshotTaxonomy(market)
  const modeLimit = snapshotModeLimit(market)
  const publishedAt = useSnapshotPublishedAt(market, taxonomy)
  const canEdit = session?.authenticated === true && taxonomy === 'MINE'
  const quotes = useMarketQuotes(market)
  const stocks = useMarketStocks(market)
  const stockCodes = stocks.codes
  const { sectors: sectorInfos, classifications } = useSnapshotClassification(market, taxonomy)
  // 편집은 한국과 같은 훅에 시장만 넘긴다. 삭제도 한국처럼 서버가 옮길 종목 수를 세어 확인한다.
  const create = useCreateSector({ market })
  const rename = useRenameSector(market)
  const reparent = useReparentSector(market)
  const { remove } = useSectorDeleteFlow(market)
  const { sectors, sectorStats: stats } = useSnapshotSectors(sectorInfos.data, stockCodes, classifications.data, quotes.data?.quotes)
  const isExchange = taxonomy === 'KRX'
  // 거래소 모드에서는 종목이 없는 그룹(새 종목용 미분류 등)을 보이지 않는다.
  const shownSectors = isExchange ? sectors.filter(sector => (stats.get(sector.id)?.stockCount ?? 0) > 0) : sectors
  const isLoading = sectorInfos.isLoading || classifications.isLoading || quotes.isLoading || stocks.isLoading
  const isError = sectorInfos.isError || classifications.isError || quotes.isError || stocks.isError
  const { withFirstGroupGuide } = useMineSetupGuide({ market, sectors: sectorInfos.data, isActive: canEdit && !isLoading && !isError, stockPath: snapshotRoute('/stock', market), mapPath: snapshotRoute('/map', market) })
  const retry = () => { void sectorInfos.refetch(); void classifications.refetch(); void quotes.refetch(); void stocks.refetch() }
  return (
    <SheetScreen
      page="SECTOR"
      label={snapshotMarketInfo(market).badgeLabel}
      menu={sheetMenu('sector', market, true, taxonomy === 'MINE')}
      taxonomy={taxonomy}
      state={isLoading ? { status: 'loading' } : isError ? { status: 'error', retry } : { status: 'ready' }}
      canEdit={canEdit}
      editItems={[]}
      readOnlyNote={null}
      publishControls={isAdminSession(session) && taxonomy === 'MINE' ? <SnapshotPublishControls market={market} /> : null}
      isCaptureReady={!isLoading}
      isMineEmpty={taxonomy === 'MINE' && !isLoading && !isError && sectors.length === 0}
      mineSetupPath={snapshotRoute('/sector', market)}
      panel={{ onlyTaxonomy: modeLimit.only, snapshotTime: publishedAt, alsoTaxonomies: modeLimit.also, withoutMiddle: modeLimit.withoutMiddle, onSelectTaxonomy: next => selectTaxonomy(next === 'NXT' ? 'KRX' : next) }}
    >
      {slots => (
        // 거래소 모드는 한국처럼 하늘색으로 그린다.
        <div data-sector-profile={isExchange ? 'exchange' : undefined} className="flex min-h-0 flex-1 flex-col">
          <SectorTable
            sectors={shownSectors}
            showProtectedDelete={false}
            sectorStats={stats}
            toolbarContainer={slots.toolbar}
            settingsActionsTarget={slots.history}
            actions={canEdit ? { create: withFirstGroupGuide(create.mutate), rename: rename.mutate, reparent: reparent.mutate, remove: (id, name) => void remove(id, name) } : null}
            currency={currencyUnit}
            maxDepth={SNAPSHOT_MAX_DEPTH}
            protectedHint={protectedHint}
          />
        </div>
      )}
    </SheetScreen>
  )
}
