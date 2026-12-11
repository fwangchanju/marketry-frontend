import { STOCK_CHART_TRIGGER_KEY, STOCK_POPUP_ON_HOVER_KEY } from './settingsSchema.ts'

// 2026-12-11까지 이 브라우저에 저장하던 설정. 지금은 계정에 저장하고, 처음 로그인한 브라우저의 값을 한 번 계정으로 옮길 때만 읽는다(settingsSchema.ts의 MIGRATIONS[7]).
const PREFIX = 'settings.browser.v1.'
const RENAMED: Readonly<Record<string, string>> = { 'chart.trigger': STOCK_CHART_TRIGGER_KEY, 'chart.popupOnHover': STOCK_POPUP_ON_HOVER_KEY }

type StorageLike = Pick<Storage, 'getItem' | 'key' | 'length'>

// 저장 이름 → 값. 저장소가 막혀 있거나 값이 깨져 있으면 그 값은 없는 것으로 본다.
export function readBrowserSettings(storage: StorageLike | null = defaultStorage()): Record<string, unknown> {
  const settings: Record<string, unknown> = {}
  if (!storage) return settings
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key === null) continue
      const name = key.startsWith(PREFIX) ? key.slice(PREFIX.length) : RENAMED[key]
      if (name === undefined) continue
      try {
        settings[name] = JSON.parse(storage.getItem(key) ?? '')
      } catch {
        // 깨진 값은 옮기지 않는다.
      }
    }
  } catch {
    return {}
  }
  return settings
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}
