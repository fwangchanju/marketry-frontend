import { z } from 'zod'
import client from './client'

const HomeStockSchema = z.object({ code: z.string(), name: z.string(), changeRate: z.number() })

const HomeMarketSchema = z.object({
  market: z.enum(['KOREA', 'JAPAN', 'TAIWAN', 'USA']),
  // 그 국가의 현지 시각. 시세가 없으면 null이다.
  snapshotTime: z.string().nullable(),
  // changeRate가 null이면 지수가 움직이지 않는 프리마켓이거나 값이 없는 것이다.
  indexes: z.array(z.object({ name: z.string(), changeRate: z.number().nullable() })),
  // 대분류. marketValue는 MAP의 박스 크기와 같은 전일 종가 기준 시가총액이다.
  groups: z.array(z.object({ name: z.string(), changeRate: z.number(), marketValue: z.number() })),
  risers: z.array(HomeStockSchema),
  fallers: z.array(HomeStockSchema),
  // CALENDAR 월간 랭킹의 상승 1위. month는 yyyy-MM이다.
  monthLeader: z.object({ month: z.string(), name: z.string(), changeRate: z.number() }).nullable(),
})

const HomeSummarySchema = z.object({ markets: z.array(HomeMarketSchema) })

export type HomeMarket = z.infer<typeof HomeMarketSchema>
export type HomeGroup = HomeMarket['groups'][number]

export const getHomeSummary = () =>
  client.get('/home-summary').then(r => HomeSummarySchema.parse(r.data).markets)
