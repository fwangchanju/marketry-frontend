import { useQuery } from '@tanstack/react-query'
import queryClient from '@/api/queryClient'
import { getCustomPreferences, replaceCustomPreferences } from '@/api/custom'
import { migratePreferences } from '@/utils/settingsSchema'
import { customPreferenceKeys } from './queryKeys'
import { useIsLoggedIn } from './useSession'
import { STATIC_REFERENCE_CACHE } from './cacheConfig'
import type { CustomPreferences } from '@/types/api'

const SAVE_DEBOUNCE_MS = 500

// 바로 저장하는 값(태그·제외 그룹)은 500ms 모아서 한 번에 올린다. 서버는 전체 교체 방식이라, 올리기 직전에 최신 값을 받아
// 이 화면에서 바꾼 항목만 얹는다 — 오래 켜 둔 다른 탭·기기의 옛 값이 새 값을 덮어쓰지 않게 한다.
let saveTimer: ReturnType<typeof setTimeout> | null = null
const pendingEntries = new Map<string, unknown>()
// 로그아웃·계정 전환 뒤에 이전 계정의 저장이 이어지지 않게 하는 번호.
let saveGeneration = 0
let saveChain: Promise<void> = Promise.resolve()

async function saveEntries(entries: Array<[string, unknown]>): Promise<void> {
  const generation = saveGeneration
  const { preferences } = migratePreferences(await getCustomPreferences())
  if (generation !== saveGeneration) return
  const next = { ...preferences, ...Object.fromEntries(entries) }
  await replaceCustomPreferences(next)
  if (generation !== saveGeneration) return
  // 올리는 동안 화면에서 다시 바꾼 값은 남긴다.
  queryClient.setQueryData(customPreferenceKeys.preferences(), { ...next, ...Object.fromEntries(pendingEntries) })
}

// 두 저장이 겹치면 나중 것이 먼저 받은 옛 값을 올릴 수 있어 차례로 한다.
function queueSave(entries: Array<[string, unknown]>): Promise<void> {
  const run = saveChain.then(() => saveEntries(entries))
  saveChain = run.catch(() => {})
  return run
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    const entries = [...pendingEntries]
    const generation = saveGeneration
    pendingEntries.clear()
    queueSave(entries).catch(() => {
      // 실패하면 다음 변경 때 함께 다시 올린다. 매번 알림을 띄우면 설정 조작을 방해해서 알리지 않는다.
      if (generation !== saveGeneration) return
      for (const [key, value] of entries) if (!pendingEntries.has(key)) pendingEntries.set(key, value)
    })
  }, SAVE_DEBOUNCE_MS)
}

// 로그아웃 시 이전 계정의 미저장 변경분이 다음 로그인 사용자에게 새어나가지 않도록 대기 중인 저장을
// 취소한다. useSession의 useLogout이 queryClient.clear() 직전에 호출한다.
export function cancelPendingPreferenceSave() {
  saveGeneration += 1
  pendingEntries.clear()
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
}

const setPreference = (key: string, value: unknown) => {
  const current = queryClient.getQueryData<CustomPreferences>(customPreferenceKeys.preferences()) ?? {}
  queryClient.setQueryData(customPreferenceKeys.preferences(), { ...current, [key]: value })
  pendingEntries.set(key, value)
  scheduleSave()
}

// 저장 버튼용 — 바로 서버에 올리고, 성공했을 때만 화면의 저장값(캐시)을 바꾼다. 실패하면 던져서 호출한 쪽이 알리게 한다.
const commitPreferences = (entries: Array<[string, unknown]>) => queueSave(entries)

// 로그인 사용자의 계정 설정(user_preference) — 태그·제외 그룹과, 예전에 계정에 저장한 화면 설정이 들어 있다.
// 초기 로드가 끝나기 전에는(isLoaded=false) 아무것도 저장하지 않는다(usePageSetting이 가른다). 비로그인은 서버에 접근하지 않는다.
export function useCustomPreferences() {
  const isLoggedIn = useIsLoggedIn()
  const query = useQuery({
    queryKey: customPreferenceKeys.preferences(),
    // 저장된 설정의 버전이 낮으면(없으면 포함) 새 모양으로 옮기고 서버에도 한 번 반영한다 — utils/settingsSchema.ts 참고.
    // 로드가 끝나기 전에는 아무것도 저장하지 않으므로(isLoaded) 사용자의 변경 저장과 겹치지 않는다.
    queryFn: async () => {
      const { preferences, changed } = migratePreferences(await getCustomPreferences())
      if (changed) replaceCustomPreferences(preferences).catch(() => {})
      return preferences
    },
    enabled: isLoggedIn,
    ...STATIC_REFERENCE_CACHE,
  })

  return { data: query.data, isLoaded: query.isSuccess, isError: query.isError, setPreference, commitPreferences }
}
