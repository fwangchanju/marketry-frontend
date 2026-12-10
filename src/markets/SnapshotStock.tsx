import { useMarketStocks } from '@/markets/useMarketStocks'
import StockTable, { type StockColumn, type StockRow, type StockTableEditor } from '@/components/StockTable'
import { useSnapshotSectors } from '@/markets/snapshotSectors'
import type { SnapshotCategory } from '@/markets/useSnapshotClassification'
import { useSnapshotPublishedAt } from '@/markets/useSnapshotPublishedAt'
import { snapshotModeLimit } from '@/markets/marketPanel'
import { useSnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import { useSnapshotClassification } from '@/markets/useSnapshotClassification'
import MarketryPublishControls from '@/components/MarketryPublishControls'
import StockFiles from '@/markets/StockFiles'
import type { ExportLine } from '@/markets/stockFileLines'
import { useAssignStockSector, useBulkAssignStockSector } from '@/hooks/useHeatmapCustom'
import { customMenu } from '@/utils/marketMenu'
import { useMemo } from 'react'
import { useSession } from '@/hooks/useSession'
import { stockColumnWidthsWithoutTiers,  } from '@/utils/stockTableColumns'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import client from '@/api/client'
import { appAlert } from '@/utils/appDialogBus'
import { toJoEokDecimal } from '@/utils/format'
import { yahooSectorKo } from '@/utils/yahooSector'
import { snapshotMarketInfo } from '@/utils/markets'

import SheetScreen, { type SheetSlots } from '@/components/SheetScreen'
import { SNAPSHOT_STOCK_SHEETS } from '@/markets/snapshotStockSheets'
import { useMarketQuotes } from '@/markets/useMarketQuotes'
import { useExchangeRates } from '@/markets/useExchangeRates'
import { krwRateOf } from '@/utils/exchangeRate'
import { snapshotRoute, type SnapshotMarket } from '@/utils/markets'
import { useMineSetupGuide } from '@/hooks/useMineSetupGuide'
import { useNewStockNotice } from '@/hooks/useNewStockNotice'
import { isAdminSession } from '@/utils/adminAccess'

type SheetQueries = ReturnType<typeof useSnapshotClassification>

// 스냅샷 시장의 STOCK 데이터와 편집 동작을 공통 화면에 넘긴다.
export default function SnapshotStock({ market }: { market: SnapshotMarket }) {
  const stockSheet = SNAPSHOT_STOCK_SHEETS[market]
  const { routeSegment, badgeLabel } = snapshotMarketInfo(market)
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  // MARKETRY 모드는 운영자가 제시하는 기준이라 모든 항목(종목명 한글·분류)이 수정 불가이고, 관리자는 내 기준 모드에서만 고친다.
  const { taxonomy, selectTaxonomy } = useSnapshotTaxonomy(market)
  const modeLimit = snapshotModeLimit(market)
  const canEdit = session?.authenticated === true && taxonomy === 'MINE'
  const publishedAt = useSnapshotPublishedAt(market, taxonomy)
  const quotesQuery = useMarketQuotes(market)
  const { krwRate, rateNote } = krwRateOf(stockSheet.unit, useExchangeRates().data?.[market])
  const namesQuery = useQuery({ queryKey: [routeSegment, 'names'], queryFn: async () => (await client.get<Record<string, string>>(`/${routeSegment}/stock-names`)).data })
  const data = useSnapshotClassification(market, taxonomy)
  const { categories, classifications } = data
  const stocks = useMarketStocks(market)
  const queries = [stocks, namesQuery, classifications, categories, quotesQuery]
  const isLoading = queries.some(query => query.isLoading)
  const isError = queries.some(query => query.isError)
  useMineSetupGuide({ market, sectors: categories.data, isActive: canEdit && !isLoading && !isError, stockPath: snapshotRoute('/stock', market), mapPath: snapshotRoute('/map', market), assignedSectorIds: data.sectorIdByCode ? Object.values(data.sectorIdByCode) : undefined })
  const mineSectorIdByCode = useMemo(() => (data.sectorIdByCode ? new Map(Object.entries(data.sectorIdByCode)) : undefined), [data.sectorIdByCode])
  useNewStockNotice({ market, sectors: categories.data, sectorIdByCode: mineSectorIdByCode, isActive: canEdit && !isLoading && !isError })
  return (
    <SheetScreen
      page="STOCK"
      label={badgeLabel}
      menu={customMenu('stock', market, true, taxonomy === 'MINE')}
      taxonomy={taxonomy}
      state={isLoading ? { status: 'loading' } : isError ? { status: 'error', retry: () => queries.forEach(query => void query.refetch()) } : { status: 'ready' }}
      canEdit={canEdit}
      editItems={['bulk', 'excel', 'reset']}
      readOnlyNote={null}
      // MARKETRY 업데이트·롤백은 한국과 같은 부품이다. 올리거나 되돌리면 이 시장의 MARKETRY 자료와 설정창 시각을 다시 받는다.
      publishControls={taxonomy === 'MINE' ? <MarketryPublishControls market={market} onChanged={() => Promise.all([queryClient.invalidateQueries({ queryKey: [routeSegment] }), queryClient.invalidateQueries({ queryKey: ['overseas-time', market] })])} /> : null}
      isCaptureReady={!isLoading}
      isMineEmpty={taxonomy === 'MINE' && !isLoading && !isError && (categories.data ?? []).length === 0}
      mineSetupPath={snapshotRoute('/sector', market)}
      panel={{ onlyTaxonomy: modeLimit.only, snapshotTime: publishedAt, alsoTaxonomies: modeLimit.also, withoutMiddle: modeLimit.withoutMiddle, onSelectTaxonomy: next => selectTaxonomy(next === 'NXT' ? 'KRX' : next) }}
    >
      {/* 모드를 바꾸면 선택·검색·필터·변경 내역을 새로 시작한다(모든 시장이 같다). */}
      {slots => <SnapshotStockTable key={taxonomy} market={market} stockCodes={stocks.codes} otcCodes={stocks.otcCodes} industryByCode={stocks.industryByCode} listedNameByCode={stocks.listedNameByCode} categories={categories.data} classifications={classifications.data} sectorIdByCode={data.sectorIdByCode} names={namesQuery.data} quotes={quotesQuery.data?.quotes} quotesTime={quotesQuery.data?.snapshotTime ?? null} krwRate={krwRate} rateNote={rateNote} canEdit={canEdit} slots={slots} />}
    </SheetScreen>
  )
}

function SnapshotStockTable({ market, stockCodes, otcCodes, industryByCode, listedNameByCode, categories, classifications, sectorIdByCode, names, quotes, quotesTime, krwRate, rateNote, canEdit, slots }: {
  market: SnapshotMarket
  stockCodes: readonly string[]
  categories: readonly SnapshotCategory[] | undefined
  classifications: SheetQueries['classifications']['data']
  // 내 기준의 종목별 업종 번호(MARKETRY 모드는 없다).
  sectorIdByCode: Readonly<Record<string, number>> | undefined
  otcCodes: ReadonlySet<string>
  industryByCode: ReadonlyMap<string, string>
  listedNameByCode: ReadonlyMap<string, string>
  names: Record<string, string> | undefined
  quotes: readonly { stockCode: string; totalMarketValue: number }[] | undefined
  // 시세 시각. 한국처럼 시가총액 머리글 툴팁에 보인다.
  quotesTime: string | null
  // 원화 시가총액 칸의 1단위 당 원.
  krwRate: number
  // 원화 칸 머리글에 마우스를 올리면 보이는 환율 안내.
  rateNote: string
  canEdit: boolean
  slots: SheetSlots
}) {
  const { details, unit, sectorColumnLabel } = SNAPSHOT_STOCK_SHEETS[market]
  // 거래소 업종을 쓰는 시장(대만)은 묶음 자료가 없어 서버가 주는 이름과 업종을 쓴다.
  const { routeSegment, modes } = snapshotMarketInfo(market)
  const hasExchangeIndustry = (modes as readonly string[]).includes('KRX')
  const queryClient = useQueryClient()
  const { data: session } = useSession()
  const saveName = useMutation({ mutationFn: async ({ code, name }: { code: string; name: string }) => { await client.put(`/admin/${routeSegment}-stock-names/${code}`, { name }) }, onSuccess: () => queryClient.invalidateQueries({ queryKey: [routeSegment, 'names'] }), meta: { failure: '종목명 (한글)을 저장하지 못했습니다. 다시 시도해 주세요.' } })
  // 종목 배정은 한국과 같은 훅에 시장만 넘긴다.
  const assignStock = useAssignStockSector(market)
  const assignStocks = useBulkAssignStockSector({ market })
  const { sectors, sectorStats } = useSnapshotSectors(categories, stockCodes, classifications, quotes)
  const rows = useMemo(() => {
    const marketValueByCode = new Map((quotes ?? []).map(quote => [quote.stockCode, quote.totalMarketValue]))
    // 분류 이름은 시장 안에서 하나뿐이라 가장 깊은 이름으로 업종을 찾는다.
    const idByName = new Map(sectors.map(sector => [sector.name, sector.id]))
    const detailByCode = new Map(details.map(detail => [detail.code, detail]))
    return stockCodes.map((code): StockRow => {
      const detail = detailByCode.get(code)
      const value = classifications?.[code]
      const path = [value?.sector, value?.industry, value?.subIndustry].filter((name): name is string => Boolean(name))
      return {
        code, name: detail?.englishName || (hasExchangeIndustry ? listedNameByCode.get(code) : null) || '-', alias: names?.[code] ?? detail?.name ?? code, marketValue: marketValueByCode.get(code) ?? 0,
        sectorId: sectorIdByCode ? sectorIdByCode[code] ?? null : idByName.get(path.at(-1) ?? '') ?? null, path: [path[0] ?? '-', path[1] ?? '-', path[2] ?? '-'], accent: otcCodes.has(code),
        cells: { industry: hasExchangeIndustry ? industryByCode.get(code) ?? '' : yahooSectorKo(detail?.sector ?? '') },
      }
    })
  }, [stockCodes, otcCodes, details, quotes, classifications, names, sectors, sectorIdByCode, hasExchangeIndustry, industryByCode, listedNameByCode])
  const columns = useMemo((): StockColumn[] => {
    const amount = (row: StockRow, rate: number) => toJoEokDecimal((row.marketValue ?? 0) / unit.perEok * rate)
    return [
      { key: 'stockCode', header: '종목코드', align: 'center', text: row => row.code, sort: 'text' },
      { key: 'stockName', header: '종목명 (영어)', align: 'left', text: row => row.name, sort: 'text', accent: true },
      { key: 'alias', header: '종목명 (한글)', align: 'left', text: row => row.alias ?? '-', sort: 'text', isNameEdit: true, accent: true },
      { key: 'totalMarketValue', header: `시가총액 (${unit.suffix})`, align: 'right', text: row => `${amount(row, 1)} ${unit.suffix}`, sort: 'marketValue' },
      { key: 'totalMarketValueKrw', header: '시가총액 (₩)', align: 'right', text: row => `${amount(row, krwRate)} 원`, sort: 'marketValue', headerHint: rateNote },
      { key: 'industry', header: sectorColumnLabel, align: 'left', text: row => row.cells.industry || '-', sort: 'text', filter: { key: 'industry' } },
    ]
  }, [unit, krwRate, rateNote, sectorColumnLabel])
  const editor: StockTableEditor | null = canEdit ? {
    sectors,
    sectorStats,
    unassignedId: sectors.find(sector => sector.name === '미분류')?.id ?? null,
    assign: async (code, sectorId) => { await assignStock.mutateAsync({ stockCode: code, sectorId }) },
    assignMany: async (codes, sectorId) => ({ failed: (await assignStocks.mutateAsync({ stockCodes: codes, sectorId })).failedStockCodes }),
    restore: async entries => {
      for (const entry of entries) assignStock.mutate({ stockCode: entry.code, sectorId: entry.sectorId })
      return true
    },
    // 종목명 (한글)은 운영자가 정하는 값이라 관리자만 고친다(서버도 /api/admin 주소로 막는다). 회원은 분류만 고친다.
    // 대만의 한글 이름은 서버의 종목 목록 파일에 있어 화면에서 고치지 않는다.
    nameEdit: isAdminSession(session) && market !== 'TAIWAN' ? {
      label: row => `${row.code} 종목명 (한글)`,
      maxLength: 100,
      submit: (row, name) => {
        if (name === null) { void appAlert('종목명 (한글)을 입력해 주세요.', { title: '종목명 (한글) 저장' }); return }
        const normalize = (text: string) => text.replace(/\s+/g, '').toLowerCase()
        const conflict = rows.find(other => other.code !== row.code && normalize(other.alias ?? '') === normalize(name))
        if (conflict) void appAlert(`다른 종목의 종목명 (한글)과 겹칩니다.\n겹치는 종목: ${conflict.code} ${conflict.alias}`, { title: '종목명 (한글) 저장' })
        else saveName.mutate({ code: row.code, name })
      },
    } : null,
  } : null
  const currentSectorIds = useMemo(() => new Map(stockCodes.map(code => [code, sectorIdByCode?.[code] ?? null])), [stockCodes, sectorIdByCode])
  // 엑셀의 종목 칸 — 종목코드·종목명 (영어)·종목명 (한글)·섹터.
  const exportLine = (row: StockRow): ExportLine => ({
    cells: { 종목코드: row.code, '종목명 (영어)': row.name, '종목명 (한글)': row.alias ?? '', [sectorColumnLabel]: row.cells.industry || '-' },
    align: { 종목코드: 'center' },
    widths: { 종목코드: 12, '종목명 (영어)': 30, '종목명 (한글)': 20, [sectorColumnLabel]: 20 },
  })
  return (
    <StockTable
      rows={rows}
      columns={columns}
      editor={editor}
      slots={slots}
      arrangeWidths={stockColumnWidthsWithoutTiers}
      marketValueTime={quotesTime}
      extras={canEdit ? context => <StockFiles market={market} sectorIdByCode={currentSectorIds} exportLine={exportLine} sectors={sectors} excelContainer={slots.excel} resetContainer={slots.reset} {...context} /> : undefined}
    />
  )
}
