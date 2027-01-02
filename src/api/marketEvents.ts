import { z } from 'zod'
import client from './client'

const MarketEventSchema = z.object({
  id: z.string(),
  // 휴장만 구분해 쓴다. 나머지는 title 그대로 적는다.
  kind: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
  country: z.enum(['한국', '일본', '대만', '미국', '중국', '유럽']),
  // 그 국가의 날짜.
  date: z.string(),
  // 한국 시각(+09:00). 휴장과 만기는 그 시장의 개장 시각이고, 정해진 시각이 없는 일정(수출입·실적 마감)은 null이다.
  koreaTime: z.string().nullable(),
  cancelled: z.boolean(),
  // 이번에 발표된 숫자와 전월 숫자. CPI·PPI는 전년 대비 %, 고용보고서는 늘어난 일자리(천 명), 금리 결정은 금리 %와 그 전 금리. 모르거나 받지 않는 종류면 null이다.
  value: z.number().nullable(),
  previousValue: z.number().nullable(),
  // 발표를 남겨 두는 마지막 한국 날짜. 그날만 보이는 일정이면 null이다.
  shownUntil: z.string().nullable(),
})

export type MarketEvent = z.infer<typeof MarketEventSchema>

// 서버가 모아 둔 일정표. from·to는 한국 날짜(yyyy-MM-dd)이고 둘 다 포함한다.
export const getMarketEvents = (from: string, to: string) =>
  client.get('/market-events', { params: { from, to } }).then(r => z.object({ events: z.array(MarketEventSchema) }).parse(r.data).events)
