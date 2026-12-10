import type { MouseEvent } from 'react'
import type { PopupSectorTag } from '@/components/Popup'
import { CheckIcon } from '@/components/icons/AppIcons'
import { SECTOR_TAG_COLORS } from '@/utils/sectorTags'

// 대분류 팝업 맨 아래의 태그 줄. 원은 14px로 작게 보이고 누르는 자리는 20px이다(MOBILE 고정 너비 팝업에서도 한 줄).
const BUTTON_CLASS = 'flex h-[20px] w-[20px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 outline-none hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-background)]'
const DOT_CLASS = 'flex h-[14px] w-[14px] items-center justify-center rounded-full'

export default function SectorTagPicker({ sectorId, sectorName, sectorTag, onDone }: {
  sectorId: number
  sectorName: string
  sectorTag: PopupSectorTag
  // 업종이 자리를 옮기면 팝업을 닫는다.
  onDone: () => void
}) {
  const current = sectorTag.tagOf(sectorId)
  const members = current === null ? [] : sectorTag.membersOf(current)
  // 처음 쓰는 색이면 모일 업종이 없어 지도가 그대로이므로, 팝업을 열어 두고 체크로 알린다.
  const select = (event: MouseEvent, tag: number | null) => {
    event.stopPropagation()
    if (tag === current) return
    sectorTag.setTag(sectorId, tag)
    if (tag === null || sectorTag.membersOf(tag).some(member => member.id !== sectorId)) onDone()
  }
  return (
    <div className="mt-1 border-t border-[var(--ui-popup-border)] px-1 pb-1 pt-1.5 text-[14px]">
      <div className="flex items-center gap-[2px]">
        <span className="mr-[3px] shrink-0 font-bold">태그</span>
        {/* 맨 앞의 빈 원은 '태그 없음'이다. */}
        <button type="button" aria-label={`${sectorName} 태그 없음`} aria-pressed={current === null} className={BUTTON_CLASS} onClick={event => select(event, null)}>
          <span className={`${DOT_CLASS} text-ui-background shadow-[inset_0_0_0_1px_var(--ui-muted)]`}>{current === null && <CheckIcon aria-hidden="true" className="h-[11px] w-[11px]" strokeWidth={3.5} />}</span>
        </button>
        {SECTOR_TAG_COLORS.map(({ name, color }, tag) => (
          <button key={name} type="button" aria-label={`${sectorName} ${name} 태그`} aria-pressed={current === tag} className={BUTTON_CLASS} onClick={event => select(event, tag)}>
            <span className={`${DOT_CLASS} text-ui-white`} style={{ backgroundColor: color }}>{current === tag && <CheckIcon aria-hidden="true" className="h-[11px] w-[11px]" strokeWidth={3.5} />}</span>
          </button>
        ))}
      </div>
      {members.length > 1 && (
        // w-0 min-w-full — 이름이 길어도 팝업 너비를 늘리지 않고 줄을 바꾼다.
        <div className="mt-0.5 flex w-0 min-w-full gap-1 text-[13px] text-[var(--ui-control)]">
          <span aria-hidden="true">└</span>
          <span className="min-w-0 whitespace-normal break-keep">{members.map(({ id, name }, index) => <span key={id}>{index > 0 && ' '}<span className="inline-block"><span className={id === sectorId ? 'font-bold' : undefined}>{name}</span>{index < members.length - 1 && ','}</span></span>)}</span>
        </div>
      )}
    </div>
  )
}
