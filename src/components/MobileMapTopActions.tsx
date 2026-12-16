import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import ProfileAvatar from '@/components/ProfileAvatar'
import { CheckIcon } from '@/components/icons/AppIcons'
import { useLoginGate } from '@/hooks/useLoginGate'
import { useModeSelection } from '@/hooks/useModeSelection'
import { MOBILE_TAXONOMY_STORAGE_KEY, type TaxonomySelection } from '@/hooks/useTaxonomySelection'
import { useLogout, useSession } from '@/hooks/useSession'
import { MOBILE_POPUP_BACKDROP_CLASS, MOBILE_POPUP_SCALE, MOBILE_POPUP_TOUCH_VARS, MOBILE_POPUP_Z_CLASS, MOBILE_TOUCH_MIN_HEIGHT_CLASS, mobilePopupMinWidth, mobilePopupTopBelowHeader } from '@/utils/mobilePopupScale'
import PopupHeader, { PopupListDot } from '@/components/PopupHeader'
import { popupBadgeClass } from '@/components/popupBadgeStyle'
import { POPUP_ROW_IDLE_CLASS } from '@/components/popupHeaderStyle'
import { useTouchSlideSelect } from '@/hooks/useTouchSlideSelect'
import { swallowNextClick } from '@/utils/swallowNextClick'
import { MOBILE_BALANCED_BOX_SIZE_RATIO, normalizeMobileBoxSizeRatio } from '@/utils/sectorLayoutWeights'

// MOBILE 지도 상단 줄 오른쪽 아이콘 하나 — 누르면 설정 판(SETTINGS)이 열리고, 그 안에 로그인·박스 크기·사용 방법을 둔다.
// 2026-12-06 사용자 결정: 예전 두 아이콘(박스 크기·사용 방법)을 합치고, 폰에 없던 로그인을 넣는다. 로그인은 방식이 셋이라 판에서 로그인 창을 띄운다.
// 하단 설정 줄을 없앤 2026-11-27부터 박스 크기는 상단 줄에 있다. 마켓은 위아래 밀기와 툴바 시장 배지로 바꾼다.

// MOBILE Mode — 세 나라 모두 MARKETRY·내 기준 둘(거래소는 없다). 폰 전용 저장 칸에 기억한다(2026-12-09 사용자 결정).
const MOBILE_MODES = ['MARKETRY', 'MINE'] as const
const MODE_OPTIONS: { value: TaxonomySelection; label: string }[] = [
  { value: 'MARKETRY', label: 'MARKETRY' },
  { value: 'MINE', label: '내 기준' },
]
const BOX_OPTIONS: { value: number; label: string }[] = [
  // 2026-12-16 사용자 요청으로 '시가총액' → '시총 비례'(12/09에는 '시가총액 비례' → '시가총액').
  { value: 100, label: '시총 비례' },
  { value: MOBILE_BALANCED_BOX_SIZE_RATIO, label: '균형 조정' },
  { value: 0, label: '동일 크기' },
]
// 박스 크기 줄 — BASIS 팝업 줄과 같은 모양. 손가락을 누른 채 밀면 손가락 밑 줄에 바탕이 따라가고, 손을 뗀 줄이 선택된다(useTouchSlideSelect).
const ROW_CLASS = '-mx-2 flex items-center rounded-none border-0 px-4 py-1 text-left text-ui-white transition-colors [-webkit-tap-highlight-color:transparent]'
const ICON_BUTTON_CLASS = 'flex h-[44px] w-[40px] items-center justify-center border-0 bg-transparent p-0 text-ui-text disabled:opacity-30'

// 사용 방법 창은 처음 들어오면 자동으로 한 번 뜬다. "하루 동안 보지 않기"를 고르고 닫으면 그동안 띄우지 않는다(이 브라우저에만 저장, 2026-11-27 사용자 결정 7일→하루).
const GUIDE_HIDDEN_UNTIL_KEY = 'mobile.mapGuideHiddenUntil'
const GUIDE_HIDE_DAYS = 1
// 한 번 열어 본 뒤에는 페이지를 넘길 때마다 다시 띄우지 않는다(새로 고침 전까지).
const guideMemory = { autoShown: false }

function guideHidden(): boolean {
  try {
    const until = Number(window.localStorage.getItem(GUIDE_HIDDEN_UNTIL_KEY) ?? 0)
    return Number.isFinite(until) && until > Date.now()
  } catch {
    return false
  }
}

