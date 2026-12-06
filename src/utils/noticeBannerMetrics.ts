// 공지 배너 글자 크기와 본문 줄 수. 배너 화면과 관리자 입력 검사(AdminBannerPage)가 같이 쓴다.
// 728×90은 제목 18px·본문 15px, 본문은 최대 2줄(2026-12-06 사용자 지시: 글자를 키우고 2줄 넘게 쓸 일은 없다). 작은 규격(높이 90 미만)은 예전 크기 그대로.
export const NOTICE_BANNER_MAX_LINES = 2
export function noticeBannerMetrics(bannerHeight: number, textScalePercent = 100) {
  const compact = bannerHeight < 90
  const titleFontSize = compact ? 12 : 18
  const fontSize = (compact ? 10 : 15) * textScalePercent / 100
  const lineHeight = fontSize * 1.25
  const titleLineHeight = titleFontSize * 1.25
  const maxLines = Math.max(1, Math.min(NOTICE_BANNER_MAX_LINES, Math.floor((bannerHeight - titleLineHeight) / lineHeight)))
  return { compact, titleFontSize, fontSize, lineHeight, titleLineHeight, maxLines }
}
