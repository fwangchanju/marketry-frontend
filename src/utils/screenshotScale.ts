// 캡처창과 원본 레이아웃 크기는 유지하고, 긴 변 2560px을 목표로 그려 확대 시 글자를 선명하게 담는다.
// 작은 캡처 영역도 고해상도로 그릴 수 있도록 최대 4배까지 허용한다(최소 0.5배).
// 이 배율은 크기만 맞출 뿐 내용은 바꾸지 않는다 — 공유 이미지는 사용자가 설계한 지도(글자 표시·색·분류 설정)를 화면 그대로 담아야 한다.
const SHARE_IMAGE_LONG_SIDE = 2560

function scaleForLongSide(longSide: number): number {
  if (longSide === 0) return 1
  return Math.min(4, Math.max(0.5, SHARE_IMAGE_LONG_SIDE / longSide))
}

// 메인 영역 맨 아래 줄(면책 문구·범례, DisclaimerFooter)은 공유 이미지에 담지 않는다.
const CAPTURE_EXCLUDED_FOOTER_SELECTOR = '[data-capture-exclude-footer]'

// PC 캡처의 사방 여백 — 화면의 구분선 굵기(index.css --divider)를 그대로 쓴다. 화면에서 구분선은 메인 영역 밖이라 찍히지 않으므로
// 캡처할 때 같은 값을 위·아래·양옆에 붙여 화면과 같은 굵기로 보이게 한다. 값을 읽지 못하면 4px.
export function captureEdgePadding(): number {
  if (typeof document === 'undefined') return 4
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--divider'))
  return Number.isFinite(value) ? value : 4
}

function captureHeight(el: HTMLElement): number {
  const footer = Array.from(el.querySelectorAll<HTMLElement>(CAPTURE_EXCLUDED_FOOTER_SELECTOR)).find(row => row.offsetHeight > 0)
  if (!footer) return el.offsetHeight
  // 안내 문구 줄 위의 구분선(margin)까지 빼고 본문 끝에서 자른 뒤, 아래 여백은 캡처 여백 값만큼 붙인다.
  const bodyHeight = footer.getBoundingClientRect().top - (Number.parseFloat(getComputedStyle(footer).marginTop) || 0) - el.getBoundingClientRect().top
  return Math.round(bodyHeight) + captureEdgePadding()
}

// SUMMARY 전체 캡처는 화면 밖으로 넘친 세 항목의 너비까지 포함한다.
// 스크롤 내용이 아닌 툴바·바깥 여백은 현재 크기를 그대로 더한다.
export function fullScreenshotSize(el: HTMLElement): { width: number; height: number } {
  const content = el.querySelector<HTMLElement>('[data-capture-full-width]')
  const overflowWidth = content ? Math.max(0, content.scrollWidth - content.clientWidth) : 0
  const toolbarWidth = Math.max(0, ...Array.from(el.querySelectorAll<HTMLElement>('[data-capture-full-width-align]'), row => row.scrollWidth))
  return { width: Math.max(el.offsetWidth + overflowWidth, toolbarWidth), height: captureHeight(el) }
}

export function shareScreenshotScale(el: HTMLElement): number {
  const { width, height } = fullScreenshotSize(el)
  return scaleForLongSide(Math.max(width, height))
}

// 찍을 영역을 "맨 왼쪽 위부터 selector에 맞는 요소의 오른쪽 끝까지, 높이는 그대로"로 줄인다. 맞는 요소가 없으면 null이다.
// SUMMARY에서 현재 맨 오른쪽 틀을 빼고 찍을 때 쓴다 — 틀 배치는 그대로 두고 오른쪽을 잘라서 찍는다.
export function captureRegionRect(el: HTMLElement, selector: string, mode: 'through-right-edge' | 'element' | 'content' = 'through-right-edge'): { x: number; y: number; width: number; height: number } | null {
  const edges = Array.from(el.querySelectorAll(selector))
  if (edges.length === 0) return null
  const origin = el.getBoundingClientRect()
  if (mode === 'element' || mode === 'content') {
    const target = edges[0]
    const rect = target.getBoundingClientRect()
    const style = getComputedStyle(target)
    const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0
    const borderRight = Number.parseFloat(style.borderRightWidth) || 0
    const borderTop = Number.parseFloat(style.borderTopWidth) || 0
    const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0
    const paddingLeft = mode === 'content' ? Number.parseFloat(style.paddingLeft) || 0 : 0
    const paddingRight = mode === 'content' ? Number.parseFloat(style.paddingRight) || 0 : 0
    const paddingTop = mode === 'content' ? Number.parseFloat(style.paddingTop) || 0 : 0
    const paddingBottom = mode === 'content' ? Number.parseFloat(style.paddingBottom) || 0 : 0
    const outerMargin = mode === 'content' ? 3 : 0
    const rawX = rect.left - origin.left + borderLeft + paddingLeft - outerMargin
    const rawY = rect.top - origin.top + borderTop + paddingTop - outerMargin
    // 가로 스크롤로 화면 밖에 있는 항목도 전체를 찍는다. 화면 경계로 자르면
    // 우측 항목의 폭이 0이 되거나, 스크롤한 뒤 좌측 항목이 잘린다.
    return {
      x: rawX,
      y: rawY,
      width: Math.max(0, rect.width - borderLeft - borderRight - paddingLeft - paddingRight + outerMargin * 2),
      height: Math.max(0, rect.height - borderTop - borderBottom - paddingTop - paddingBottom + outerMargin * 2),
    }
  }
  const right = Math.max(...edges.map(edge => edge.getBoundingClientRect().right))
  return { x: 0, y: 0, width: right - origin.left, height: origin.height }
}