function hideGuideForDays() {
  try {
    window.localStorage.setItem(GUIDE_HIDDEN_UNTIL_KEY, String(Date.now() + GUIDE_HIDE_DAYS * 24 * 60 * 60 * 1000))
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 닫힌다.
  }
}

// 상단 아이콘의 선 굵기 1.4(2026-11-27 사용자 지시로 1.8에서 가늘게).
function AccountIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px]">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
  )
}

// 설정 판 — 상단 아이콘에서 열므로 MOBILE 팝업 규칙 4번대로 상단 줄 바로 아래, 가로 가운데에 뜬다. 바깥을 누르면 닫히기만 한다.
// 툴바 팝업(BASIS)과 같은 양식: 1.3배, 둥근 패널, 사방 8px, 머리줄과 구분선, 줄 앞 점, 고른 줄은 청록 바탕(2026-11-27 사용자 지시). 이 창은 툴바 팝업 부품 밖이라 같은 값을 직접 쓴다.
function SettingsPopup({ boxSize, onChangeBoxSize, boxSizeDisabled, onOpenGuide, onClose, triggerRef }: {
  boxSize: number
  onChangeBoxSize: (value: number) => void
  boxSizeDisabled: boolean
  onOpenGuide: () => void
  onClose: () => void
  triggerRef: React.RefObject<HTMLButtonElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const { pathname, search, hash } = useLocation()
  const { requireLogin } = useLoginGate()
  const { data: session, isLoading } = useSession()
  const logout = useLogout()
  useLayoutEffect(() => {
    const popup = popupRef.current
    if (!popup) return
    // MOBILE 팝업 규칙 2번: 보이는 폭 240px보다 좁으면 넓힌다.
    popup.style.minWidth = `${mobilePopupMinWidth()}px`
    const { width } = popup.getBoundingClientRect()
    popup.style.left = `${(window.innerWidth - width) / 2}px`
    popup.style.top = `${mobilePopupTopBelowHeader(triggerRef.current)}px`
    popup.style.visibility = 'visible'
  })
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (popupRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      // 바깥 누름은 창만 닫고 아래 화면은 누르지 않는다.
      swallowNextClick()
      onClose()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [onClose, triggerRef])
  const normalized = normalizeMobileBoxSizeRatio(boxSize)
  const slideSelect = useTouchSlideSelect()
  const modeSlideSelect = useTouchSlideSelect()
  // 비로그인이 내 기준을 누르면 로그인 창을 띄우고 화면은 MARKETRY 그대로다(useModeSelection).
  const mode = useModeSelection({ allowed: MOBILE_MODES, defaultSelection: 'MARKETRY', storageKey: MOBILE_TAXONOMY_STORAGE_KEY, readsUrl: false })
  return createPortal(
    <>
    <div aria-hidden="true" className={MOBILE_POPUP_BACKDROP_CLASS} />
    <div ref={popupRef} role="dialog" aria-label="설정" className={`fixed ${MOBILE_POPUP_Z_CLASS} w-[200px] rounded-[9px] bg-ui-panel p-2 text-sm font-normal tracking-normal text-ui-white shadow-2xl`} style={{ left: 0, top: 0, transform: `scale(${MOBILE_POPUP_SCALE})`, transformOrigin: 'top left', visibility: 'hidden', ...MOBILE_POPUP_TOUCH_VARS }}>
      <PopupHeader>SETTINGS</PopupHeader>
      {/* 계정 — 비회원은 로그인 버튼(방식이 셋이라 PC와 같은 로그인 창을 띄운다), 회원은 이름과 로그아웃. */}
      <div className="px-1 pb-2 pt-1">
        {isLoading ? (
          <p className="m-0 px-1 py-1.5 text-ui-muted">계정 확인 중...</p>
        ) : session?.authenticated ? (
          <div className="flex items-center gap-2 px-1">
            <ProfileAvatar className="size-7 shrink-0 object-cover" />
            <span className="min-w-0 flex-1 truncate font-semibold">{session.nickname || '내 계정'}</span>
            {/* 보이는 배지는 작게(보이는 높이 약 21px, 글자는 팝업 배지 공통 0.8125rem보다 한 단계 작은 0.75rem), 누르는 칸은 MOBILE 팝업 규칙 3번대로 28px 이상(2026-12-16 사용자 지시). */}
            <button type="button" disabled={logout.isPending} onClick={() => { onClose(); logout.mutate() }} className={`inline-flex shrink-0 items-center border-0 bg-transparent p-0 text-ui-white disabled:opacity-50 ${MOBILE_TOUCH_MIN_HEIGHT_CLASS}`}>
              <span className="inline-flex h-5 items-center rounded border border-ui-border px-1.5 text-[0.75rem] font-normal leading-none">로그아웃</span>
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => { onClose(); void requireLogin(`${pathname}${search}${hash}`, { hideMessage: true }) }} className="h-8 w-full rounded-[5px] border-0 bg-brand-surface text-[13px] font-semibold text-ui-white">로그인</button>
        )}
      </div>
      {/* MODE — BOX SIZE 위, 같은 양식(2026-12-09 사용자 결정). */}
      <div className="px-2 pb-1 pt-1 text-[11px] leading-none text-ui-muted">MODE</div>
      <div role="radiogroup" aria-label="모드" className="flex flex-col" {...modeSlideSelect}>
        {MODE_OPTIONS.map(option => (
          <button key={option.value} type="button" data-slide-item role="radio" aria-checked={mode.taxonomy === option.value} onClick={() => { onClose(); mode.select(option.value) }} className={`${ROW_CLASS} ${POPUP_ROW_IDLE_CLASS}`}>
            <PopupListDot />
            <span className="flex-1">{option.label}</span>
            {mode.taxonomy === option.value && <CheckIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--brand)]" />}
          </button>
        ))}
      </div>
      {/* 고른 박스 크기는 줄 바탕 대신 오른쪽 체크로 보인다(2026-12-06 사용자 지시, 이 판만. 툴바 팝업은 바탕 그대로). */}
      {/* 박스 크기 — 박스가 없는 화면(그룹 등락률)에서는 흐리게 막는다(2026-11-27 사용자 결정, 예전 아이콘을 막던 것과 같음). */}
      <div className="px-2 pb-1 pt-3 text-[11px] leading-none text-ui-muted">BOX SIZE</div>
      <div role="radiogroup" aria-label="박스 크기" aria-disabled={boxSizeDisabled || undefined} className={`flex flex-col ${boxSizeDisabled ? 'pointer-events-none opacity-40' : ''}`} {...slideSelect}>
        {BOX_OPTIONS.map(option => (
          <button key={option.value} type="button" data-slide-item role="radio" aria-checked={normalized === option.value} disabled={boxSizeDisabled} onClick={() => { onChangeBoxSize(option.value); onClose() }} className={`${ROW_CLASS} ${POPUP_ROW_IDLE_CLASS}`}>
            <PopupListDot />
            <span className="flex-1">{option.label}</span>
            {/* 선택 체크는 사이트 공통 — 모양은 공통 체크 아이콘, 색은 브랜드 색(2026-12-09 사용자 결정, 그룹 고르기 목록과 같음). */}
            {normalized === option.value && <CheckIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--brand)]" />}
          </button>
        ))}
      </div>
      {/* 사용 방법도 BOX SIZE와 같은 양식: 작은 영문 머리글 아래 줄 앞 점 줄(2026-12-06 사용자 지시). */}
      <div className="px-2 pb-1 pt-3 text-[11px] leading-none text-ui-muted">HOW TO USE</div>
      <button type="button" onClick={() => { onClose(); onOpenGuide() }} className={`${ROW_CLASS} w-[calc(100%+1rem)] ${POPUP_ROW_IDLE_CLASS}`}>
        <PopupListDot />
        <span>사용 방법</span>
      </button>
    </div>
    </>,
    document.body,
  )
}

