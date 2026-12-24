import { useCallback } from 'react'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'

// 비로그인은 브라우저에 저장하지 않으므로, 밀어서 페이지·국가를 옮길 때마다 꺼지지 않게 새로고침 전까지만 기억한다(박스 크기를 이어 가는 것과 같은 이유).
let carriedGroupView = false

// MOBILE MAP의 그룹 보기 — MAP과, GRAPH에서 MAP으로 밀 때의 미리보기가 같은 값을 쓴다.
export function useMobileGroupView(): [boolean, (isOn: boolean) => void] {
  const [stored, setStored] = useLocalPersistedState('mobile.groupView', carriedGroupView)
  const setGroupView = useCallback((isOn: boolean) => {
    carriedGroupView = isOn
    setStored(isOn)
  }, [setStored])
  return [stored === true, setGroupView]
}
