import { fileTimestamp } from '@/utils/fileTimestamp'

// 스크린샷 파일 이름 — [화면이름] 년월일_시분.png (예: [K-STOCK] 20261216_2154.png, MOBILE은 [K-STOCK MOBILE]). 엑셀 파일 이름과 같은 모양이고,
// MARKETRY는 이미지 안에 있어 넣지 않는다(2026-12-16 사용자 결정).
export function screenshotFileName(label = 'SCREENSHOT', isMobile = false, now: Date = new Date()): string {
  return `[${label}${isMobile ? ' MOBILE' : ''}] ${fileTimestamp(now).slice(0, -2)}.png`
}

// 미리보기로 이미 찍어 둔 이미지를 그대로 내려받는다 — 같은 영역을 다시 찍지 않는다.
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  link.click()
}
