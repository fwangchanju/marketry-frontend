import { getSectors, marketParams } from './mine'
import { CLASSIFICATION_MARKETS, type ClassificationMarket } from '@/utils/markets'
import client from './client'
import { withStableSectorIds } from '@/utils/stableSectorIds'
import {
  HeatmapResponseSchema,
  HeatmapScaleResponseSchema,
  MarketTradingScheduleSchema,
  MonthClosesSchema,
  MarketValueTierListResponseSchema,
  StockCatalogItemSchema,
  NxtBlockedStockSchema,
  type MarketQuery,
} from '@/types/api'
import { z } from 'zod'
import type { TaxonomySource } from '@/utils/taxonomyNames'


export const getMarketTradingSchedule = (date: string) =>
  client.get('/map/trading-schedule', { params: { date } })
    .then(r => MarketTradingScheduleSchema.parse(r.data))

// 한국 증시 휴장일(주말 포함) — month는 'yyyy-MM'.
export const getKoreanHolidays = (month: string) =>
  client.get('/map/holidays', { params: { month } })
    .then(r => z.array(z.string()).parse(r.data))

// 등락률 기준 — daily는 전일 종가 대비 누적(기본), afterHours는 그날 정규장 종가 대비(15:40 이후 오늘 스냅샷에서만 적용된다).
export type ChangeRateMode = 'daily' | 'afterHours'

// 화면 토글의 선택 — 종가는 서버 기준이 아니라 그날 정규장 종가 스냅샷을 골라 보는 것이라 요청에는 daily로 나간다.
export type ChangeRateChoice = ChangeRateMode | 'close'

// source는 어떤 분류로 그릴지다 — krx(거래소), marketry(올린 분류, 로그인 없이 읽는다), mine(내 기준, 로그인 필요).
// nxtOnly는 NXT 거래 종목만 받는다. false일 때는 요청에 싣지 않는다. basis도 afterHours일 때만 요청에 싣는다.
// includeSuspended는 연속 5거래일 정지로 지도·평균에서 빠지는 종목도 받는다 — 업종 표가 전체 종목 수와 맞도록 업종 표만 켠다.
export const getHeatmap = (
  market: MarketQuery,
  source: TaxonomySource,
  snapshotTime?: string,
  nxtOnly = false,
  basis: ChangeRateMode = 'daily',
  includeSuspended = false,
) =>
  client
    .get('/map', {
      params: {
        market,
        source,
        ...(snapshotTime ? { snapshotTime } : {}),
        ...(nxtOnly ? { nxtOnly } : {}),
        ...(basis === 'afterHours' ? { basis } : {}),
        ...(includeSuspended ? { includeSuspended } : {}),
      },
    })
    .then(r => {
      const response = HeatmapResponseSchema.parse(r.data)
      return source === 'KRX' ? { ...response, items: withStableSectorIds(response.items) } : response
    })

// 기간 등락률의 기준가를 맞출 비율 — from 다음 날부터 to까지 분할·병합·감자가 있었던 종목만 온다.
export const getPriceAdjustments = (from: string, to: string) =>
  client
    .get('/map/price-adjustments', { params: { from, to } })
    .then(r => z.record(z.string(), z.number()).parse(r.data))

// 달력에서 고를 수 있는 날짜 — month는 'yyyy-MM'. 날짜마다 그날 종가 스냅샷 시각이 같이 온다(getHeatmap의 snapshotTime에 그대로 쓴다).
const SnapshotDaySchema = z.object({ date: z.string(), snapshotTime: z.string() })
export type SnapshotDay = z.infer<typeof SnapshotDaySchema>

export const getSnapshotDays = (market: MarketQuery, month: string) =>
  client
    .get('/map/snapshot-days', { params: { market, month } })
    .then(r => z.array(SnapshotDaySchema).parse(r.data))

// 한국 CALENDAR·TREND의 한 달 종가. 오늘은 담겨 있지 않다. 종목 값의 순서는 days와 같고, 그날 지도에 없는 종목은 null이다.
export const getMonthCloses = (month: string) =>
  client.get('/map/month-closes', { params: { month } }).then(r => MonthClosesSchema.parse(r.data))

// from(포함하지 않음)부터 to(포함)까지의 거래일 수 — 주말·휴장일은 세지 않는다. 날짜는 'yyyy-MM-dd'.
export const getTradingDayGap = (from: string, to: string) =>
  client
    .get('/map/trading-day-gap', { params: { from, to } })
    .then(r => z.object({ tradingDays: z.number() }).parse(r.data).tradingDays)

// 로그인 없이 읽는 종목 공통 정보(시장·NXT 거래 가능 여부·거래소 분류명) — 읽기 전용 시트가 쓴다.
export const getStockCatalog = () =>
  client.get('/map/stock-catalog').then(r => z.array(StockCatalogItemSchema).parse(r.data))

export const getNxtBlockedStocks = () =>
  client.get('/map/nxt-blocked-stocks').then(r => z.array(NxtBlockedStockSchema).parse(r.data))

export const getMarketValueTiers = () =>
  client.get('/map/value-tiers').then(r => MarketValueTierListResponseSchema.parse(r.data))

export const getHeatmapScale = () =>
  client.get('/map/scale').then(r => HeatmapScaleResponseSchema.parse(r.data))

// 종목 단위 대신 섹터 단위로 제외한다 — 상태(is_excluded)는 mine_sector에 저장되고,
// 히트맵 응답의 각 섹터 노드에 isExcluded로 같이 내려온다.
export const registerExcludedSector = (sectorId: number, market: ClassificationMarket) =>
  client.post(`/map/excluded-sectors/${sectorId}`, undefined, { params: marketParams(market) })

export const unregisterExcludedSector = (sectorId: number, market: ClassificationMarket) =>
  client.delete(`/map/excluded-sectors/${sectorId}`, { params: marketParams(market) })

// 내 기준의 제외 그룹을 네 국가 모두 푼다(설정 초기화). 내 기준 제외는 계정 설정이 아니라 서버의 그룹에 저장돼 따로 지워야 한다.
export const clearMineExcludedSectors = () =>
  Promise.all(CLASSIFICATION_MARKETS.map(async market => {
    const excluded = (await getSectors(market)).filter(sector => sector.excluded)
    await Promise.all(excluded.map(sector => unregisterExcludedSector(sector.id, market)))
  }))
