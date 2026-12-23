import { settingItemName } from './settingsSchema.ts'

// 텔레그램 발송값은 관리 기본값처럼 항목 이름만 쓴다(tierRangeMinValue 등, 2026-12-07). 그 전 저장값은 'heatmap.' 앞머리가 붙어 있어 읽을 때 뗀다.
export function telegramPreferenceItems(preferences: Record<string, unknown>): Record<string, unknown> {
  const items: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(preferences)) {
    const item = key.startsWith('heatmap.') ? key.slice('heatmap.'.length) : key
    if (!Object.hasOwn(items, item) || item === key) items[item] = value
  }
  return items
}

// 텔레그램 판은 한국 MARKETRY 화면이다. 저장 이름(korea.marketry.항목)에서 항목 이름을 뽑아 발송값을 찾는다.
export function resolveTelegramPreference<T>(capture: boolean, values: Record<string, unknown> | undefined, key: string, fallback: T): T {
  if (!capture || !values) return fallback
  const items = telegramPreferenceItems(values)
  const item = key.startsWith('korea.marketry.') ? key.slice('korea.marketry.'.length) : settingItemName(key)
  return Object.hasOwn(items, item) ? items[item] as T : fallback
}
