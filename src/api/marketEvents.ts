import { z } from 'zod'
import client from './client'

const MarketEventSchema = z.object({
  id: z.string(),
  // 휴장·조기 폐장·지연 개장만 구분해 쓴다. 나머지는 title 그대로 적는다.
  kind: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
  country: z.enum(['한국', '일본', '대만', '미국', '중국', '유럽']),
  // 그 국가의 날짜.
  date: z.string(),
  // 한국 시각(+09:00). 하루 내내인 일정은 null이다.
  koreaTime: z.string().nullable(),
  cancelled: z.boolean(),
})

export type MarketEvent = z.infer<typeof MarketEventSchema>

// 서버가 모아 둔 일정표. from·to는 한국 날짜(yyyy-MM-dd)이고 둘 다 포함한다.
export const getMarketEvents = (from: string, to: string) =>
  client.get('/market-events', { params: { from, to } }).then(r => z.object({ events: z.array(MarketEventSchema) }).parse(r.data).events)
