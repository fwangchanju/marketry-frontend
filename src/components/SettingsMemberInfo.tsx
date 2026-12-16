import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { InfoIcon } from '@/components/icons/AppIcons'
import { exchangeNameOf } from '@/utils/markets'

// 설정창 머리의 i 아이콘 — 누르면 비회원·회원이 다른 것(MODE 내 기준, 설정·SECTOR·STOCK 저장)만 표로 보여 준다(2026-12-13 사용자 결정).
// 탭 항목은 비회원도 모두 바꿀 수 있어 넣지 않는다. 창은 설정창 폭 안에 딱 맞게 머리 바로 아래에 띄운다.
// 거래소 MODE 이름은 보고 있는 나라의 설정창 버튼 이름을 그대로 쓴다(한국거래소·야후파이낸스·대만거래소).
export function SettingsMemberInfoButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-settings-member-info-toggle
      aria-label="비회원·회원 차이"
      aria-expanded={open}
      onClick={onToggle}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 transition-colors ${open ? 'text-brand' : 'text-ui-muted hover:text-ui-white'}`}
    >
      <InfoIcon aria-hidden="true" className="h-[18px] w-[18px]" />
    </button>
  )
}

const CHECK = <span className="font-bold text-brand">v</span>
const NONE = <span className="text-ui-muted">–</span>

export function SettingsMemberInfoPopover({ onClose }: { onClose: () => void }) {
  const exchangeName = exchangeNameOf(useLocation().pathname)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (ref.current?.contains(target as Node) || target?.closest('[data-settings-member-info-toggle]')) return
      onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])
  const rows: { group?: string; label: string; guest: boolean }[] = [
    { group: 'MODE', label: 'MARKETRY', guest: true },
    { label: exchangeName, guest: true },
    { label: '내 기준', guest: false },
    { group: '저장', label: '설정', guest: false },
    { label: 'SECTOR · STOCK', guest: false },
  ]
  return (
    <div ref={ref} role="dialog" aria-label="비회원·회원 차이" className="absolute inset-x-2 top-[43px] z-30 rounded-md border border-ui-border bg-ui-surface px-4 py-3 text-ui-white shadow-xl">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-ui-border text-ui-muted">
            <th className="py-1.5 text-left font-semibold">항목</th>
            <th className="w-16 py-1.5 text-center font-semibold">비회원</th>
            <th className="w-16 py-1.5 text-center font-semibold">회원</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => [
            row.group && (
              <tr key={`${row.group}-group`}>
                <td colSpan={3} className="pt-3 pb-1 text-[12px] font-bold text-brand">{row.group}</td>
              </tr>
            ),
            <tr key={row.label} className="border-b border-ui-border/60 last:border-b-0">
              <td className="py-1.5">{row.label}</td>
              <td className="py-1.5 text-center">{row.guest ? CHECK : NONE}</td>
              <td className="py-1.5 text-center">{CHECK}</td>
            </tr>,
          ])}
        </tbody>
      </table>
    </div>
  )
}
