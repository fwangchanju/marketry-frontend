// 모바일 스와이프로 다음 화면에 들어갈 때, 미리보기 판을 새 화면이 준비될 때까지 잠시 덮어 둔다.
// 주소가 바뀐 뒤 새 페이지가 붙고 지도 배치가 잡히기까지 한두 프레임 빈 화면이 보이는 것을 막는다.
const FADE_MS = 120
export const MAX_HOLD_MS = 2000

type Overlay = { node: HTMLDivElement; releaseTimer: number | null; safetyTimer: number | null; rafId: number | null }

let active: Overlay | null = null

function clearTimers(overlay: Overlay) {
  if (overlay.releaseTimer !== null) window.clearTimeout(overlay.releaseTimer)
  if (overlay.safetyTimer !== null) window.clearTimeout(overlay.safetyTimer)
  if (overlay.rafId !== null) cancelAnimationFrame(overlay.rafId)
}

function releaseSwipeArrivalOverlay() {
  const overlay = active
  if (!overlay) return
  active = null
  clearTimers(overlay)
  overlay.node.style.opacity = '0'
  overlay.releaseTimer = window.setTimeout(() => overlay.node.remove(), FADE_MS + 20)
}

// 위아래 밀기(나라 이동)는 미리보기 판이 없다. 판이 밀려 나간 자리를 빈 판으로 덮어 두고, 새 나라 화면이 다 그려지면
// 한 번에 걷는다. 그 사이 이전 나라 판이 제자리로 돌아와 비치거나 짧은 로딩원·중간 단계 그림이 끼는 것을 막는다(2026-11-27 사용자 요청).
// 준비가 오래 걸리면(COUNTRY_HOLD_MS) 덮개를 걷어 화면의 로딩원을 보인다. 운영에서 새 나라 화면은 보통 0.2~0.4초에 준비되므로,
// 이보다 짧게 잡으면 로딩원이 잠깐 비쳤다 사라지는 깜빡임이 다시 생긴다.
const COUNTRY_HOLD_MS = 1000

// content: 다 올라온 다음 판(국기·시장 이름)을 그대로 덮개에 옮겨, 새 화면이 준비될 때까지 같은 모습이 이어지게 한다.
// page: 도착할 페이지. 같은 국가에서 페이지만 바뀔 때 떠나는 화면을 도착한 화면으로 잘못 보지 않게 함께 견준다.
export function holdSwipeArrival(area: HTMLElement | null, market: string, page: string, needsMapLayout: boolean, content?: HTMLElement | null, holdMs = COUNTRY_HOLD_MS) {
  releaseSwipeArrivalOverlay()
  if (!area) return
  const rect = area.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const node = document.createElement('div')
  node.setAttribute('aria-hidden', 'true')
  node.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;z-index:9999;pointer-events:none;background:var(--ui-background);transition:opacity ${FADE_MS}ms linear`
  if (content) {
    const clone = content.cloneNode(true) as HTMLElement
    clone.style.position = 'absolute'
    clone.style.inset = '0'
    clone.style.top = '0'
    clone.style.bottom = '0'
    clone.style.transform = 'none'
    node.appendChild(clone)
  }
  document.body.appendChild(node)
  const overlay: Overlay = { node, releaseTimer: null, safetyTimer: null, rafId: null }
  overlay.safetyTimer = window.setTimeout(() => releaseSwipeArrivalOverlay(), holdMs)
  active = overlay
  const releaseWhenReady = () => {
    if (active !== overlay) return
    const frame = document.querySelector<HTMLElement>(`[data-mobile-shell-frame="${market}"][data-mobile-shell-page="${page}"]`)
    const ready = frame !== null
      && frame.querySelector('[role="status"]') === null
      && (frame.textContent ?? '').trim() !== ''
      && (!needsMapLayout || frame.querySelector('[data-heatmap-layout-ready="true"]') !== null)
    if (ready) {
      releaseSwipeArrivalOverlay()
      return
    }
    overlay.rafId = requestAnimationFrame(releaseWhenReady)
  }
  overlay.rafId = requestAnimationFrame(releaseWhenReady)
}
