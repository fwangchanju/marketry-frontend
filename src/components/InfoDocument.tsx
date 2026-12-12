import type { ReactNode } from 'react'

export function InfoPageHeading({ title, summary, effectiveDate, actions, flushBottom = false }: { title: string; summary: string; effectiveDate?: string; actions?: ReactNode; flushBottom?: boolean }) {
  return (
    <header className={`${flushBottom ? 'mb-0' : 'mb-7'} border-b border-ui-border pb-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex min-w-0 items-center gap-2 text-2xl font-bold text-ui-white">
          <span aria-hidden="true" className="h-7 w-1 shrink-0 rounded-sm bg-brand" />
          {title}
        </h1>
        {(effectiveDate || actions) && <div className="flex shrink-0 items-center gap-2">
          {actions}
          {effectiveDate && <p className="inline-flex shrink-0 whitespace-nowrap border border-ui-border bg-ui-panel px-2 py-1 text-xs text-ui-muted tabular-nums">시행일 {effectiveDate}</p>}
        </div>}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ui-text">{summary}</p>
    </header>
  )
}

export function InfoSection({ id, number, title, children }: { id?: string; number?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 border-b border-ui-border pb-5 last:border-b-0">
      {title && <h2 className="flex items-center gap-2 text-lg font-bold text-ui-white">
        {number && <span aria-hidden="true" className="inline-flex h-6 min-w-6 items-center justify-center bg-brand-surface px-1.5 text-xs font-bold text-brand">{number}</span>}
        {!number && <span className="h-4 w-1 shrink-0 rounded-sm bg-brand" />}
        {title}
      </h2>}
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-ui-text">{children}</div>
    </section>
  )
}

export function InfoCallout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="border-l-2 border-brand bg-ui-panel px-4 py-3">
      <h3 className="text-sm font-bold text-ui-white">{title}</h3>
      <div className="mt-1 text-sm leading-relaxed text-ui-text">{children}</div>
    </aside>
  )
}

// 이름과 내용이 짝인 정보 — 데이터 페이지 출처 카드와 같은 모양(청록 막대 제목 + 본문, 2열 카드)이다(2026-12-13 사용자 결정).
// badge를 주면 제목 오른쪽에 분류 배지를 붙인다. 여러 개는 INFO_CARDS 격자로 감싼다.
export function InfoCard({ title, badge, children }: { title: string; badge?: string; children: ReactNode }) {
  return (
    <section className="border border-ui-border bg-ui-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-ui-white">
          <span aria-hidden="true" className="h-4 w-1 rounded-sm bg-brand" />
          {title}
        </h3>
        {badge && <span className="border border-ui-border px-2 py-1 text-xs text-ui-muted">{badge}</span>}
      </div>
      <div className="mt-3 text-sm leading-relaxed text-ui-text">{children}</div>
    </section>
  )
}

// 문의 이메일 — 이용약관·개인정보처리방침·문의 세 페이지가 같은 버튼을 쓴다. 누르면 메일 앱이 열린다(2026-12-13 사용자 결정).
export const CONTACT_EMAIL = 'marketry2026@gmail.com'

export function InfoEmailButton() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex border-0 bg-brand-surface px-3 py-2 text-sm font-bold text-ui-white hover:bg-brand-surface-hover focus-visible:bg-brand-surface-hover">
      {CONTACT_EMAIL}
    </a>
  )
}

export const INFO_LIST = 'list-disc space-y-1 pl-5 text-sm leading-relaxed text-ui-text'
export const INFO_CARDS = 'grid grid-cols-1 gap-3 md:grid-cols-2'
