import { useCallback, useEffect, type Dispatch, type SetStateAction } from 'react'
import { useUserPreferences } from './useUserPreferences'
import { useIsLoggedIn } from './useSession'
import { useIsNarrowScreen } from './useIsNarrowScreen'
import { isTelegramMapCapture, useTelegramCaptureSetting } from './useTelegramImageSetting'
import { resolveTelegramPreference } from '@/utils/telegramImageSetting'
import { clearDraft, readDraft, registerDraftKey, useDraftVersion, writeDraft } from '@/utils/settingsDraft'
import { useDefaultPreferences } from './useDefaultPreferences'
import { isSameValue } from '@/utils/isSameValue'
import { profileDefaultForSettingKey, readSavedSetting, settingSaveTiming, usesDefaultOnMobile } from '@/utils/settingsSchema'

// 화면 설정(MAP·GRAPH 페이지의 옵션 사이드바 값 등) 하나를 다루는 훅 — useState와 같은 [value, setValue] 시그니처.
//
// 로그인한 사용자의 값은 모두 계정에 저장하고, 저장하는 때는 settingSaveTiming이 정한다(2026-12-11 사용자 결정).
// - 거래소·MARKETRY의 화면 설정과 태그, 제외 그룹: 바꾸는 즉시 저장한다.
// - 내 기준의 화면 설정과 태그: 임시값으로 두었다가 설정창의 저장 버튼을 누르면 저장한다. 되돌리기·새로고침이면 저장값으로 돌아온다.
// 나라 공통 설정은 어느 나라에서 바꿔도 같은 값이다(storedSettingKey). 비로그인은 이 화면의 메모리(settingsDraft.ts)에만 둔다.
// 저장값이 없으면 관리 기본값, 그것도 없으면 initialValue를 쓴다. MOBILE의 MARKETRY는 저장값이 있어도 늘 관리 기본값이다(usesDefaultOnMobile).

export function usePageSetting<T>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const isLoggedIn = useIsLoggedIn()
  const { data: preferences, isLoaded, setPreference } = useUserPreferences()
  const defaults = useDefaultPreferences()
  const capture = useTelegramCaptureSetting()
  const isCapture = isTelegramMapCapture()
  const isDefaultOnly = useIsNarrowScreen() && usesDefaultOnMobile(key)
  useDraftVersion()
  useEffect(() => {
    registerDraftKey(key)
  }, [key])

  const draft = readDraft(key)
  const savesNow = isLoggedIn && settingSaveTiming(key) === 'now'
  const configured = profileDefaultForSettingKey(defaults.data, key, initialValue)
  const saved = isLoggedIn ? readSavedSetting(key, isLoaded ? preferences : undefined) : { found: false, value: undefined }
  const savedValue = saved.found ? (saved.value as T) : configured.value
  // 텔레그램 지도는 소유자 계정의 개인 설정이 아니라 MARKETRY 관리 기본값으로 그린다.
  // 캡처 응답에 아직 없는 항목은 코드 기본값으로 처리해 개인값이 새어 들어오지 않게 한다.
  const captureFallback = configured.value
  const capturePreferences = capture.data?.values?.preferences
  const value = isCapture
    ? resolveTelegramPreference(true, capturePreferences, key, captureFallback)
    : isDefaultOnly ? configured.value
    : !savesNow && draft.found ? (draft.value as T) : savedValue

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    next => {
      const nextValue = typeof next === 'function' ? (next as (prev: T) => T)(value) : next
      if (savesNow) {
        // 계정 설정을 받기 전에는 쓰지 않는다(저장값을 모르는 채로 덮지 않게).
        if (!isLoaded) return
        // 기본값과 같으면 저장을 지워 두어, 나중에 관리자 기본값이 바뀌면 그대로 따라가게 한다.
        // 관리자 기본값을 아직 못 받았으면 같은지 알 수 없어 그대로 저장한다.
        setPreference(key, defaults.isSuccess && isSameValue(nextValue, configured.value) ? undefined : nextValue)
        clearDraft(key)
        return
      }
      const currentDraft = readDraft(key)
      // 포인터 드래그는 시작할 때의 setter를 계속 쓴다. 시작값으로 돌아오면 그
      // setter의 value와 같더라도, 이미 만든 draft는 버려야 화면도 원래 값으로
      // 돌아간다. 아직 draft가 없는 제자리 클릭만 무시한다.
      if (isSameValue(nextValue, savedValue)) {
        if (currentDraft.found) clearDraft(key)
        return
      }
      if (currentDraft.found && Object.is(currentDraft.value, nextValue)) return
      writeDraft(key, nextValue, defaults.isSuccess && isSameValue(nextValue, configured.value))
    },
    [value, key, savedValue, savesNow, isLoaded, setPreference, configured.value, defaults.isSuccess],
  )

  return [value, setValue]
}
