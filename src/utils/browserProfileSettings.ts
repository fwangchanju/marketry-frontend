// 화면 설정을 이 브라우저에 저장하는 도우미. 거래소·MARKETRY는 바꾸는 즉시(2026-11-16), 내 기준은 저장 버튼을 누르면(2026-12-11) 쓴다.
// 어느 값을 어디에 두는지는 settingsSchema.ts의 settingPlace가 정한다. 저장소를 인자로 받아 테스트할 수 있게 둔다.
import { legacySettingKey, settingPlace, storedSettingKey } from './settingsSchema.ts'

const PREFIX = 'settings.browser.v1.'

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

// 저장된 값을 읽는다. 없거나 읽기가 막히면 found=false다.
export function readBrowserSetting(key: string, storage: StorageLike | null = defaultStorage()): { found: boolean; value: unknown } {
  if (!storage) return { found: false, value: undefined }
  try {
    const raw = storage.getItem(PREFIX + key)
    if (raw === null) return { found: false, value: undefined }
    return { found: true, value: JSON.parse(raw) }
  } catch {
    return { found: false, value: undefined }
  }
}

// 저장이 막혀도 화면 동작은 계속되게 예외를 던지지 않고 성공했는지만 알린다.
export function writeBrowserSetting(key: string, value: unknown, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false
  try {
    storage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

const DEPTH_METRICS: readonly unknown[] = ['weightedAvgChangeRate', 'simpleAvgChangeRate', 'upDownCount', 'marketValue']

// 로그인한 사용자가 저장해 둔 값. account는 계정 설정(아직 못 받았으면 undefined)이다.
// 옛 자리(내 기준은 계정, 거래소·MARKETRY는 나라별 브라우저 값)의 값은 지우지 않고, 새 자리가 비어 있을 때 읽는다.
export function readSavedSetting(key: string, account: Readonly<Record<string, unknown>> | undefined, storage: StorageLike | null = defaultStorage()): { found: boolean; value: unknown } {
  const fromAccount = (name: string) => (account !== undefined && Object.hasOwn(account, name) ? { found: true, value: account[name] } : { found: false, value: undefined })
  const place = settingPlace(key)
  if (place === null) return fromAccount(key)
  if (place === 'account') {
    const saved = fromAccount(key)
    return saved.found || account === undefined ? saved : readBrowserSetting(key, storage)
  }
  const stored = storedSettingKey(key)
  const legacy = legacySettingKey(key)
  const names = [...new Set(legacy === null ? [stored] : [stored, legacy])]
  const readers = place === 'browser' ? names.map(name => () => readBrowserSetting(name, storage))
    : [() => readBrowserSetting(stored, storage), ...names.map(name => () => fromAccount(name))]
  for (const read of readers) {
    const saved = read()
    // 한국의 옛 업종 지표 값(배열·null 등)은 다른 나라 화면이 모르는 모양이라 쓰지 않는다.
    if (saved.found && stored.endsWith('.activeDepthMetric') && !key.startsWith('korea.') && !DEPTH_METRICS.includes(saved.value)) continue
    if (saved.found) return saved
  }
  return { found: false, value: undefined }
}

// 저장 버튼으로 올리는 값들을 각자 자리에 쓴다. 브라우저에 쓰지 못하면 던져서 호출한 쪽이 알리게 한다.
export async function saveSettingEntries(entries: Array<[string, unknown]>, saveToAccount: (entries: Array<[string, unknown]>) => Promise<void>, storage: StorageLike | null = defaultStorage()): Promise<void> {
  const toAccount = entries.filter(([key]) => settingPlace(key) === null || settingPlace(key) === 'account')
  if (toAccount.length > 0) await saveToAccount(toAccount)
  for (const [key, value] of entries) {
    if (toAccount.some(([name]) => name === key)) continue
    if (!writeBrowserSetting(storedSettingKey(key), value, storage)) throw new Error('브라우저에 설정을 저장하지 못했습니다')
  }
}

export function clearBrowserSetting(key: string, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(PREFIX + key)
  } catch {
    // 조용히 무시
  }
}
