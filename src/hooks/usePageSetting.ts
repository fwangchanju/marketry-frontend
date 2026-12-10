import { useCallback, useEffect, type Dispatch, type SetStateAction } from 'react'
import { useCustomPreferences } from './useCustomPreferences'
import { useIsLoggedIn } from './useSession'
import { isTelegramMapCapture, useTelegramCaptureSetting } from './useTelegramImageSetting'
import { resolveTelegramPreference } from '@/utils/telegramImageSetting'
import { clearDraft, notifySettingsChanged, readDraft, registerDraftKey, useDraftVersion, writeDraft } from '@/utils/settingsDraft'
import { clearBrowserSetting, readSavedSetting, writeBrowserSetting } from '@/utils/browserProfileSettings'
import { useDefaultPreferences } from './useDefaultPreferences'
import { profileDefaultForSettingKey, settingPlace, storedSettingKey } from '@/utils/settingsSchema'

// 화면 설정(마켓맵/섹터 페이지의 옵션 사이드바 값 등) 하나를 다루는 훅 — useState와 같은 [value, setValue] 시그니처.
//
// 로그인한 사용자의 값을 두는 곳은 settingPlace가 정한다(2026-12-11 사용자 결정).
// - 태그·제외 그룹: 바꾸는 즉시 계정에 저장한다.
// - 거래소·MARKETRY의 화면 설정: 바꾸는 즉시 이 브라우저에 저장한다.
// - 내 기준의 화면 설정: 임시값으로 두었다가 설정창의 저장 버튼을 누르면 이 브라우저에 저장한다. 되돌리기·새로고침이면 저장값으로 돌아온다.
// 나라 공통 설정은 어느 나라에서 바꿔도 같은 값이다(storedSettingKey). 비로그인은 이 화면의 메모리(settingsDraft.ts)에만 둔다.
// 저장값이 없으면 관리 기본값, 그것도 없으면 initialValue를 쓴다.

export function usePageSetting<T>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const isLoggedIn = useIsLoggedIn()
  const { data: preferences, isLoaded, setPreference } = useCustomPreferences()
  const defaults = useDefaultPreferences()
  const capture = useTelegramCaptureSetting()
  const isCapture = isTelegramMapCapture()
  useDraftVersion()
  useEffect(() => {
    registerDraftKey(key)
  }, [key])

  const draft = readDraft(key)
  const place = settingPlace(key)
  const browserSaved = isLoggedIn && place === 'browser'
  const accountSaved = isLoggedIn && place === 'account'
  const configured = profileDefaultForSettingKey(defaults.data, key, initialValue)
  const saved = isLoggedIn ? readSavedSetting(key, isLoaded ? preferences : undefined) : { found: false, value: undefined }
  const savedValue = saved.found ? (saved.value as T) : configured.value
  // 텔레그램 지도는 소유자 계정의 개인 설정이 아니라 MARKETRY 관리 기본값으로 그린다.
  // 캡처 응답에 아직 없는 항목은 코드 기본값으로 처리해 개인값이 새어 들어오지 않게 한다.
  const captureFallback = configured.value
  const capturePreferences = capture.data?.values?.preferences
  const value = isCapture
    ? resolveTelegramPreference(true, capturePreferences, key, captureFallback)
    : !browserSaved && !accountSaved && draft.found ? (draft.value as T) : savedValue

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    next => {
      const nextValue = typeof next === 'function' ? (next as (prev: T) => T)(value) : next
      if (accountSaved) {
        // 계정 설정을 받기 전에는 쓰지 않는다(빈 값이 저장값을 덮지 않게).
        if (!isLoaded) return
        setPreference(key, nextValue)
        return
      }
      if (browserSaved) {
        const stored = storedSettingKey(key)
        // 기본값과 같으면 저장을 지워 두어, 나중에 관리자 기본값이 바뀌면 그대로 따라가게 한다.
        // 나라 공통 값은 나라마다 기본값이 다를 수 있어 지우지 않고 그대로 쓴다.
        if (stored === key && JSON.stringify(nextValue) === JSON.stringify(configured.value)) clearBrowserSetting(key)
        else writeBrowserSetting(stored, nextValue)
        clearDraft(key, false)
        notifySettingsChanged()
        return
      }
      const currentDraft = readDraft(key)
      // 포인터 드래그는 시작할 때의 setter를 계속 쓴다. 시작값으로 돌아오면 그
      // setter의 value와 같더라도, 이미 만든 draft는 버려야 화면도 원래 값으로
      // 돌아간다. 아직 draft가 없는 제자리 클릭만 무시한다.
      if (Object.is(nextValue, savedValue)) {
        if (currentDraft.found) clearDraft(key)
        return
      }
      if (currentDraft.found && Object.is(currentDraft.value, nextValue)) return
      writeDraft(key, nextValue)
    },
    [value, key, savedValue, browserSaved, accountSaved, isLoaded, setPreference, configured.value],
  )

  return [value, setValue]
}