// 동작 이름은 왼쪽·오른쪽, 위·아래처럼 한글로 맞춘다(2026-11-27 사용자 결정). 설명은 한 줄로 끝나게 짧게 쓴다.
const GUIDE_ROWS: { title: string; text: string; icon: React.ReactNode }[] = [
  {
    title: '왼쪽·오른쪽으로 밀기',
    text: 'MAP · SECTOR · GRAPH 페이지 이동',
    icon: <svg viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 12h32M10 6l-6 6 6 6M30 6l6 6-6 6" /></svg>,
  },
  {
    title: '위로 밀기',
    text: '한국 · 일본 · 대만 · 미국 국가 변경',
    icon: <svg viewBox="0 0 24 40" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 36V4M6 10l6-6 6 6" /></svg>,
  },
  {
    title: '두 손가락으로 확대·축소',
    text: 'MAP 확대',
    icon: <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 32l10-10M32 8L22 18M8 32v-8M8 32h8M32 8v8M32 8h-8" /></svg>,
  },
  {
    title: '길게 누르기',
    text: '그룹·종목 상세정보 보기',
    icon: <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="20" cy="20" r="6" fill="currentColor" stroke="none" /><circle cx="20" cy="20" r="13" strokeDasharray="4 4" /></svg>,
  },
]

