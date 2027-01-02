import { z } from 'zod'
import client from './client'

const HomeStockSchema = z.object({ code: z.string(), name: z.string(), changeRate: z.number() })

const HomeMarketSchema = z.object({
  market: z.enum(['KOREA', 'JAPAN', 'TAIWAN', 'USA']),
  // 그 국가의 현지 시각. 시세가 없으면 null이다.
  snapshotTime: z.string().nullable(),
  // changeRate가 null이면 지수가 움직이지 않는 프리마켓이거나 값이 없는 것이다.
  indexes: z.array(z.object({ name: z.string(), changeRate: z.number().nullable() })),
  // 대분류. boxSize는 MAP의 박스 크기 설정을 반영한 면적 비율이고, leadingStock은 GRAPH처럼 오른 그룹의 상승 1위·내린 그룹의 하락 1위다.
  // link는 DEFAULT에 저장한 MAP 링크의 번호다. 없으면 null이다.
  groups: z.array(z.object({ name: z.string(), changeRate: z.number(), boxSize: z.number(), leadingStock: HomeStockSchema, link: z.number().nullish() })),
  // CALENDAR 월간 랭킹의 상승 1위. month는 yyyy-MM이다.
  monthLeader: z.object({ month: z.string(), name: z.string(), changeRate: z.number() }).nullable(),
})

const HomeSummarySchema = z.object({
  markets: z.array(HomeMarketSchema),
  // 간밤 해외 지표의 전일 대비 등락률.
  overnightIndicators: z.array(z.object({ code: z.string(), changeRate: z.number() })),
})

export type HomeSummary = z.infer<typeof HomeSummarySchema>
export type HomeIndicator = HomeSummary['overnightIndicators'][number]
export type HomeMarket = z.infer<typeof HomeMarketSchema>
export type HomeGroup = HomeMarket['groups'][number]

export const getHomeSummary = () =>
  client.get('/home-summary').then(r => HomeSummarySchema.parse(r.data))
