import { POPUP_FRAME_CLASS } from '@/components/popupStyle'
import { useRef } from 'react'
import { useCloseOnOutside } from '@/hooks/useCloseOnOutside'
import { useLocation } from 'react-router-dom'
import { InfoIcon } from '@/components/icons/AppIcons'
import { exchangeNameOf } from '@/utils/markets'

// 설정창 머리의 i 아이콘 — 누르면 비회원·회원이 다른 것(MODE 내 기준, 설정·SECTOR·STOCK 저장)을 표로, 그 아래에 국가별 설정 항목을 보여 준다(2026-12-13·12-25 사용자 결정).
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
  useCloseOnOutside(true, onClose, [ref, '[data-settings-member-info-toggle]'])
  const rows: { group?: string; label: string; guest: boolean }[] = [
    { group: 'MODE', label: 'MARKETRY', guest: true },
    { label: exchangeName, guest: true },
    { label: '내 기준', guest: false },
    { group: '저장', label: '설정창', guest: false },
    { label: 'SECTOR 페이지', guest: false },
    { label: 'STOCK 페이지', guest: false },
  ]
  return (
    <div ref={ref} role="dialog" aria-label="비회원·회원 차이" className={`absolute inset-x-2 top-[43px] z-30 ${POPUP_FRAME_CLASS} px-4 py-3`}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-ui-border text-ui-muted">
            <th className="pt-1.5 pb-3 text-left font-semibold">항목</th>
            <th className="w-16 pt-1.5 pb-3 text-center font-semibold">비회원</th>
            <th className="w-16 pt-1.5 pb-3 text-center font-semibold">회원</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => [
            // 구분선은 묶음 사이에만 두고 위아래를 12px로 맞춘다(2026-12-25 사용자 결정). 항목 줄의 아래 여백 3px에 9px을 더한다. 항목 줄 간격은 25px이다.
            row.group && index > 0 && <tr key={`${row.group}-gap`} aria-hidden="true"><td colSpan={3} className="h-[9px] p-0" /></tr>,
            row.group && (
              <tr key={`${row.group}-group`} className={index > 0 ? 'border-t border-ui-border' : undefined}>
                <td colSpan={3} className="pt-3 pb-1 text-[13px] font-bold text-brand">{row.group}</td>
              </tr>
            ),
            <tr key={row.label}>
              <td className="py-[3px] leading-[19px]">{row.label}</td>
              <td className="py-[3px] text-center leading-[19px]">{row.guest ? CHECK : NONE}</td>
              <td className="py-[3px] text-center leading-[19px]">{CHECK}</td>
            </tr>,
          ])}
        </tbody>
      </table>
      {/* 저장하는 때가 다른 것만 알린다. 기준은 settingsSchema.ts의 settingSaveTiming(2026-12-25 사용자 결정). */}
      <div className="pt-1 pb-3 text-[12px] whitespace-nowrap text-ui-muted">(내 기준의 설정은 저장 버튼을 눌러야 저장됩니다.)</div>
      {/* 국가마다 따로 저장하는 항목(2026-12-25 사용자 결정). 항목이 바뀌면 settingsSchema.ts의 SHARED_ITEMS와 함께 고친다. */}
      <div className="border-t border-ui-border pt-3 text-[13px]">
        <div className="pb-1 text-[13px] font-bold text-brand">국가별 설정</div>
        <div>시가총액 범위 · 그룹 제외 · 그룹 링크</div>
        <div className="pt-1.5 text-[12px] whitespace-nowrap text-ui-muted">(그 외 항목은 국가 간 연동됩니다.)</div>
      </div>
    </div>
  )
}
