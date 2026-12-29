import { useSession } from '@/hooks/useSession'
import { isAdminSession } from '@/utils/adminAccess'
import { isAdminOnlyMarketPath } from '@/utils/markets'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDownIcon } from '@/components/icons/AppIcons'
import { DROPDOWN_PANEL_CLASS } from '@/components/dropdownStyle'
import { useMobileToolbar } from '@/components/MobileToolbarContext'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import { flagForPath } from '@/utils/marketFlag'
import ToolbarPopup from '@/components/ToolbarPopup'
import PopupHeader, { PopupListDot } from '@/components/PopupHeader'
import { POPUP_ROW_IDLE_CLASS, POPUP_ROW_SELECTED_CLASS } from '@/components/popupHeaderStyle'
import { useTouchSlideSelect } from '@/hooks/useTouchSlideSelect'
import { stepItem, wheelStep } from '@/utils/wheelStep'

// 국가가 바뀌면 화면이 새로 만들어질 수 있어 마지막으로 휠을 굴린 시각은 부품 밖에 둔다.
let lastWheelAt = -Infinity

export interface ToolbarModeMenuItem {
  label: string
  to: string
  active: boolean
  // 아래 단계 항목(들여쓰기 + ▸)
  indent?: boolean
  // 특별 회원 전용 항목(보라 글자)
  special?: boolean
}

// 시장 이름 한 줄. 하위 단계(KOSPI·KOSDAQ)는 윗줄 KOREA에 맞춘다: ▸는 KO 가운데, 글자는 R 시작 위치. 숨긴 KO로 폭을 잡아 글꼴이 달라도 맞는다.
function MarketMenuLabel({ item }: { item: ToolbarModeMenuItem }) {
  return (
    <>
      {item.indent && (
        <span aria-hidden="true" className="relative inline-block">
          <span className="invisible">KO</span>
          <span className="absolute inset-0 text-center">▸</span>
        </span>
      )}
      {item.label}
    </>
  )
}

// PC 목록에서 나라 이름 왼쪽에 두는 국기(2026-12-25 사용자 결정). 시장이 아닌 목록(글 페이지·관리자)에는 국기가 없다.
function MarketMenuFlag({ path }: { path: string }) {
  const flag = flagForPath(path)
  return flag && <span aria-hidden="true" className="mr-2 flex shrink-0"><MarketFlagIcon flag={flag} className="!h-[11px]" /></span>
}

