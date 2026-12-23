import { snapshotRoute } from './markets.ts'

// SECTOR·STOCK 화면의 주소. 예전에는 Custom 하나였고 주소가 /custom 아래에 있었다(2026-11-14 메뉴를 Sector·Stock으로 나누면서 주소도 바꿨다).
// 서버 API 주소(/api/custom/**)와는 다르다. 그쪽은 그대로다.
export const SECTOR_KOREA = '/sector/korea'
export const SECTOR_JAPAN = snapshotRoute('/sector', 'JAPAN')
export const STOCK_KOREA = '/stock/korea'
export const STOCK_JAPAN = snapshotRoute('/stock', 'JAPAN')
export const SECTOR_USA = snapshotRoute('/sector', 'USA')
export const STOCK_USA = snapshotRoute('/stock', 'USA')

// 옛 주소 → 새 주소. 구글에 등록돼 있던 주소(/custom/sector)에만 둔다(2026-11-16 정리, 그 밖의 옛 /custom 주소는 이동을 두지 않는다).
// 일본 화면(/custom/sector/japan, /custom/stock/japan)은 특별 회원만 보던 비공개 화면이라 옛 주소 이동을 두지 않는다.
const LEGACY_TARGETS: Readonly<Record<string, string>> = {
  '/custom/sector': SECTOR_KOREA,
}

export function legacyCustomTarget(pathname: string): string | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return LEGACY_TARGETS[clean] ?? null
}

// SECTOR·STOCK 화면(새 주소와 옛 주소)인지. 방문 집계 분류와 숫자 모양 규칙이 쓴다.
export function isSheetPagePath(pathname: string): boolean {
  return pathname === '/custom' || pathname.startsWith('/custom/') || pathname.startsWith('/sector/') || pathname.startsWith('/stock/')
}
