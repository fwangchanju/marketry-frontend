import { useLayoutEffect } from 'react'
import { holdReload } from '@/utils/autoReload'

// active인 동안 새 버전 자동 새로고침을 미룬다. 페이지를 옮기면 새 화면의 판정보다 먼저 풀리도록 레이아웃 효과로 건다.
export function useHoldReload(active: boolean) {
  useLayoutEffect(() => (active ? holdReload() : undefined), [active])
}
