import { useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { usePopupPosition } from '@/hooks/usePopupPosition'
import { ChevronDownIcon } from '@/components/icons/AppIcons'
import { DROPDOWN_GAP_PX, DROPDOWN_PANEL_CLASS, DROPDOWN_ROW_PX, DROPDOWN_SCROLL_CLASS, DROPDOWN_SNAP_ITEM_CLASS, dropdownListMaxHeight } from '@/components/dropdownStyle'
import { SettingItemBody } from '@/components/settings/SettingItemParts'

// 설정창 "변경 내역" 항목 — 실행 취소·다시 실행 두 칸과 변경 내역 목록. 종목 화면과 업종 화면이 같이 쓴다.
// 목록은 두 칸을 묶은 줄과 같은 왼쪽 끝·폭으로 펼쳐지고, 줄을 고르면 맨 위(다음 차례)부터 그 줄까지 순서대로 처리한다.

// 목록 한 번에 보이는 줄 수(넘으면 스크롤) — 한 줄짜리 문구는 줄 높이 25px × 10줄(업종 선택 팝업·열 필터 목록과 같은 10줄)이다.
// 두 줄짜리 문구(종목 화면: 종목명과 [이전] → [이후] 업종)는 한 줄 높이에 들어가지 않아 줄 높이만 38px로 늘리고, 높이를 비슷하게 맞추려 6줄만 보인다(공통 25px 규격의 예외).
const SINGLE_LINE_VISIBLE_ROWS = 10
const TWO_LINE_ROW_PX = 38
const TWO_LINE_VISIBLE_ROWS = 6

interface Props<T extends { id: string }> {
  undoStack: T[]
  redoStack: T[]
  // 목록의 한 줄에 보일 글자.
  describe: (action: T) => string
  onUndo: () => void
  onRedo: () => void
  // 목록에서 고른 항목(id)까지 순서대로 처리한다.
  onUndoItem: (id: string) => void
  onRedoItem: (id: string) => void
}

function HistoryListPopup<T extends { id: string }>({
  isOpen,
  setIsOpen,
  triggerRef,
  actions,
  direction,
  describe,
  onPick,
}: {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  triggerRef: React.RefObject<HTMLElement | null>
  actions: T[]
  direction: 'undo' | 'redo'
  describe: (action: T) => string
  onPick: (id: string) => void
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const position = usePopupPosition(isOpen, setIsOpen, triggerRef, popupRef, undefined, 0.8, false)
  // 마우스를 올린 줄까지 위에서부터 모두 강조해서, 누르면 어디까지 처리되는지 바로 보이게 한다.
  const [hoverIndex, setHoverIndex] = useState(-1)
  const actionLabel = direction === 'undo' ? '실행 취소' : '다시 실행'

  if (!isOpen || !position) return null

  const ordered = [...actions].reverse()
  const hasTwoLines = ordered.some(action => describe(action).includes('\n'))
  const rowPx = hasTwoLines ? TWO_LINE_ROW_PX : DROPDOWN_ROW_PX
  const listMaxHeight = dropdownListMaxHeight(hasTwoLines ? TWO_LINE_VISIBLE_ROWS : SINGLE_LINE_VISIBLE_ROWS, rowPx)

  return createPortal(
    <div
      ref={popupRef}
      style={{
        position: 'fixed',
        // 버튼 바로 밑에 붙지 않게 6px 띄운다(위로 열릴 땐 위로 6px).
        top: position.top + (position.openUpward ? -DROPDOWN_GAP_PX : DROPDOWN_GAP_PX),
        left: position.left,
        width: position.width,
        transform: `translate(${position.alignRight ? '-100%' : '0'}, ${position.openUpward ? '-100%' : '0'})`,
        '--accent': 'var(--panel-gray)',
      } as CSSProperties}
      className={`z-50 overflow-hidden ${DROPDOWN_PANEL_CLASS} text-sm`}
      onClick={e => e.stopPropagation()}
    >
      {ordered.length === 0 ? (
        <p className="whitespace-nowrap px-3 py-1 text-ui-muted">{actionLabel}할 변경 내역이 없습니다.</p>
      ) : (
        <div className={`change-history-list ${DROPDOWN_SCROLL_CLASS}`} style={{ maxHeight: listMaxHeight }} onMouseLeave={() => setHoverIndex(-1)}>
          {ordered.map((action, index) => (
            <button
              key={action.id}
              onMouseEnter={() => setHoverIndex(index)}
              type="button"
              style={{ height: rowPx }}
              onClick={() => {
                onPick(action.id)
                setIsOpen(false)
              }}
              className={`${DROPDOWN_SNAP_ITEM_CLASS} flex w-full items-center gap-3 whitespace-nowrap rounded-none border-0 px-3 py-0 text-left text-[13px] font-medium transition-colors ${index <= hoverIndex ? 'bg-[var(--accent)]/35 text-ui-white' : 'bg-transparent text-ui-white hover:bg-[var(--ui-popup-row-hover)]'}`}
            >
              <span className={`w-4 shrink-0 text-right text-xs tabular-nums ${index <= hoverIndex ? 'text-ui-white' : 'text-ui-muted'}`}>{direction === 'undo' ? '-' : '+'}{index + 1}</span>
              <span className="flex min-w-0 flex-col leading-tight">
                {describe(action).split('\n').map((line, lineIndex) => (
                  <span key={lineIndex} className={`truncate ${lineIndex > 0 ? `text-xs font-normal ${index <= hoverIndex ? 'text-ui-white' : 'text-ui-text'}` : ''}`}>{line}</span>
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}

export default function ChangeHistoryControls<T extends { id: string }>({ undoStack, redoStack, describe, onUndo, onRedo, onUndoItem, onRedoItem }: Props<T>) {
  const [isUndoListOpen, setIsUndoListOpen] = useState(false)
  const [isRedoListOpen, setIsRedoListOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)

  const pill = (kind: 'undo' | 'redo') => {
    const isUndo = kind === 'undo'
    const stack = isUndo ? undoStack : redoStack
    const isListOpen = isUndo ? isUndoListOpen : isRedoListOpen
    const setListOpen = isUndo ? setIsUndoListOpen : setIsRedoListOpen
    const isEmpty = stack.length === 0
    const label = isUndo ? '실행 취소' : '다시 실행'
    return (
      <>
        <div className={`flex min-h-[25px] min-w-0 items-stretch overflow-hidden rounded-[4px] text-[13px] leading-[1.3] font-medium bg-[var(--ui-control)] text-ui-white ${isEmpty ? 'opacity-35' : ''} ${isUndo && isEmpty === false ? 'animate-history-attention' : ''}`}>
          <button
            type="button"
            onClick={() => {
              if (isUndo) setIsRedoListOpen(false)
              else setIsUndoListOpen(false)
              setListOpen(prev => !prev)
            }}
            disabled={isEmpty}
            className={`flex w-5 shrink-0 items-center justify-center settings-chip-hover border-0 border-r border-ui-white/20 bg-transparent p-0 text-ui-white disabled:cursor-not-allowed ${isListOpen ? '!bg-[var(--accent)]/35' : ''}`}
            aria-label={`${label} 목록`}
          >
            <ChevronDownIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={isUndo ? onUndo : onRedo}
            disabled={isEmpty}
            className={`settings-chip-hover flex min-w-0 flex-1 items-center justify-center gap-1 border-0 bg-transparent px-1.5 text-[13px]/4 font-medium text-ui-white disabled:cursor-not-allowed`}
            aria-label={label}
          >
            <span className="truncate">{label}</span>
          </button>
        </div>
        <HistoryListPopup
          isOpen={isListOpen}
          setIsOpen={setListOpen}
          triggerRef={rowRef}
          actions={stack}
          direction={kind}
          describe={describe}
          onPick={isUndo ? onUndoItem : onRedoItem}
        />
      </>
    )
  }

  return (
    <SettingItemBody title="변경 내역" description="변경 내역 실행 취소·다시 실행">
      <div ref={rowRef} className="grid max-w-full settings-control-inset grid-cols-2 gap-[6px]">
        {pill('undo')}
        {pill('redo')}
      </div>
    </SettingItemBody>
  )
}
