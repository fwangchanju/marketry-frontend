import SettingsSectionIcon from '@/components/SettingsSectionIcon'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { CalendarIcon } from '@/components/icons/AppIcons'
import KindBadge, { type BadgeKind } from '@/components/KindBadge'
import { SessionDot } from '@/components/SessionGuideTable'

// 그룹·종목 창(우클릭·길게 누르기)의 공통 구도 — MAP·CALENDAR·TREND와 PC·MOBILE이 같다(2026-12-31 사용자 결정).
// 위에서부터 이름과 배지, 큰 등락률, 날짜와 세션, 숫자 줄이다. 오른쪽 버튼은 이름 윗선부터 등락률 아랫선까지의 높이다.
// MOBILE은 루트 글자 크기가 80%라 크기를 모두 px로 적는다.

export interface PopupSession {
  label: string
  color: string
}

export function PopupIconButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="mt-[2.5px] flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[9px] border border-[var(--ui-popup-border)] bg-ui-selection p-0 text-ui-surface outline-none transition-colors hover:bg-ui-selection-hover [&>svg]:h-[23px] [&>svg]:w-[23px]" {...props} />
}

// rateNote는 등락률 오른쪽에 작게 적는 계산 기준이다(CALENDAR·TREND의 시총 가중·동일 가중, 2027-01-01 사용자 결정).
export function PopupTitle({ kind, name, rate, rateColor, rateNote }: { kind: BadgeKind; name: string; rate: string | null; rateColor: string | undefined; rateNote?: string }) {
  return (
    <div className="min-w-0 flex-1 whitespace-nowrap font-bold">
      <div className="flex items-center gap-[6px] text-[16px] leading-[22px]">
        <span className="min-w-0 truncate">{name}</span>
        {/* 한글 글자는 줄 가운데보다 조금 위에 그려져, 배지를 그만큼 올려 가운데를 맞춘다. */}
        <KindBadge kind={kind} className="relative -top-px" />
      </div>
      {rate !== null && <div className="text-[22px] leading-[28px] tabular-nums" style={{ color: rateColor }}>{rate}{rateNote && <span className="ml-[6px] text-[12px] font-normal text-ui-muted">{rateNote}</span>}</div>}
    </div>
  )
}

export function PopupHead({ children, ...title }: Parameters<typeof PopupTitle>[0] & { children?: ReactNode }) {
  return <div className="flex items-start gap-[12px]"><PopupTitle {...title} />{children}</div>
}

// 날짜와 세션 — 툴바와 같은 순서와 모양이다.
export function PopupDate({ date, session }: { date?: string; session?: PopupSession }) {
  return (
    <span className="inline-flex items-center gap-[7px]">
      {date && <span className="inline-flex items-center gap-[4px]"><CalendarIcon className="h-[12px] w-[12px] shrink-0" aria-hidden />{date}</span>}
      {session && <span className="inline-flex items-center"><SessionDot color={session.color} />{session.label}</span>}
    </span>
  )
}

export function PopupNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex justify-between gap-[16px] whitespace-nowrap text-[12px] leading-[18px] tabular-nums text-ui-muted ${className}`}>{children}</div>
}

const COUNT_PATTERN = /([▲▼■])\s*([\d,]+)/g

// "이름: 값" 한 줄씩. 이름은 왼쪽, 값은 오른쪽 끝이다. 등락 종목은 개수에 색을 넣는다.
export function PopupRows({ rows, inkOf, className = '' }: { rows: readonly string[]; inkOf: (value: number) => string | undefined; className?: string }) {
  return (
    <div className={`tabular-nums ${className}`}>
      {rows.map(row => {
        const at = row.indexOf(': ')
        const value = row.slice(at + 2)
        const counts = [...value.matchAll(COUNT_PATTERN)]
        return (
          <div key={row} className="flex justify-between gap-[6px] whitespace-nowrap">
            <span className="text-ui-muted">{row.slice(0, at)}</span>
            {counts.length === 0 ? <span>{value}</span> : (
              <span className="flex gap-[5px]">
                {counts.map(([, mark, count]) => mark === '■'
                  ? <span key={mark}><span className="text-ui-muted">{mark}</span>{count}</span>
                  : <span key={mark} className="font-bold" style={{ color: inkOf(mark === '▲' ? 1 : -1) }}>{mark}{count}</span>)}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

// 그룹 지도로 들어가기 — 왼쪽 메뉴의 MAP과 같은 아이콘을 PC와 MOBILE이 같이 쓴다(2027-01-01 사용자 결정).
export function EnterGroupIcon() {
  return <SettingsSectionIcon icon="composition" viewBox="2 2 20 20" strokeWidth={1.7} />
}
