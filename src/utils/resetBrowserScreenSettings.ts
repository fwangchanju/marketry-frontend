import { VISIT_IGNORE_STORAGE_KEY } from '@/utils/visitIgnore'

// 이 브라우저에만 저장된 화면 설정(설정창 위치·캡처창 선택 등)을 모두 비우고 새로 그린다.
// 키를 나열하지 않아 앞으로 localStorage/sessionStorage에 추가되는 기능도 함께 초기화한다.
// 관리자의 "이 브라우저 방문 제외" 표시는 화면 설정이 아니라 방문 집계 설정이라 남긴다(2026-12-19).
export function resetBrowserScreenSettings(): void {
  try {
    const visitIgnore = localStorage.getItem(VISIT_IGNORE_STORAGE_KEY)
    localStorage.clear()
    sessionStorage.clear()
    if (visitIgnore !== null) localStorage.setItem(VISIT_IGNORE_STORAGE_KEY, visitIgnore)
  } catch {
    // 저장소가 막힌 브라우저(프라이빗 모드 등)는 지울 것이 없다.
  }
  window.location.reload()
}
