import type { ClassificationMarket } from '@/utils/markets'
import client from './client'
import {
  GroupItemSchema,
  GroupDeletePreviewSchema,
  StockGroupListItemSchema,
  BulkAssignResponseSchema,
  snapshotResponseSchema,
} from '@/types/api'
import { z } from 'zod'

const groupListResponseSchema = z.array(GroupItemSchema)
const stockGroupListResponseSchema = snapshotResponseSchema(StockGroupListItemSchema)
const classificationUploadResponseSchema = z.object({
  createdSectorCount: z.number(),
  appliedAssignments: z.array(z.object({ path: z.array(z.string()), sectorId: z.number(), stockCodes: z.array(z.string()) })),
  failedStockCodes: z.array(z.string()),
})

// 로그인 사용자 전용(/api/mine/**).
// market을 주지 않으면 한국이다. 한국 요청에는 시장을 붙이지 않아 지금 요청과 똑같다.
export const marketParams = (market: ClassificationMarket) => (market === 'KOREA' ? {} : { market })

export const getGroups = (market: ClassificationMarket) => client.get('/mine/sectors', { params: marketParams(market) }).then(r => groupListResponseSchema.parse(r.data))

export const resetMineClassification = (market: ClassificationMarket) => client.delete('/mine/sectors', { params: marketParams(market) })

export const createGroup = (name: string, parentId: number | null, market: ClassificationMarket) =>
  client.post('/mine/sectors', { name, parentId }, { params: marketParams(market) }).then(r => GroupItemSchema.parse(r.data))

export const renameGroup = (id: number, name: string, market: ClassificationMarket) =>
  client.patch(`/mine/sectors/${id}/name`, { name }, { params: marketParams(market) })

// parentId가 null이면 최상위(루트)로 이동.
export const reparentGroup = (id: number, parentId: number | null, market: ClassificationMarket) =>
  client.patch(`/mine/sectors/${id}/parent`, { parentId }, { params: marketParams(market) })

export const getGroupDeletePreview = (id: number, market: ClassificationMarket) =>
  client.get(`/mine/sectors/${id}/delete-preview`, { params: marketParams(market) }).then(r => GroupDeletePreviewSchema.parse(r.data))

// expectedMoveCount는 미리보기에서 확인한 이동 종목 수다 — 지금 수와 다르면 서버가 삭제하지 않고 409로 다시 확인하게 한다.
export const deleteGroup = (id: number, expectedMoveCount: number, market: ClassificationMarket) =>
  client.delete(`/mine/sectors/${id}`, { params: { expectedMoveCount, ...marketParams(market) } })

// sectorId가 null이면 종목을 내 기준 분류에서 뺀다(대분류 "(없음)" — 표에는 "-", 지도에는 안 나온다).
export const assignStockGroup = (stockCode: string, sectorId: number | null, market: ClassificationMarket) =>
  sectorId === null
    ? client.delete(`/mine/stock-sectors/${stockCode}`, { params: marketParams(market) })
    : client.put(`/mine/stock-sectors/${stockCode}`, { sectorId }, { params: marketParams(market) })

export const updateStockAlias = (stockCode: string, alias: string | null) =>
  client.patch(`/mine/stock-sectors/${stockCode}/alias`, { alias })

export const bulkAssignStockGroup = (stockCodes: string[], sectorId: number | null, market: ClassificationMarket) =>
  (sectorId === null
    ? client.post('/mine/stock-sectors/bulk-unassign', { stockCodes }, { params: marketParams(market) })
    : client.patch('/mine/stock-sectors/bulk', { stockCodes, sectorId }, { params: marketParams(market) }))
    .then(r => BulkAssignResponseSchema.parse(r.data))

export const uploadClassification = (assignments: { path: string[]; stockCodes: string[] }[], market: ClassificationMarket) =>
  client.post('/mine/stock-sectors/upload', { assignments }, { params: marketParams(market) }).then(r => classificationUploadResponseSchema.parse(r.data))

// 종목마다 배정된 업종 번호(일본·미국 내 기준 표가 쓴다). 종목 이름·시세는 시장별로 따로 받는다.
export const getStockAssignments = (market: ClassificationMarket) =>
  client.get('/mine/stock-sectors/assignments', { params: marketParams(market) }).then(r => z.record(z.string(), z.number()).parse(r.data))

export const getStockGroups = () =>
  client.get('/mine/stock-sectors').then(r => stockGroupListResponseSchema.parse(r.data))