// data-capture-ignore가 붙은 요소(예: 지도 위 NXT 안내창과 그 어두운 배경)는 일시적인 알림이라 공유 이미지에 담지 않는다.
// 툴바 아이콘(toolbar-icon-button: 돋보기·하루 재생)도 담지 않는다 — 툴바는 배지만 캡처한다(2026-12-19 사용자 결정).
const CAPTURE_ONLY_ATTRIBUTE = 'data-capture-only'
const CAPTURE_FIT_ATTRIBUTE = 'data-capture-fit'
const isCapturable = (node: Node) => !(node instanceof Element && (node.hasAttribute('data-capture-ignore') || node.classList.contains('toolbar-icon-button')))

// 지도 모바일 캡처용 트리는 모바일을 선택했을 때만 렌더링한다. 선택 전환 중 이미 생성된 트리가 있어도
// PC 이미지의 복제 대상에는 포함하지 않는다.
const MOBILE_CAPTURE_FRAME_SELECTOR = '[data-map-mobile-capture-frame]'
const isCapturableWithoutMobileFrame = (node: Node) =>
  isCapturable(node) && !(node instanceof Element && node.matches(MOBILE_CAPTURE_FRAME_SELECTOR))

// 모바일 이미지는 원본 툴바와 별도 모바일 판만 쓴다. 데스크톱 지도를 통째로 복제하면
// 같은 종목 박스 트리를 두 벌 직렬화하게 되어 미리보기가 늦어진다.
function mobileCaptureFilter(root: HTMLElement) {
  const frame = root.querySelector(MOBILE_CAPTURE_FRAME_SELECTOR)
  const toolbar = root.querySelector('.main-toolbar')
  return (node: Node) => isCapturable(node)
    && !(node instanceof Element && node.parentElement === root && node !== frame && node !== toolbar)
}

// 찍을 영역 자체에 불투명한 배경색이 있으면 그 색을 찍기 바탕으로 쓴다. 바탕색 옵션이 영역의 배경색을 덮어써서, SUMMARY처럼 영역이 검정인데
// 바탕색이 다르면 배경이 없는 줄(아래 줄)만 다른 색으로 찍히기 때문이다. 배경이 없으면 기본 바탕색(#000000)을 쓴다.
// 캡처 라이브러리에는 CSS 변수 대신 실제 픽셀 색을 전달한다.
const DEFAULT_CAPTURE_BACKGROUND = '#000000'

function captureBackgroundColor(el: HTMLElement): string {
  const color = getComputedStyle(el).backgroundColor
  const alpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(color)?.[1]
  const isOpaque = color !== '' && color !== 'transparent' && (alpha === undefined || Number(alpha) === 1)
  return isOpaque ? color : DEFAULT_CAPTURE_BACKGROUND
}

