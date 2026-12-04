// "이 브라우저는 방문자 수에 세지 않기" 표시 — 관리자가 방문자 통계 화면에서 켠다(2026-12-04 사용자 지시).
// 로그아웃한 뒤에도 남아야 하므로 로그인한 사람만 쓰는 설정 저장소(settingsStorageGate)가 아니라 이 브라우저에 직접 둔다.
// 켜져 있으면 세션 조회에 X-Visit-Ignore: 1을 실어 보내고, 서버는 그 방문을 사람·로봇 어느 쪽에도 세지 않는다.
// 에이전트의 화면 확인 브라우저도 같은 표시를 미리 넣고 연다.
export const VISIT_IGNORE_STORAGE_KEY = 'visit.ignore'

export function isVisitIgnored(): boolean {
  try {
    return localStorage.getItem(VISIT_IGNORE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function setVisitIgnored(ignored: boolean): void {
  try {
    if (ignored) localStorage.setItem(VISIT_IGNORE_STORAGE_KEY, '1')
    else localStorage.removeItem(VISIT_IGNORE_STORAGE_KEY)
  } catch {
    // 저장소가 막힌 브라우저(프라이빗 모드 등)에서는 표시를 남길 수 없다 — 조용히 넘긴다.
  }
}
