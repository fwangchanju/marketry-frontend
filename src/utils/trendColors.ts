// TREND 선 색. 사용자가 HTS에서 종목 묶음마다 붙여 둔 색 라벨과 같다(2026-12-30 사용자 결정). 프로그램 수급이 함께 움직이는 업종을 같은 계열 색으로 묶은 것이라, 우리 대분류가 아니라 이 표가 먼저다(원전은 산업재이지만 전력과 같은 초록).
// 에너지·화학, 운송, 소재, 필수 소비재, 부동산, IT 기기, 통신은 라벨이 없어 겹치지 않는 색으로 골랐다.
const TOP_COLORS: Record<string, string> = {
  반도체: '#d2b48c', '전자 부품': '#b1833f', 'AI 인프라': '#33cc33', 유틸리티: '#39fe39', 산업재: '#ff6600', 모빌리티: '#33cccc', 로봇: '#339966',
  헬스케어: '#99ccff', 배터리: '#808000', '경기 소비재': '#ff99cc', 소프트웨어: '#ccffcc', 금융: '#ccccff',
  '에너지·화학': '#ffcc00', 운송: '#9966ff', 소재: '#808080', '필수 소비재': '#3366ff', 부동산: '#cc0066', 'IT 기기': '#ff3333', 통신: '#00ffcc',
}

// 중·소분류에서 대분류보다 먼저 쓰는 색. 우주(남색)와 광통신(진회색)은 검은 바탕에서 보이도록 라벨보다 밝다.
const GROUP_COLORS: Record<string, string> = {
  메모리: '#d2b48c', '반도체 소재': '#d2b48c', '전공정 장비': '#d2b48c', '후공정 장비': '#b1833f', 기판: '#d2b48c', MLCC: '#d2b48c',
  전력: '#33cc33', 원전: '#39fe39', '주택·건설': '#808080', 조선: '#ff6600', 방산: '#cc0066', 우주: '#5a5aff',
  완성차: '#33cccc', '자동차 부품': '#33cccc', 로봇: '#339966', '배터리 소재': '#808000', 셀: '#808000',
  '바이오 플랫폼': '#99ccff', '신약 개발': '#99ccff', 'AI 의료': '#7d9ec0', 화장품: '#ff99cc', 엔터: '#ffc2d1', 콘텐츠: '#ffe4e1',
  AIDC: '#ccffcc', 광통신: '#b0b0b0',
}

const FALLBACK_COLOR = '#cccccc'
// 같은 계열에서 색이 겹칠 때 차례로 쓰는 밝기 차이.
const TONE_STEPS = [0, 0.13, -0.13, 0.22, -0.22, 0.07, -0.07, 0.28]
const MIN_LIGHTNESS = 0.36
const MAX_LIGHTNESS = 0.92

// 같은 계열 안의 다른 톤. step 0은 원래 색이다.
export function toneOf(hex: string, step: number): string {
  if (step === 0) return hex
  const [red, green, blue] = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255)
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const range = max - min
  const lightness = (max + min) / 2
  const saturation = range === 0 ? 0 : range / (1 - Math.abs(2 * lightness - 1))
  const sector = range === 0 ? 0 : max === red ? ((green - blue) / range + 6) % 6 : max === green ? (blue - red) / range + 2 : (red - green) / range + 4
  const shift = TONE_STEPS[step % TONE_STEPS.length] * (lightness > 0.7 ? -1 : 1)
  const wanted = lightness + shift < MIN_LIGHTNESS ? lightness - shift : lightness + shift
  const next = Math.min(MAX_LIGHTNESS, Math.max(MIN_LIGHTNESS, wanted))
  const hue = (sector * 60 + (step % 2 === 1 ? 7 : -7) + 360) % 360
  const channel = (offset: number) => {
    const position = (offset + hue / 30) % 12
    const value = next - saturation * Math.min(next, 1 - next) * Math.max(-1, Math.min(position - 3, 9 - position, 1))
    return Math.round(value * 255).toString(16).padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

// path는 대분류부터 이어진 이름이다. 자기 이름에서 위로 올라가며 정해 둔 색을 찾는다.
function baseColor(path: readonly string[]): string {
  if (path.length > 1) for (const name of path.slice(1).reverse()) if (GROUP_COLORS[name]) return GROUP_COLORS[name]
  return TOP_COLORS[path[0]] ?? GROUP_COLORS[path[0]] ?? FALLBACK_COLOR
}

// 함께 그리는 선마다 색을 하나씩 준다. 같은 계열이 겹치면 톤만 다르게 하고, 색을 정해 둔 그룹이 먼저 제 색을 갖는다.
export function trendColors(paths: readonly (readonly string[])[]): string[] {
  const used = new Set<string>()
  const colors: string[] = paths.map(() => '')
  const isNamed = (path: readonly string[]) => path.length > 1 && GROUP_COLORS[path[path.length - 1]] !== undefined
  const paint = (index: number) => {
    const base = baseColor(paths[index])
    let color = base
    for (let step = 1; used.has(color) && step < TONE_STEPS.length; step += 1) color = toneOf(base, step)
    used.add(color)
    colors[index] = color
  }
  paths.forEach((path, index) => { if (isNamed(path)) paint(index) })
  paths.forEach((path, index) => { if (!isNamed(path)) paint(index) })
  return colors
}