function prepareClonedNode(cloned: Node) {
  if (!(cloned instanceof HTMLElement)) return
  cloned.style.scrollbarWidth = 'none'
  // 아래 줄을 복제본에서 빼면 본문이 그 자리까지 늘어나므로, 자리는 두고 보이지만 않게 한다(높이는 captureHeight가 자른다).
  if (cloned.matches(CAPTURE_EXCLUDED_FOOTER_SELECTOR)) cloned.style.opacity = '0'
  // 화면에서만 숨긴 요소를 담는 칸은 화면에서 잰 폭(숨긴 만큼 좁다)을 버리고 내용 폭으로 다시 잰다.
  if (cloned.hasAttribute(CAPTURE_FIT_ATTRIBUTE)) {
    // 복제 라이브러리가 화면 스타일을 이 뒤에 옮겨 적으므로 important로 덮는다.
    cloned.style.setProperty('width', 'max-content', 'important')
    cloned.style.setProperty('max-width', 'none', 'important')
    cloned.style.setProperty('flex', '0 0 auto', 'important')
  }
  // 화면에서만 숨긴 요소(툴바 분류 배지)는 이미지에는 담는다.
  if (cloned.hasAttribute(CAPTURE_ONLY_ATTRIBUTE)) {
    cloned.removeAttribute(CAPTURE_ONLY_ATTRIBUTE)
    cloned.style.setProperty('display', 'flex', 'important')
  }
}

// regionSelector를 주면 그 요소들이 차지한 영역만 찍는다(없거나 못 찾으면 전체).
export function shareScreenshotOptions(el: HTMLElement, regionSelector?: string, regionMode: 'through-right-edge' | 'element' | 'content' = 'through-right-edge', onCloneNode?: (cloned: Node) => void, horizontalPadding = 0) {
  // 복제본에는 스크롤바를 그리지 않는다 — 찍는 것은 사람이 보는 영역이라 스크롤바가 이미지에 들어갈 이유가 없다. Windows처럼 스크롤바가 자리를 차지하는 환경에서는
  // 복제본 표가 조금만 넘쳐도 이미지에 스크롤바가 찍힌다(실제 화면에는 없던 것). 레이아웃은 바꾸지 않고 스크롤바만 숨긴다.
  const filter = regionSelector === MOBILE_CAPTURE_FRAME_SELECTOR ? mobileCaptureFilter(el) : isCapturableWithoutMobileFrame
  const base = { backgroundColor: captureBackgroundColor(el), filter, onCloneEachNode: prepareClonedNode }
  const fullSize = fullScreenshotSize(el)
  const selectedRegion = regionSelector ? captureRegionRect(el, regionSelector, regionMode) : null
  const isExpandedFullCapture = !selectedRegion && fullSize.width > el.offsetWidth
  const baseRegion = selectedRegion ?? (fullSize.width > el.offsetWidth || fullSize.height < el.offsetHeight ? { x: 0, y: 0, ...fullSize } : null)
  const region = baseRegion
    ? horizontalPadding > 0
      ? { x: baseRegion.x - horizontalPadding, y: baseRegion.y - horizontalPadding, width: baseRegion.width + horizontalPadding * 2, height: baseRegion.height + horizontalPadding }
      : baseRegion
    : horizontalPadding > 0
      // 여백을 주면 양옆과 위에 붙인다. 아래 여백은 captureHeight가 이미 같은 값으로 붙인다.
      ? { x: -horizontalPadding, y: -horizontalPadding, width: el.offsetWidth + horizontalPadding * 2, height: fullSize.height + horizontalPadding }
      : null
  if (!region) return { scale: shareScreenshotScale(el), ...base }
  return {
    scale: scaleForLongSide(Math.max(region.width, region.height)),
    width: Math.round(region.width),
    height: Math.round(region.height),
    // 출력 이미지 크기와 원본 레이아웃 크기를 구분한다. 잘라 낼 폭으로 원본까지
    // 줄이면 flex 항목이 재배치되므로 복제본은 현재 화면의 원본 크기를 유지한다.
    style: {
      width: `${el.offsetWidth}px`,
      height: `${el.offsetHeight}px`,
      transform: `translate(${-region.x}px, ${-region.y}px)`,
      transformOrigin: 'top left',
    },
    ...(isExpandedFullCapture || onCloneNode ? {
      // 본문 항목 크기는 유지하고 툴바만 이미지 전체 폭으로 넓힌다.
      // 화면의 DOM은 바꾸지 않고 복제본의 분류 배지를 오른쪽 끝에 맞춘다.
      onCloneNode: (cloned: Node) => {
        if (!(cloned instanceof Element)) return
        if (isExpandedFullCapture) {
          for (const row of cloned.querySelectorAll<HTMLElement>('[data-capture-full-width-align]')) {
            row.style.width = `${fullSize.width}px`
            row.style.boxSizing = 'border-box'
          }
        }
        onCloneNode?.(cloned)
      },
    } : {}),
    ...base,
  }
}