function GuideDialog({ onClose }: { onClose: (hideForDays: boolean) => void }) {
  const [hideForDays, setHideForDays] = useState(false)
  const close = () => onClose(hideForDays)
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="사용 방법" style={MOBILE_POPUP_TOUCH_VARS} className="w-full max-w-[320px] rounded-xl bg-ui-panel px-[calc(1rem*1.3)] pb-[calc(0.5rem*1.3)] text-ui-white shadow-2xl" onClick={event => event.stopPropagation()}>
        {/* 머리줄은 툴바 팝업과 같은 공통 부품(PopupHeader)을 쓴다(2026-11-27 사용자 지시, 글자 크기까지 맞춤). 이 창은 배율 없이 그려지므로
            머리줄 묶음에만 MOBILE 팝업 배율(zoom 1.3)을 줘서 글자·높이·구분선·여백이 BASIS·BOX SIZE와 똑같이 보이게 한다.
            -mx-4는 창의 좌우 여백을 상쇄해 구분선이 다른 팝업처럼 창 끝에서 8px 안쪽에서 끊기게 하고, 창 좌우 여백은 머리줄 글자 시작 위치에 맞춘다. */}
        <div className="-mx-4 px-2 pt-2" style={{ zoom: MOBILE_POPUP_SCALE }}>
          <PopupHeader>HOW TO USE</PopupHeader>
        </div>
        <ul className="m-0 list-none p-0">
          {GUIDE_ROWS.map(row => (
            <li key={row.title} className="flex items-center gap-3 py-2.5">
              <span aria-hidden="true" className="flex h-[36px] w-[36px] shrink-0 items-center justify-center text-ui-muted [&>svg]:max-h-[30px] [&>svg]:max-w-[30px]">{row.icon}</span>
              <span>
                <span className="block text-[14px] font-semibold">{row.title}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-ui-muted">{row.text}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* 닫기는 엄지가 닿는 아래에 둔다(2026-11-27 사용자 결정 — 위쪽 ✕는 폰에서 누르기 불편).
            구분선 아래 높이와 닫기 배지는 캘린더 팝업 아래 줄에 맞춘다(같은 날 사용자 결정). 닫기는 팝업 배지 공통 양식(popupBadgeClass)을 쓰고,
            이 창은 배율 없이 그려지므로 배지에만 MOBILE 팝업 배율(zoom 1.3)을 줘서 캘린더 적용 배지와 같은 크기로 보이게 한다. 위아래 여백도 배율을 반영한 8px. */}
        {/* 아래 구분선도 머리줄 구분선처럼 창 끝에서 8px(배율 반영) 안쪽에서 끊는다. 안쪽 글자 위치는 그대로(2026-11-27 사용자 지시). */}
        <div className="mx-[calc(-0.5rem*1.3)] mt-1 flex items-center justify-between gap-3 border-t border-ui-border px-[calc(0.5rem*1.3)] pt-[calc(0.5rem*1.3)]">
          <label className="flex items-center gap-2 text-[14px] text-ui-muted">
            <input type="checkbox" className="thin-check" checked={hideForDays} onChange={event => setHideForDays(event.target.checked)} />
            하루 동안 보지 않기
          </label>
          <button type="button" onClick={close} style={{ zoom: MOBILE_POPUP_SCALE }} className={`${popupBadgeClass('action')} bg-brand-surface text-ui-white`}>닫기</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default function MobileMapTopActions({ boxSize, onChangeBoxSize, boxSizeDisabled }: { boxSize: number; onChangeBoxSize: (value: number) => void; boxSizeDisabled: boolean }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(() => !guideMemory.autoShown && guideHidden() === false)
  useEffect(() => { if (guideOpen) guideMemory.autoShown = true }, [guideOpen])
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  return (
    <div className="flex items-center">
      <button ref={settingsButtonRef} type="button" aria-label="설정" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(open => !open)} className={ICON_BUTTON_CLASS}>
        <AccountIcon />
      </button>
      {settingsOpen && <SettingsPopup boxSize={boxSize} onChangeBoxSize={onChangeBoxSize} boxSizeDisabled={boxSizeDisabled} onOpenGuide={() => setGuideOpen(true)} onClose={() => setSettingsOpen(false)} triggerRef={settingsButtonRef} />}
      {guideOpen && <GuideDialog onClose={hideForDays => { if (hideForDays) hideGuideForDays(); setGuideOpen(false) }} />}
    </div>
  )
}
