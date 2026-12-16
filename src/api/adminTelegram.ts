import { z } from 'zod'
import client from './client'
import type { MarketValueTierItem } from '@/types/api'

// 정기 발송을 나라별로 켜고 끄는 나라. 서버의 나라 코드와 같다.
const SEND_COUNTRIES = ['KR', 'JP', 'TW', 'US'] as const
export type SendCountry = (typeof SEND_COUNTRIES)[number]

const TelegramSendSettingSchema = z.object({
  // 전체 스위치. 꺼져 있으면 countries와 상관없이 보내지 않는다.
  enabled: z.boolean(),
  // 켜 둔 나라. 순서는 화면 비교가 흔들리지 않게 늘 같게 맞춘다.
  countries: z.array(z.enum(SEND_COUNTRIES)).transform(sortCountries),
  sectorSendMinute: z.number(),
  sectorSendIntervalMinutes: z.number(),
  // 저장된 값이 없으면 꺼짐이고 시각은 서버 기본값이다.
  saved: z.boolean(),
  updatedAt: z.string().nullable(),
  collectIntervalMinutes: z.number(),
  startHour: z.number(),
  endHour: z.number(),
  defaultSectorSendMinute: z.number(),
  defaultSectorSendIntervalMinutes: z.number(),
})

export function sortCountries(countries: SendCountry[]) {
  return SEND_COUNTRIES.filter(country => countries.includes(country))
}

export type TelegramSendSetting = z.infer<typeof TelegramSendSettingSchema>

export type TelegramSendSettingInput = Pick<
  TelegramSendSetting,
  'enabled' | 'countries' | 'sectorSendMinute' | 'sectorSendIntervalMinutes'
>

export function getTelegramSendSetting(signal?: AbortSignal) {
  return client.get('/admin/telegram-settings', { signal }).then(response => TelegramSendSettingSchema.parse(response.data))
}

export function saveTelegramSendSetting(input: TelegramSendSettingInput) {
  return client.put('/admin/telegram-settings', input).then(response => TelegramSendSettingSchema.parse(response.data))
}

export function sendTelegramReportOnce() {
  return client.post('/admin/telegram-settings/send-once').then(() => undefined)
}

export function sendJapanTelegramReportOnce() {
  return client.post('/admin/telegram-settings/send-japan-once').then(() => undefined)
}

export function sendTaiwanTelegramReportOnce() {
  return client.post('/admin/telegram-settings/send-taiwan-once').then(() => undefined)
}

export function sendUsaTelegramReportOnce() {
  return client.post('/admin/telegram-settings/send-usa-once').then(() => undefined)
}

export type TelegramImageLegacySetting = { preferences: Record<string, unknown>; excludedSectors: Array<[string, string]>; tiers: MarketValueTierItem[] }
