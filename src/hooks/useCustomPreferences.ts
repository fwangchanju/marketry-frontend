import { useQuery } from '@tanstack/react-query'
import queryClient from '@/api/queryClient'
import { changeCustomPreferences, changeCustomPreferencesOnLeave, getCustomPreferences, type PreferenceChanges } from '@/api/custom'
import { appAlert } from '@/utils/appDialogBus'
import { readBrowserSettings } from '@/utils/browserSettings'
import { migratePreferences, storedSettingKey } from '@/utils/settingsSchema'
import { applyPreferenceEntries, preferenceDifference, toPreferenceChanges, type PreferenceEntries } from '@/utils/preferenceChanges'
import { customPreferenceKeys } from './queryKeys'
import { useIsLoggedIn } from './useSession'
import { STATIC_REFERENCE_CACHE } from './cacheConfig'
import type { CustomPreferences } from '@/types/api'

const SAVE_DEBOUNCE_MS = 500

// 바로 저장하는 값은 500ms 모아서 한 번에 올린다. 바꾼 항목만 보내서 다른 탭·기기에서 바꾼 다른 항목을 덮지 않는다.
let saveTimer: ReturnType<typeof setTimeout> | null = null
const pendingEntries = new Map<string, unknown>()
// 로그아웃·계정 전환 뒤에 이전 계정의 저장이 이어지지 않게 하는 번호.
let saveGeneration = 0
let saveChain: Promise<void> = Promise.resolve()
// 저장이 거듭 실패해도 한 번만 알린다. 다시 성공하면 풀린다.
let failureShown = false

const readCache = () => queryClient.getQueryData<CustomPreferences>(customPreferenceKeys.preferences())
const updateCache = (entries: PreferenceEntries) => {
  const current = readCache()
  if (current) queryClient.setQueryData(customPreferenceKeys.preferences(), applyPreferenceEntries(current, entries))
}

// 두 저장이 겹쳐 순서가 바뀌지 않게 차례로 올린다.
function queueSave(entries: PreferenceEntries): Promise<void> {
  const generation = saveGeneration
  const run = saveChain.then(async () => {
    if (generation !== saveGeneration) return
    await changeCustomPreferences(toPreferenceChanges(entries))
    failureShown = false
  })
  saveChain = run.catch(() => {})
  return run
}

function savePending() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (pendingEntries.size === 0) return
  const entries = [...pendingEntries]
  const generation = saveGeneration
  pendingEntries.clear()
  queueSave(entries).catch(() => {
    if (generation !== saveGeneration) return
    // 다음에 다른 값을 바꿀 때 함께 다시 올린다.
    for (const [key, value] of entries) if (!pendingEntries.has(key)) pendingEntries.set(key, value)
    if (failureShown) return
    failureShown = true
    void appAlert('설정을 저장하지 못했습니다.\n잠시 후 다시 바꿔 주세요.', { title: '저장 실패' })
  })
}

// 바꾸자마자 화면을 닫거나 새로고침해도 저장한다.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    if (pendingEntries.size > 0) changeCustomPreferencesOnLeave(toPreferenceChanges([...pendingEntries]))
    pendingEntries.clear()
  })
}

// 로그아웃 시 이전 계정의 미저장 변경분이 다음 로그인 사용자에게 새어나가지 않도록 대기 중인 저장을
// 취소한다. useSession의 useLogout이 queryClient.clear() 직전에 호출한다.
export function cancelPendingPreferenceSave() {
  saveGeneration += 1
  pendingEntries.clear()
  failureShown = false
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
}

// 바꾸는 즉시 저장하는 값. value가 undefined면 저장값을 지운다(기본값으로 돌아간다).
const setPreference = (key: string, value: unknown) => {
  const stored = storedSettingKey(key)
  updateCache([[stored, value]])
  pendingEntries.set(stored, value)
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(savePending, SAVE_DEBOUNCE_MS)
}

// 저장·되돌리기 버튼용 — 바로 서버에 올리고, 성공했을 때만 화면의 저장값(캐시)을 바꾼다. 실패하면 던져서 호출한 쪽이 알리게 한다.
export async function commitPreferences(entries: PreferenceEntries) {
  const generation = saveGeneration
  const stored = entries.map(([key, value]) => [storedSettingKey(key), value] as [string, unknown])
  // 같은 값의 앞선 저장이 뒤늦게 올라가 방금 저장한 값을 덮지 않게 한다.
  for (const [key] of stored) pendingEntries.delete(key)
  await queueSave(stored)
  if (generation === saveGeneration) updateCache(stored)
}

// 로그인 사용자의 계정 설정(user_preference). 설정창의 값이 모두 여기에 저장된다.
// 초기 로드가 끝나기 전에는(isLoaded=false) 아무것도 저장하지 않는다(usePageSetting이 가른다). 비로그인은 서버에 접근하지 않는다.
export function useCustomPreferences() {
  const isLoggedIn = useIsLoggedIn()
  const query = useQuery({
    queryKey: customPreferenceKeys.preferences(),
    // 저장된 설정의 버전이 낮으면(없으면 포함) 새 모양으로 옮기고 서버에도 한 번 반영한다 — utils/settingsSchema.ts 참고.
    // 로드가 끝나기 전에는 아무것도 저장하지 않으므로(isLoaded) 사용자의 변경 저장과 겹치지 않는다.
    queryFn: async () => {
      const raw = await getCustomPreferences()
      const { preferences, changed } = migratePreferences(raw, readBrowserSettings())
      if (changed) {
        const changes: PreferenceChanges = toPreferenceChanges(preferenceDifference(raw, preferences))
        changeCustomPreferences(changes).catch(() => {})
      }
      return preferences
    },
    enabled: isLoggedIn,
    ...STATIC_REFERENCE_CACHE,
  })

  return { data: query.data, isLoaded: query.isSuccess, isError: query.isError, setPreference, commitPreferences }
}
