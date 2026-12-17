import client from './client'
import { z } from 'zod'
import { MarketSummaryResponseSchema, MarketOverviewItemSchema } from '@/types/api'

export const getMarketSummary = () =>
  client.get('/summary').then(r => MarketSummaryResponseSchema.parse(r.data))

// 그날 5분마다 저장한 코스피·코스닥 지수(시각 순서). GRAPH 하루 재생의 지수 막대에 쓴다.
export const getMarketIndexIntraday = (date: string) =>
  client.get('/market-index-history/intraday', { params: { date } }).then(r => z.array(MarketOverviewItemSchema).parse(r.data))

export const getMarketIndexHistory = (month: string) =>
  client.get('/market-index-history', { params: { month } }).then(r => z.array(MarketOverviewItemSchema).parse(r.data))
