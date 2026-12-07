// 주소의 Mode 값(?mode=MINE·MARKETRY·KRX). 화면 이름(Mode)에 맞춰 2026-12-07부터 mode로 만들고, 옛 주소의 ?sheet=도 계속 읽는다
// (북마크, 로그인 도중에 들고 있던 주소). mode 자리에는 옛 ?mode=stock(한국 SECTOR를 종목 표로 열기)도 있어서 분류 값일 때만 Mode로 본다.
const MODE_VALUES = new Set(['KRX', 'NXT', 'MARKETRY', 'MINE', 'MYMAP'])

// 주소에 적힌 Mode 값(대문자). 없으면 null. 대소문자를 가리지 않는다(예전 소문자 주소도 열린다).
export function modeParam(params: URLSearchParams): string | null {
  const mode = params.get('mode')?.toUpperCase()
  if (mode && MODE_VALUES.has(mode)) return mode
  return params.get('sheet')?.toUpperCase() ?? null
}

// 주소에서 Mode 값만 지운다(옛 sheet 포함). ?mode=stock 같은 다른 뜻의 값은 남긴다.
export function deleteModeParam(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete('sheet')
  if (MODE_VALUES.has(next.get('mode')?.toUpperCase() ?? '')) next.delete('mode')
  return next
}

// 비로그인이 내 기준을 고르면 로그인 뒤 내 기준으로 돌아오도록, 돌아올 주소에 ?mode=MINE을 붙인다.
export function mineModeReturnPath(pathname: string, search = '', hash = ''): string {
  const params = deleteModeParam(new URLSearchParams(search))
  params.set('mode', 'MINE')
  return `${pathname}?${params.toString()}${hash}`
}

export function hasMineModeRequest(search: string): boolean {
  const mode = modeParam(new URLSearchParams(search))
  return mode === 'MINE' || mode === 'MYMAP'
}

export function withoutModeParam(search: string): string {
  const rest = deleteModeParam(new URLSearchParams(search)).toString()
  return rest ? `?${rest}` : ''
}

// 내 기준으로 여는 주소(시장 메뉴·사용 방법 바로 가기).
export const withMineMode = (path: string) => `${path}?mode=MINE`
