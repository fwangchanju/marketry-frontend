// 그룹 한 칸. stableKey·legacyId는 MARKETRY를 새 자리로 옮긴 뒤에만 온다. excluded는 내 기준 그룹의 제외 여부다.
export type SectorInfo = { id: number; parentId: number | null; name: string; stableKey?: string | null; legacyId?: number | null; excluded?: boolean }

// 종목 하나가 속한 대·중·소분류 이름.
export type Classification = { sector: string | null; industry: string | null; subIndustry: string | null }
