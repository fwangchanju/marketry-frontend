// 관리자가 쓰는 AI 비서(뮤즈·피클)의 방문인지. 일반 브라우저처럼 들어와 주소의 꼬리표(utm_source)로만 알아본다.
// 서버는 이 방문을 비회원이 아니라 봇 접속으로 세고(VisitorService와 같은 기준), 화면은 "많이 본 화면"에 보내지 않는다(2026-12-28 사용자 결정).
// 새 비서는 꼬리표를 ai-이름으로 준다. 화면을 옮기면 주소에서 꼬리표가 사라지므로 그 탭에서 기억한다.
const STORAGE_KEY = 'visit.adminAi'

export function isAdminAiTag(tag: string | null): tag is string {
  return tag !== null && /^(muse|pickle|ai-[\w.-]+)$/i.test(tag)
}

export function adminAiTag(): string | null {
  const tag = new URLSearchParams(window.location.search).get('utm_source')
  try {
    if (isAdminAiTag(tag)) sessionStorage.setItem(STORAGE_KEY, tag)
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    // 저장소가 막힌 브라우저에서는 지금 주소만 본다.
    return isAdminAiTag(tag) ? tag : null
  }
}
