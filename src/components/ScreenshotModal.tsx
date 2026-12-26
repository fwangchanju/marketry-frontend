import { readSettingStorage, writeSettingStorage } from '@/utils/settingsStorageGate'
import { SCREENSHOT_PREFIX } from '@/utils/storageKeys'
import { BUTTON_ACCENT_CLASS, BUTTON_BASE_CLASS } from '@/components/buttonStyles'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { metricPageFromPath, reportClientMetric } from '@/utils/clientMetrics'
import { SUMMARY_CAPTURE_FRAME_WIDTH, MAP_MOBILE_CAPTURE_FRAME_HEIGHT, screenshotElementToDataUrl } from '@/utils/screenshotToPreview'
import { captureEdgePadding, captureRegionRect, fullScreenshotSize } from '@/utils/screenshotScale'
import { screenshotFileName, downloadDataUrl } from '@/utils/screenshotToDownload'
import { CheckIcon, CopyIcon, DownloadIcon, MonitorIcon, SmartphoneIcon } from '@/components/icons/AppIcons'
import Spinner from '@/components/Spinner'

// 팝업 미리보기 높이 상한(px) — 큰 창에서 팝업이 지나치게 커지지 않게 한다.
const PREVIEW_MAX_HEIGHT_PX = 640

interface Props {
  onClose: () => void
  // 미리보기 이미지(data URL)를 넘긴다 — 있으면 같은 영역을 다시 찍지 않고 그 이미지를 쓴다.
  onCopy: (previewSrc: string | null) => void
  copyLabel: string
  isCopying: boolean
  screenshotTarget: HTMLElement | null
  captureReady?: boolean
  emptyPreview?: ReactNode
  // 지도에서 전체 화면(PC)과 지도 영역(모바일)을 고르는 버튼을 표시한다.
  mobileRegionOption?: { label: string; selector: string; onCloneNode?: (cloned: Node) => void; monitorHorizontalPadding?: number }
  onMobileSelectionChange?: (selected: boolean) => void
}

// 마지막으로 고른 캡처 범위를 이 브라우저에만 남긴다(서버에는 보내지 않는다). 페이지 종류마다 고를 수 있는 버튼이 달라서(지도만 모바일이 있다) 종류별로 따로 둔다.
// 저장된 값이 지금 페이지에 없는 버튼이면 기본(전체 화면)으로 연다. 접근이 막힌 환경에서는 저장 없이 기본값으로 동작한다.
function captureChoiceKey(hasMobile: boolean) {
  return `${SCREENSHOT_PREFIX}${hasMobile ? 'mobile' : 'full'}`
}

function readSavedCapture(key: string, hasMobile: boolean): 'mobile' | null {
  try {
    const saved = JSON.parse(readSettingStorage(key) ?? 'null') as unknown
    if (saved === 'mobile' && hasMobile) return 'mobile'
  } catch {
    // 저장값을 못 읽으면 기본값으로 연다.
  }
  return null
}

function saveCapture(key: string, value: 'mobile' | null) {
  writeSettingStorage(key, JSON.stringify(value))
}

