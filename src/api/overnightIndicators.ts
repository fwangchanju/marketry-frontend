import { z } from 'zod'
import client from './client'

const IndicatorSchema = z.object({
  code: z.string(),
  price: z.number(),
  previousClose: z.number().nullable(),
  basePrice: z.number().nullable(),
  endPrice: z.number().nullable(),
  points: z.array(z.object({ time: z.string(), price: z.number() })),
})

// 시각 네 개는 서버가 아직 한 번도 받지 못했을 때만 null이고, 그때는 목록도 비어 있다.
const OvernightIndicatorsSchema = z.object({
  start: z.string().nullable(),
  end: z.string().nullable(),
  regularOpen: z.string().nullable(),
  regularClose: z.string().nullable(),
  indicators: z.array(IndicatorSchema),
})

export const getOvernightIndicators = () =>
  client.get('/overnight-indicators').then(r => OvernightIndicatorsSchema.parse(r.data))
