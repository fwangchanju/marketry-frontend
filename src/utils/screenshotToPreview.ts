import { domToPng, type Options as ScreenshotOptions } from 'modern-screenshot'
import { fontCssFor } from './captureFonts'
import { shareScreenshotOptions } from './screenshotScale'
import { withScreenshotSandbox } from './screenshotSandbox'

type CloneCaptureOptions = {
  onCloneEachNode?: ((cloned: Node) => void | Promise<void>) | null
}

// 큰 지도를 복제하는 동안 메인 스레드가 오래 붙잡히면 로딩 시계와 회전 표시가 멈춘다.
// 복제 작업을 약 50ms마다 양보해 브라우저가 화면·타이머를 갱신하게 한다.
function yieldDuringCapture<T extends CloneCaptureOptions>(options: T) {
  const onCloneEachNode = options.onCloneEachNode
  let lastYieldAt = performance.now()
  return {
    ...options,
    onCloneEachNode: async (cloned: Node) => {
      await onCloneEachNode?.(cloned)
      if (performance.now() - lastYieldAt < 50) return
      await new Promise<void>(resolve => window.setTimeout(resolve, 0))
      lastYieldAt = performance.now()
    },
  }
}

async function waitForCaptureLayout(el: HTMLElement): Promise<void> {
  // 폰트가 바뀐 직후에는 헤더 말줄임·종목명 맞춤 크기가 다음 프레임에 반영된다.
  await el.ownerDocument.fonts?.ready
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}

// 화면 배치를 유지하고 공통 설정의 해상도로 공유 이미지를 생성한다.
// regionSelector를 주면 맨 왼쪽부터 그 요소의 오른쪽 끝까지만 찍는다.
export async function screenshotElementToDataUrl(el: HTMLElement, regionSelector?: string, onCloneNode?: (cloned: Node) => void, horizontalPadding = 0): Promise<string> {
  await waitForCaptureLayout(el)
  const baseOptions = shareScreenshotOptions(el, regionSelector, onCloneNode, horizontalPadding)
  const options = regionSelector === '[data-map-mobile-capture-frame]'
    ? { ...baseOptions, scale: 2560 / MAP_MOBILE_CAPTURE_FRAME_HEIGHT }
    : baseOptions
  // 글꼴은 찍을 영역에 쓰인 조각만 넣는다(전부 넣으면 캡처마다 글꼴 조각 277개를 내려받는다). 고르지 못하면 라이브러리 기본 동작이다.
  const mobileFrame = regionSelector === '[data-map-mobile-capture-frame]'
    ? el.querySelector<HTMLElement>(regionSelector)
    : null
  const toolbar = mobileFrame ? el.querySelector<HTMLElement>('.main-toolbar') : null
  const fontCss = await fontCssFor(mobileFrame && toolbar ? [mobileFrame, toolbar] : el)
  const captureOptions = fontCss ? { ...options, font: { cssText: fontCss } } : options
  // 캡처 시간 기록은 부르는 쪽에서 한다 — 캡처 창(ScreenshotModal)은 보여 줄 이미지 한 장당 한 번, 텔레그램 지도는 MapScreen의 marketryCaptureMap에서.
  // 여기서 세면 캡처 창의 배경 미리보기까지 세고, 캡처 창의 MOBILE 판이 텔레그램 쪽으로 섞였다(2026-12-06).
  return withScreenshotSandbox(el.ownerDocument, sandbox => domToPng(el, yieldDuringCapture({ ...captureOptions, sandbox } as ScreenshotOptions & { sandbox: HTMLIFrameElement })))
}

// 모바일 판의 폭(픽셀).
export const SUMMARY_CAPTURE_FRAME_WIDTH = 810
// 5:8 비율(810×1296). 모바일 캡처와 텔레그램이 같은 프레임·배율을 사용한다.
export const MAP_MOBILE_CAPTURE_FRAME_HEIGHT = 1296