export default function ScreenshotModal({
  onClose,
  onCopy,
  copyLabel,
  isCopying,
  screenshotTarget,
  captureReady = true,
  emptyPreview,
  mobileRegionOption,
  onMobileSelectionChange,
}: Props) {
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  const [captureError, setCaptureError] = useState<string | null>(null)
  const [captureAttempt, setCaptureAttempt] = useState(0)
  const emptyPreviewRef = useRef<HTMLDivElement>(null)
  const hasEmptyPreview = emptyPreview != null
  // 스크린샷 창은 마지막으로 고른 캡처 범위로 열고, 고른 적이 없거나 지금 페이지에 없는 범위면 전체 화면(PC) 캡처로 연다.
  const choiceKey = captureChoiceKey(Boolean(mobileRegionOption))
  const [selectedCapture, setSelectedCapture] = useState<'mobile' | null>(() => readSavedCapture(choiceKey, Boolean(mobileRegionOption)))
  useEffect(() => {
    onMobileSelectionChange?.(selectedCapture === 'mobile')
  }, [onMobileSelectionChange, selectedCapture])
  const regionSelector = selectedCapture === 'mobile' ? mobileRegionOption?.selector : undefined
  const onCloneNode = selectedCapture === 'mobile' ? mobileRegionOption?.onCloneNode : undefined
  // PC·전체 화면 캡처에는 페이지와 무관하게 좌우 4px 바깥 여백을 포함한다.
  const horizontalPadding = selectedCapture === null ? mobileRegionOption?.monitorHorizontalPadding ?? captureEdgePadding() : 0
  const fullPreviewPadding = mobileRegionOption?.monitorHorizontalPadding ?? captureEdgePadding()
  // 미리보기 이미지의 가로/세로 비율 — 화면에 꽉 차는 폭을 이 비율로 계산한다. 스크린샷 전(스피너)에도 같은 크기로 자리를 잡도록 처음에는
  // 스크린샷으로 찍을 영역의 비율로 어림잡고, 이미지가 로드되면 실제 비율로 바로잡는다.
  // 모바일 틀이 생기기 전에는 하단 자르기 전 프레임 비율로 미리 잡는다.
  const [previewRatio, setPreviewRatio] = useState<number | null>(() => {
    if (hasEmptyPreview) return 948 / 964
    if (selectedCapture === 'mobile' && regionSelector && !screenshotTarget?.querySelector(regionSelector)) {
      return SUMMARY_CAPTURE_FRAME_WIDTH / (MAP_MOBILE_CAPTURE_FRAME_HEIGHT + 4)
    }
    return elementRatio(screenshotTarget, regionSelector, horizontalPadding)
  })
  useEffect(() => {
    if (hasEmptyPreview) setPreviewRatio(948 / 964)
    setPreviewSrc(null)
    setCaptureError(null)
  }, [hasEmptyPreview])
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!captureReady) return
    // 스크린샷 작업이 무거워서 같은 프레임에서 바로 시작하면 모달이 뜨는 페인트 자체가 밀린다.
    // 두 번의 requestAnimationFrame으로 모달(+스피너)이 먼저 그려진 뒤에 스크린샷을 시작한다.
    let cancelled = false
    let finished = false
    let rafId = 0
    let missingMobileFrames = 0
    const failCapture = (message: string) => {
      if (cancelled || finished) return
      finished = true
      cancelAnimationFrame(rafId)
      setCaptureError(message)
    }
    const timeoutId = window.setTimeout(() => failCapture('캡처 시간이 초과되었습니다. 다시 시도해 주세요.'), 10_000)
    const captureWhenReady = () => {
      if (cancelled || finished) return
      if (!hasEmptyPreview && regionSelector && selectedCapture === 'mobile' && screenshotTarget && !screenshotTarget.querySelector(regionSelector) && missingMobileFrames++ < 10) {
        // 저장된 모바일 선택으로 열면 부모가 모바일 판을 한 번 더 렌더링해야 한다.
        rafId = requestAnimationFrame(captureWhenReady)
        return
      }
      if (!hasEmptyPreview && (!screenshotTarget || (regionSelector && !screenshotTarget.querySelector(regionSelector)))) {
        window.clearTimeout(timeoutId)
        failCapture('캡처할 영역이 없습니다.')
        return
      }
      // 모바일용 지도는 별도 크기로 다시 배치한다. ResizeObserver가 새 레이아웃을 계산할 때까지 기다린다.
      if (!hasEmptyPreview && onCloneNode && screenshotTarget && !screenshotTarget.querySelector('[data-map-mobile-capture] [data-heatmap-layout-ready="true"]')) {
        rafId = requestAnimationFrame(captureWhenReady)
        return
      }
      const capture = async () => {
        try {
          if (hasEmptyPreview) {
            const emptyElement = emptyPreviewRef.current
            if (!emptyElement) throw new Error('Empty preview is unavailable')
            const dataUrl = await screenshotElementToDataUrl(emptyElement)
            if (!cancelled && !finished) {
              finished = true
              window.clearTimeout(timeoutId)
              setPreviewSrc(dataUrl)
            }
            return
          }
          if (!screenshotTarget) throw new Error('Screenshot target is unavailable')
          const startedAt = performance.now()
          const dataUrl = await screenshotElementToDataUrl(screenshotTarget, regionSelector, onCloneNode, horizontalPadding)
          if (!cancelled && !finished) {
            finished = true
            window.clearTimeout(timeoutId)
            setPreviewSrc(dataUrl)
            // 캡처 버튼 기록(PC_CAPTURE)은 보여 줄 이미지 한 장당 한 번만 센다. MAP의 MOBILE 판도 여기에 든다.
            const page = metricPageFromPath(window.location.pathname)
            if (page) reportClientMetric(page, 'PC_CAPTURE', performance.now() - startedAt)
          }
        } catch {
          window.clearTimeout(timeoutId)
          failCapture('화면을 캡처하지 못했습니다. 다시 시도해 주세요.')
        }
      }
      void capture()
    }
    const raf1 = requestAnimationFrame(() => {
      rafId = requestAnimationFrame(captureWhenReady)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(rafId)
    }
  }, [captureReady, hasEmptyPreview, screenshotTarget, selectedCapture, regionSelector, onCloneNode, horizontalPadding, captureAttempt])

  const retryCapture = () => {
    setPreviewSrc(null)
    setCaptureError(null)
    setCaptureAttempt(attempt => attempt + 1)
  }

  // 범위를 바꾸면 새 이미지를 찍는 동안 스피너를 보여 준다.
  const selectCapture = (next: 'mobile' | null) => {
    if (next === selectedCapture) return
    saveCapture(choiceKey, next)
    setPreviewSrc(null)
    setCaptureError(null)
    setSelectedCapture(next)
    const nextPadding = next === null ? fullPreviewPadding : 0
    setPreviewRatio(elementRatio(screenshotTarget, next === 'mobile' ? mobileRegionOption?.selector : undefined, nextPadding))
  }

  // 높이는 화면(버튼 줄과 팝업 여백을 뺀 만큼)과 상한 중 작은 쪽, 폭은 화면 폭 안에서 이미지 비율로 정한다 — 큰 창에서도 팝업이 끝없이 커지지 않게
  // 높이에 상한을 둔다(보여 주는 크기만 정하며 캡처 이미지에는 영향이 없다). 스피너 칸과 이미지가 같은 값을 써서, 미리보기가 뜰 때 팝업 크기가 바뀌지 않는다.
  const frameRatio = mobileRegionOption ? elementRatio(screenshotTarget, undefined, fullPreviewPadding) : previewRatio
  const fitWidth = frameRatio ? `min(calc(100vw - 4rem), calc(min(100dvh - 11rem, ${PREVIEW_MAX_HEIGHT_PX}px) * ${frameRatio}))` : undefined

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ui-background/70" onClick={onClose}>
      {/* 팝업은 미리보기 이미지 크기에 딱 맞게 줄어든다(w-fit) — 이미지 주변에 빈 여백(레터박스)이 생기지
          않는다. 이미지는 화면(폭 95vw, 높이 85dvh에서 버튼 줄을 뺀 만큼) 안에서 비율을 유지한 채 최대한
          크게 그린다. 스크린샷 전(스피너)에는 임시 크기 칸으로 자리를 잡는다. */}
      {/* 이 창만 크림색 팝업 틀을 쓰지 않고 원래의 어두운 색을 쓴다(2026-12-26 사용자 결정). */}
      <div
        className="flex max-w-[calc(100vw-2rem)] select-none flex-col rounded-md border border-ui-border bg-[var(--ui-panel)]"
        onClick={e => e.stopPropagation()}
        onDragStart={e => e.preventDefault()}
      >
        {/* 설정창 헤더와 같은 모양 — 왼쪽 제목, 오른쪽 ✕, 아래 구분선. */}
        <div className="flex shrink-0 items-center border-b border-ui-border p-4">
          <p className="font-roboto-latin flex h-7 items-center whitespace-nowrap text-lg font-bold leading-none text-ui-white">
            {/* 설정창 헤더 제목 앞의 막대와 같은 모양(청록 세로 막대)이다. */}
            <span aria-hidden="true" className="mr-[6px] inline-block h-5 w-1 shrink-0 rounded-sm bg-[var(--brand)]" />
            Screenshot
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="ml-auto shrink-0 border-0 bg-transparent text-xl text-ui-muted hover:text-[var(--brand)] focus-visible:text-[var(--brand)]"
          >
            ✕
          </button>
        </div>
        <div className="flex flex-col p-4">
        {emptyPreview ? (
          <div
            ref={emptyPreviewRef}
            className="flex shrink-0 items-center justify-center overflow-hidden bg-ui-background"
            style={fitWidth && previewRatio ? { width: fitWidth, aspectRatio: previewRatio } : { width: 'min(calc(100vw - 4rem), 30rem)', aspectRatio: previewRatio ?? 948 / 964 }}
          >
            {emptyPreview}
          </div>
        ) : previewSrc ? (
          <div className="relative flex max-w-full self-center items-center justify-center overflow-hidden" style={fitWidth ? { width: fitWidth, ...(mobileRegionOption && frameRatio ? { aspectRatio: frameRatio } : {}) } : undefined}>
            <img
              src={previewSrc}
              alt="마켓 화면 미리보기"
              draggable={false}
              onLoad={e => setPreviewRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
              className={mobileRegionOption ? 'block max-h-full max-w-full object-contain' : 'block h-auto w-full'}
            />
          </div>
        ) : (
          <div
            className={`flex items-center justify-center self-center [container-type:size] ${fitWidth ? '' : 'h-[50dvh] w-[60vw]'}`}
            style={fitWidth && frameRatio ? { width: fitWidth, aspectRatio: frameRatio } : undefined}
          >
            <Spinner key={captureAttempt} className="h-[min(20rem,90cqw,90cqh)] w-[min(20rem,90cqw,90cqh)]" showElapsed={!captureError} errorMessage={captureError ?? undefined} onRetry={captureError ? retryCapture : undefined} />
          </div>
        )}
        {/* 양끝 칸의 폭을 같게 유지해 문구 길이와 무관하게 복사 상태를 정중앙에 둔다.
            좁은 화면에서는 복사 상태 아래로 양끝 버튼을 내려 겹치지 않게 한다. */}
        <div className="mt-4 flex shrink-0 items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {mobileRegionOption && (
              <>
                <button type="button" aria-pressed={selectedCapture === null} onClick={() => selectCapture(null)} className={selectedCapture === null ? BUTTON_ACCENT_CLASS : BUTTON_BASE_CLASS}>
                  <MonitorIcon className="h-4 w-4" />
                  PC
                </button>
                <button type="button" aria-pressed={selectedCapture === 'mobile'} onClick={() => selectCapture('mobile')} className={selectedCapture === 'mobile' ? BUTTON_ACCENT_CLASS : BUTTON_BASE_CLASS}>
                  <SmartphoneIcon className="h-4 w-4" />
                  {mobileRegionOption.label}
                </button>
              </>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {/* 다운로드는 미리보기에 보이는 이미지를 그대로 저장한다. 파일 이름의 화면 이름은 왼쪽 위 툴바 배지 글자다. */}
            <button
              type="button"
              onClick={() => { if (previewSrc) downloadDataUrl(previewSrc, screenshotFileName(document.querySelector<HTMLElement>('[data-toolbar-label]')?.dataset.toolbarLabel, selectedCapture === 'mobile')) }}
              disabled={!previewSrc}
              className={BUTTON_BASE_CLASS}
            >
              <DownloadIcon className="h-4 w-4" />
              다운로드
            </button>
            {/* 복사는 자동으로 하지 않고 이 버튼으로만 한다. 공유는 대부분 붙여 넣는 용도라 이 버튼이 강조 버튼이다(청록). 글자는 다른 버튼과 같은 4글자로 고정하고,
                상태는 아이콘(복사 중=스피너, 완료=체크)으로 보여준다. 실패만 "복사실패"(4글자). */}
            <button
              type="button"
              onClick={() => onCopy(previewSrc)}
              disabled={!previewSrc || isCopying}
              className={copyLabel === 'Copied' ? BUTTON_ACCENT_CLASS : BUTTON_BASE_CLASS}
            >
              {isCopying ? <Spinner className="h-4 w-4" /> : copyLabel === 'Copied' ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
              {copyLabel === 'Copied' ? '복사완료' : copyLabel === 'Failed' ? '복사실패' : '클립보드'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={BUTTON_BASE_CLASS}
            >
              닫기
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  )
}

// 스크린샷으로 찍을 영역의 가로/세로 비율 — 아직 없거나 크기를 못 재면 null.
function elementRatio(element: HTMLElement | null, regionSelector: string | undefined, horizontalPadding = 0): number | null {
  if (!element) return null
  const region = regionSelector ? captureRegionRect(element, regionSelector) : null
  const size = region ?? fullScreenshotSize(element)
  const width = size.width + horizontalPadding * 2
  const height = size.height + horizontalPadding
  return width > 0 && height > 0 ? width / height : null
}