// 툴바 맨 왼쪽에 지금 보는 화면을 페이지 제목처럼 보여 준다 — 서브 청록색 박스 안에 큰 제목(KOREA·JAPAN·STATS 등)을 둔다.
// 박스 너비는 100px로 고정해서 어느 페이지든 같다(2026-12-26 사용자 결정, 가장 긴 이름이 NIKKEI 225에서 COMPARE로 짧아져 110px에서 줄임).
// showChevron을 주면(시장·글 페이지를 고르는 배지) 오른쪽 끝에 아래 꺽쇠를 고정하고, 제목 글자는 꺽쇠를 뺀 왼쪽 칸의 가운데에 둔다. 주지 않으면(COMPARE·PROFILE) 꺽쇠 자리를 비우지 않고 박스 전체의 가운데에 둔다(2026-12-26 사용자 결정). menu를 주면 배지를 누르면 그 아래에 시장 목록이 열리고, 다시 누르거나 목록 밖을 누르면 닫힌다. 툴바의 다른 배지 팝업과 같게 2026-12-09에 클릭으로 되돌렸다(11/18부터는 마우스를 올리면 열렸다). 키보드는 Enter·Space로 열고 Esc로 닫는다.
// 배지 위로 튀어나오던 페이지 이름(MAP 등) 글자는 2026-12-19 사용자 결정으로 뺐다. page는 부르는 쪽 호환을 위해 받기만 한다.
// 그 자리(배지 윗변)에는 지금 보는 시장의 작은 국기를 걸친다(2026-12-24 사용자 결정, 왼쪽 메뉴 맨 위에서 옮김). 상단 영역은 침범하지 않게 구분선(4px)만큼만 올린다.
// PC 화면과 공유 이미지·텔레그램 이미지에 있다(이미지 둘레 여백도 4px라 잘리지 않는다). 실제 MOBILE 화면에는 두지 않는다.
// 목록이 있는 배지는 그 위에서 휠을 굴려 목록의 다음(아래로)·이전(위로) 항목으로 옮긴다(2026-12-29 사용자 결정).
export default function ToolbarModeText({ label, showChevron = false, menu: allMenu }: { page: string; label: string; showChevron?: boolean; menu?: ToolbarModeMenuItem[] }) {
  const { isMobile } = useMobileToolbar()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const flag = isMobile ? null : flagForPath(pathname)
  const [isOpen, setIsOpen] = useState(false)
  const slideSelect = useTouchSlideSelect()
  const rootRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  // 누르면 열고, 목록 밖을 누르면 닫는다. 키보드 포커스가 목록 밖으로 나가도 닫는다.
  useCloseOnOutside(isOpen, () => setIsOpen(false), [rootRef, popupRef])

  // 관리자 전용 시장(공개 전)은 관리자의 목록에만 보인다.
  const { data: session } = useSession()
  const menu = allMenu?.filter(item => isAdminSession(session) || !isAdminOnlyMarketPath(item.to))
  const isMenu = menu !== undefined && menu.length > 0
  const canWheel = isMenu && !isMobile
  const onWheel = useEffectEvent((event: WheelEvent) => {
    // Ctrl+휠은 브라우저 확대다.
    if (event.ctrlKey || !menu) return
    event.preventDefault()
    const step = wheelStep(event.deltaY, event.timeStamp, lastWheelAt)
    lastWheelAt = event.timeStamp
    if (step === 0) return
    setIsOpen(false)
    navigate(stepItem(menu, step).to)
  })
  // React의 onWheel은 화면 스크롤을 막지 못해 직접 건다.
  useEffect(() => {
    const badge = rootRef.current
    if (!canWheel || !badge) return
    const listener = (event: WheelEvent) => onWheel(event)
    badge.addEventListener('wheel', listener, { passive: false })
    return () => badge.removeEventListener('wheel', listener)
  }, [canWheel])
  return (
    <div
      ref={rootRef}
      data-toolbar-label={label}
      className="font-roboto-latin relative shrink-0"
      onBlur={isMenu ? event => {
        const next = event.relatedTarget as Node | null
        if (!event.currentTarget.contains(next) && !popupRef.current?.contains(next)) setIsOpen(false)
      } : undefined}
    >
      <div
        role={isMenu ? 'button' : undefined}
        tabIndex={isMenu ? 0 : undefined}
        aria-haspopup={isMenu ? 'menu' : undefined}
        aria-expanded={isMenu ? isOpen : undefined}
        onClick={isMenu ? () => setIsOpen(open => !open) : undefined}
        onKeyDown={isMenu ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setIsOpen(open => !open) } } : undefined}
        className={`toolbar-badge toolbar-mode-badge flex h-6 w-[100px] items-center justify-start border border-transparent pl-0 ${showChevron ? 'pr-1' : 'pr-0'} text-[15px] leading-none font-bold whitespace-nowrap tabular-nums text-ui-white ${isMenu ? `cursor-pointer transition-colors hover:bg-brand-surface-hover focus-visible:bg-brand-surface-hover ${isOpen ? 'bg-brand-surface-hover' : 'bg-[var(--brand-surface)]'}` : 'bg-[var(--brand-surface)]'}`}
      >
        <span className="min-w-0 flex-1 justify-center text-center tracking-[0.04em]">{label}</span>
        {showChevron && <ChevronDownIcon className="ml-auto h-3 w-3 shrink-0" aria-hidden />}
      </div>
      {flag && (
        <span data-market-flag className="pointer-events-none absolute left-1.5 -top-(--divider) z-10 flex">
          <MarketFlagIcon flag={flag} className="!h-[9px]" />
        </span>
      )}
      {isMenu && isOpen && (
      <ToolbarPopup
        open
        triggerRef={rootRef}
        popupRef={popupRef}
        ariaLabel="시장 목록"
        className={isMobile ? 'w-max' : 'w-[100px]'}
        gapPx={6}
      >
        {isMobile ? (
          // MOBILE은 화면 가운데 1.3배로 뜨는 툴바 팝업이라 BASIS·BOX SIZE와 같은 공통 양식을 쓴다: MARKET 머리줄, 사방 8px, 줄 앞 점, 지금 시장은 줄 전체 청록 바탕(2026-11-27 사용자 결정).
          // PC는 배지 아래로 펼쳐지는 드롭다운 메뉴라 아래 PC 모양(지금 시장 청록 바탕)을 그대로 둔다.
          <div className={`w-max p-2 text-sm font-normal tracking-normal ${DROPDOWN_PANEL_CLASS}`}>
            <PopupHeader>MARKET</PopupHeader>
            <div role="listbox" aria-label="시장 목록" className="flex flex-col" {...slideSelect}>
              {menu.map(item => (
                <button
                  key={item.to}
                  type="button"
                  data-slide-item
                  role="option"
                  aria-selected={item.active}
                  onClick={() => { setIsOpen(false); if (!item.active) navigate(item.to) }}
                  className={`font-roboto-latin -mx-2 flex items-center whitespace-nowrap rounded-none border-0 px-4 py-1 text-left text-sm font-medium transition-colors [-webkit-tap-highlight-color:transparent] ${item.active ? `${POPUP_ROW_SELECTED_CLASS} text-ui-white` : `${POPUP_ROW_IDLE_CLASS} ${item.special ? 'text-[var(--sub-purple)]' : 'text-ui-white'}`}`}
                >
                  <PopupListDot />
                  <MarketMenuLabel item={item} />
                </button>
              ))}
            </div>
          </div>
        ) : (
        <div
          role="listbox"
          aria-label="시장 목록"
          className={`w-[100px] overflow-hidden text-sm font-normal tracking-normal ${DROPDOWN_PANEL_CLASS}`}
          {...slideSelect}
        >
          {menu.map(item => (
            <button
              key={item.to}
              type="button"
              data-slide-item
              role="option"
              aria-selected={item.active}
              onClick={() => { setIsOpen(false); if (!item.active) navigate(item.to) }}
              className={`font-roboto-latin flex h-[30px] w-full items-center whitespace-nowrap rounded-none border-0 pl-[9px] pr-3 text-left text-sm font-medium transition-colors [-webkit-tap-highlight-color:transparent] ${item.active ? 'bg-[var(--brand-surface)] text-ui-white' : `bg-transparent hover:bg-[var(--ui-popup-row-hover)] data-[touch-active]:bg-[var(--ui-popup-row-hover)] ${item.special ? 'text-[var(--sub-purple)]' : 'text-ui-white'}`}`}
            >
              <MarketMenuFlag path={item.to} />
              <MarketMenuLabel item={item} />
            </button>
          ))}
        </div>
        )}
      </ToolbarPopup>
      )}
    </div>
  )
}
