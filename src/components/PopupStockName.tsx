// 우클릭 창(MAP의 그룹, TREND의 그룹) 목록의 종목명. 누르면 그 종목의 차트로 간다(2026-12-30 사용자 결정).
export default function PopupStockName({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <span className="-mx-1 flex min-w-0 flex-1">
      <button type="button" aria-label={`${name} 차트`} onClick={onOpen} className="min-w-0 max-w-full cursor-pointer truncate rounded border-0 bg-transparent px-1 py-0.5 text-left text-ui-white hover:bg-ui-white/15 focus-visible:outline focus-visible:outline-ui-white">{name}</button>
    </span>
  )
}
