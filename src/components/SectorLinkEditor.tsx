import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import { CloseIcon, LinkIcon, UnlinkIcon } from '@/components/icons/AppIcons'
import { SECTOR_TAG_COLORS } from '@/utils/sectorTags'
import NewBadge from '@/components/NewBadge'

// 지도 링크 편집(2026-12-23 사용자 결정) — 툴바의 링크 아이콘으로 열고, 다섯 색과 "없음" 줄에 지금 붙은 그룹을 모두 보여 준다.
// 그룹을 끌어서 색 줄에 놓으면 그 색으로 옮긴다(2026-12-24 사용자 결정). 키보드로도 옮길 수 있게, 그룹을 고른 뒤 색(링크 아이콘 + 이름)을 누르는 방식도 그대로 된다. 바꾸는 즉시 저장되고 팝업은 열린 채로 뒤 지도가 자리를 바꾼다.
// 업종 우클릭 팝업 아래의 옛 링크 줄은 이 팝업으로 옮기며 뺐다.

export interface SectorLinkGroup {
  id: number
  name: string
}

interface ButtonProps {
  isOpen: boolean
  onToggle: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
}

// PC 툴바 — 하루 재생·돋보기와 같은 규격. 공유 이미지에는 담지 않는다(툴바 아이콘 규칙).
export function SectorLinkToolbarButton({ isOpen, onToggle, buttonRef }: ButtonProps) {
  return (
    <span data-capture-ignore className="relative flex shrink-0">
      <button ref={buttonRef} type="button" aria-label="링크" aria-haspopup="dialog" aria-expanded={isOpen} onClick={onToggle} className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOpen ? 'text-[var(--brand)]' : 'text-ui-text'}`}>
        <LinkIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
      </button>
      {/* 새 기능 표시는 2주 동안만(2026-12-23 사용자 결정). 아이콘 왼쪽 위 모서리에 걸쳐 두고 누름은 막지 않는다. */}
      <NewBadge lastDay="2027-01-06" size="small" className="pointer-events-none absolute -left-[14px] -top-[4px] z-[1]" />
    </span>
  )
}

const COLOR_BUTTON_CLASS = 'flex w-[62px] shrink-0 items-center gap-1.5 rounded-md border-0 bg-transparent px-1 py-0.5 text-left text-[14px] font-bold text-ui-background outline-none enabled:cursor-pointer enabled:hover:bg-black/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-background)] disabled:cursor-default'
const CHIP_CLASS = 'inline-flex h-6 items-center rounded-full border-[1.5px] px-2 text-[13px] text-ui-background outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-background)]'
const CHIP_PICKED_CLASS = 'border-ui-background bg-white font-bold'

// 끌 수 있는 그룹 칸. 끄는 동안 제자리의 칸은 흐리게 남는다.
function GroupChip({ group, isSelected, onSelect }: { group: SectorLinkGroup; isSelected: boolean; onSelect: () => void }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: group.id })
  return (
    <button ref={setNodeRef} {...listeners} type="button" aria-pressed={isSelected} onClick={onSelect} className={`${CHIP_CLASS} cursor-grab touch-none ${isDragging ? 'opacity-35' : ''} ${isSelected ? CHIP_PICKED_CLASS : 'border-transparent bg-black/[.07] hover:bg-black/[.12]'}`}>
      {group.name}
    </button>
  )
}

// 색 한 줄 전체가 놓는 자리다. 다른 색에서 끌어온 그룹이 올라오면 줄이 짙어진다.
function ColorRow({ tag, canDrop, children }: { tag: number | null; canDrop: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `link-${tag}`, data: { tag } })
  return <div ref={setNodeRef} className={`flex items-start gap-2 border-b border-black/[.08] px-0.5 py-1.5 ${isOver && canDrop ? 'bg-black/10' : ''}`}>{children}</div>
}

export default function SectorLinkEditor({ groups, tagOf, onSetTag, showIcon, onToggleIcon, onClose, triggerRef }: {
  // 지도 첫 화면의 대분류(시가총액 큰 순).
  groups: readonly SectorLinkGroup[]
  tagOf: (id: number) => number | null
  onSetTag: (id: number, tag: number | null) => void
  // 그룹명 앞 링크 아이콘 켜기·끄기(2026-12-23 사용자 결정, 다른 지도 표시 설정처럼 저장한다).
  showIcon: boolean
  onToggleIcon: () => void
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<number | null>(null)
  // 머리 줄을 끌어 팝업을 옮겨 가려진 지도를 본다(2026-12-25 사용자 결정, 흐리게 버튼 대신). 지도 밖으로는 나가지 않고, 다시 열면 가운데다.
  const areaRef = useRef<HTMLDivElement>(null)
  const moveStartRef = useRef<{ x: number; y: number } | null>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isMoving, setIsMoving] = useState(false)

  // 팝업은 지도 가운데가 기준이라 남는 폭·높이의 절반까지만 움직일 수 있다.
  const clampOffset = ({ x, y }: { x: number; y: number }) => {
    const area = areaRef.current
    const popup = popupRef.current
    if (!area || !popup) return { x, y }
    const maxX = Math.max(0, (area.clientWidth - popup.offsetWidth) / 2)
    const maxY = Math.max(0, (area.clientHeight - popup.offsetHeight) / 2)
    return { x: Math.min(Math.max(x, -maxX), maxX), y: Math.min(Math.max(y, -maxY), maxY) }
  }

  // 창 크기나 팝업 높이가 바뀌어도 지도 안에 남는다.
  useEffect(() => {
    const observer = new ResizeObserver(() => setOffset(current => {
      const next = clampOffset(current)
      return next.x === current.x && next.y === current.y ? current : next
    }))
    if (areaRef.current) observer.observe(areaRef.current)
    if (popupRef.current) observer.observe(popupRef.current)
    return () => observer.disconnect()
  }, [])

  const startMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return
    moveStartRef.current = { x: event.clientX - offset.x, y: event.clientY - offset.y }
    setIsMoving(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const continueMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = moveStartRef.current
    if (start) setOffset(clampOffset({ x: event.clientX - start.x, y: event.clientY - start.y }))
  }
  const endMove = () => {
    moveStartRef.current = null
    setIsMoving(false)
  }

  const closeAndFocus = () => {
    onClose()
    triggerRef.current?.focus()
  }
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const dragged = groups.find(group => group.id === draggedId)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  // 끄는 중의 Esc는 끌기만 취소하고 팝업은 그대로 둔다.
  useCloseOnOutside(true, onClose, [popupRef, triggerRef], { onEscape: () => { if (draggedId === null) closeAndFocus() } })

  const drop = ({ active, over }: DragEndEvent) => {
    setDraggedId(null)
    if (!over) return
    const id = Number(active.id)
    const tag = over.data.current?.tag as number | null
    if (tagOf(id) !== tag) onSetTag(id, tag)
  }

  const move = (tag: number | null) => {
    if (selected === null) return
    onSetTag(selected, tag)
    setSelected(null)
  }
  const selectedTag = selected === null ? undefined : tagOf(selected)
  const rows: { tag: number | null; name: string; color: string | null }[] = [
    ...SECTOR_TAG_COLORS.map(({ name, color }, tag) => ({ tag, name, color })),
    { tag: null, name: '없음', color: null },
  ]

  const panel = (
    <div
      ref={popupRef}
      role="dialog"
      aria-label="링크"
      data-capture-ignore
      style={{ left: offset.x, top: offset.y }}
      className="pointer-events-auto relative w-[380px] max-w-[calc(100%-16px)] select-none rounded-[9px] bg-ui-popup px-2.5 pb-2.5 pt-2 text-ui-background shadow-2xl"
    >
      <div onPointerDown={startMove} onPointerMove={continueMove} onPointerUp={endMove} onPointerCancel={endMove} onLostPointerCapture={endMove} className={`-mx-2.5 -mt-2 flex touch-none items-center gap-2 px-3 pb-1.5 pt-2 ${isMoving ? 'cursor-grabbing' : 'cursor-grab'}`}>
        <LinkIcon strokeWidth={2} className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-base font-bold">링크</span>
        <span className="min-w-0 flex-1 truncate text-xs text-[var(--ui-popup-muted)]">컬러가 비슷한 그룹을 가까이 모으기</span>
        <button type="button" aria-label="닫기" onClick={closeAndFocus} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-0 bg-transparent p-0 text-ui-background hover:bg-black/[.08]">
          <CloseIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="border-t border-black/15" />
      {rows.map(row => {
        const members = groups.filter(group => tagOf(group.id) === row.tag)
        const canMove = selected !== null && selectedTag !== row.tag
        return (
          <ColorRow key={row.name} tag={row.tag} canDrop={draggedId !== null && tagOf(draggedId) !== row.tag}>
            <button type="button" disabled={!canMove} onClick={() => move(row.tag)} aria-label={selected === null ? row.name : `${groups.find(group => group.id === selected)?.name ?? ''} ${row.name}(으)로 옮기기`} className={COLOR_BUTTON_CLASS}>
              {row.color
                ? <LinkIcon aria-hidden="true" strokeWidth={2.6} className="h-4 w-4 shrink-0" style={{ color: row.color }} />
                : <UnlinkIcon aria-hidden="true" strokeWidth={2.2} className="h-4 w-4 shrink-0 text-[var(--ui-popup-muted)]" />}
              {row.name}
            </button>
            <div className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-1">
              {members.length === 0 && <span className="text-[13px] text-[var(--ui-popup-muted)]">비어 있음</span>}
              {members.map(group => <GroupChip key={group.id} group={group} isSelected={selected === group.id} onSelect={() => setSelected(selected === group.id ? null : group.id)} />)}
            </div>
          </ColorRow>
        )
      })}
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="min-w-0 text-xs text-[var(--ui-popup-muted)]">그룹을 끌어서 원하는 컬러에 놓으세요.</span>
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold">
          아이콘 표시
          <button type="button" role="switch" aria-checked={showIcon} aria-label="아이콘 표시" onClick={onToggleIcon} className={`relative h-3.5 w-[26px] shrink-0 appearance-none rounded-full border-0 p-0 ${showIcon ? 'bg-brand-surface' : 'bg-ui-control'}`}>
            <span className={`absolute top-1/2 left-[2px] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-ui-white ${showIcon ? 'translate-x-3' : 'opacity-70'}`} />
          </button>
        </span>
      </div>
    </div>
  )
  // 종목 검색 창과 같은 지도 가운데(2026-12-24 사용자 결정). 링크를 바꾸면 뒤 지도가 바로 움직이는 것을 보도록 어두운 막은 깔지 않는다.
  return (
    <div ref={areaRef} data-capture-ignore className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={({ active }) => { setSelected(null); setDraggedId(Number(active.id)) }} onDragEnd={drop} onDragCancel={() => setDraggedId(null)}>
        {panel}
        {createPortal(
          <DragOverlay dropAnimation={null} zIndex={100}>
            {dragged && <span className={`${CHIP_CLASS} cursor-grabbing whitespace-nowrap ${CHIP_PICKED_CLASS} shadow-lg`}>{dragged.name}</span>}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
    </div>
  )
}
