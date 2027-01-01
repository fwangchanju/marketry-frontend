import { readSettingStorage, writeSettingStorage } from '@/utils/settingsStorageGate'

// 마지막에 보던 시장의 주소 조각(korea/kospi·japan 등). 국가가 없는 HOME·TEST에서 MAP 등을 누르면 그 시장으로 간다.
// 비로그인은 저장하지 않고 새로고침 전까지만 기억한다.
const KEY = 'nav.lastMarket'
let current: string | null = null

export function rememberMarketPath(segment: string): void {
  if (current === segment) return
  current = segment
  writeSettingStorage(KEY, segment)
}

export const lastMarketPath = (): string => current ?? readSettingStorage(KEY) ?? 'korea'
