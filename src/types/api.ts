import { z } from 'zod'

const TradingTimeWindowSchema = z.object({ startTime: z.string(), endTime: z.string() })
export const MarketTradingScheduleSchema = z.object({
  date: z.string(),
  status: z.enum(['TRADING_DAY', 'HOLIDAY', 'FAILED']),
  preMarket: TradingTimeWindowSchema.nullable(),
  regularMarket: TradingTimeWindowSchema.nullable(),
  afterMarket: TradingTimeWindowSchema.nullable(),
  nxtOnlyWindows: z.array(TradingTimeWindowSchema),
})
export type MarketTradingSchedule = z.infer<typeof MarketTradingScheduleSchema>

// ─── Enums ───────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 타입 추출 전용, 실제 파싱엔 안 씀
const MarketQuerySchema = z.enum(['KOSPI', 'KOSDAQ', 'ALL_STOCK'])
export type MarketQuery = z.infer<typeof MarketQuerySchema>

export const MarketSchema = z.enum(['KOSPI', 'KOSDAQ'])
export type Market = z.infer<typeof MarketSchema>

// ─── Generic wrappers ─────────────────────────────────────────────────────────

export const snapshotResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    snapshotTime: z.string().nullable(),
    items: z.array(itemSchema),
  })

// ─── Dashboard ───────────────────────────────────────────────────────────────

export const MarketOverviewItemSchema = z.object({
  market: MarketSchema,
  marketStatus: z.string(),
  indexValue: z.number(),
  changeValue: z.number(),
  changeRate: z.number(),
  tradingValue: z.number(),       // 백만 원
  upperLimitCount: z.number(),
  lowerLimitCount: z.number(),
  advancers: z.number(),
  decliners: z.number(),
  unchangedCount: z.number(),
  snapshotTime: z.string(),
})

// ─── Market summary (/summary) ─────────────────────────────────────────

export const MarketSummaryResponseSchema = z.object({
  marketOverviews: snapshotResponseSchema(MarketOverviewItemSchema),
})

// ─── Market map ────────────────────────────────────────────────────────────────

// 시가총액 구간(초대형주/대형주/...) 정의 — 코드 enum이 아니라 GET /map/value-tiers로 조회한다.
// thresholdValue 오름차순 정렬로 내려온다. isExcludedByDefault는 화면 진입 시 필터 토글의 초기값일 뿐,
// 이후 토글 상태는 프론트가 직접 관리한다(백엔드에 다시 물어보지 않음).
export const MarketValueTierItemSchema = z.object({
  id: z.number(),
  label: z.string(),
  thresholdValue: z.number(),
  isExcludedByDefault: z.boolean(),
})
export type MarketValueTierItem = z.infer<typeof MarketValueTierItemSchema>
export const MarketValueTierListResponseSchema = z.array(MarketValueTierItemSchema)

const HeatmapItemSchema = z.object({
  stockCode: z.string(),
  stockName: z.string(),
  // 배정된 약칭 — 없으면 null. 박스 라벨 등 alias를 우선해야 하는 표시는 "alias ?? stockName"으로 계산한다.
  alias: z.string().nullable(),
  currentPrice: z.number(),     // 현재가, 원
  lastPrice: z.number(),        // 전일종가, 원
  // 박스 크기·그룹 순서·가중 평균·시가총액 범위를 정하는 기준 시가총액 — 전일 종가 × 상장 주식 수(원). 장중에 박스가 흔들리지 않게 한다.
  totalMarketValue: z.number(),
  marketValueTier: z.string(),
  changeRate: z.number(),
  snapshotTime: z.string(),
  // 종목 팝업에 보이는 지금 시가총액 — 현재가 × 상장 주식 수. 옛 서버 응답에는 없어서 없으면 기준 시가총액을 쓴다.
  currentMarketValue: z.number().nullish(),
  // 기간 등락률에서만 프론트가 붙인다(서버는 보내지 않는다) — 종목 팝업의 가격 줄 이름. lastPrice는 기준가, currentPrice는 종료일의 종가(장중이면 현재가)다.
  rangeLabels: z.object({ base: z.string(), end: z.string() }).optional(),
  // 미국 예탁증서(ADR)인지 — 미국 지도 트리를 만들 때 프론트가 붙인다(서버는 보내지 않는다).
  isAdr: z.boolean().optional(),
})
export type HeatmapItem = z.infer<typeof HeatmapItemSchema>

export interface HeatmapGroupNode {
  groupId: number
  stableKey?: string | null
  // 일본·미국 MARKETRY 업종의 옛 번호(새 자리로 옮기기 전 번호). 브라우저에 저장된 옛 제외 목록을 옮길 때만 쓴다.
  legacyGroupId?: number | null
  groupName: string
  totalMarketValue: number
  isExcluded: boolean
  children: HeatmapGroupNode[]
  items: HeatmapItem[]
}

const HeatmapGroupNodeSchema: z.ZodType<HeatmapGroupNode> = z.lazy(() =>
  z.object({
    groupId: z.number(),
    stableKey: z.string().uuid().nullish(),
    groupName: z.string(),
    totalMarketValue: z.number(),
    isExcluded: z.boolean(),
    children: z.array(HeatmapGroupNodeSchema),
    items: z.array(HeatmapItemSchema),
  }),
)

// SnapshotResponse<T>를 그대로 안 쓴 이유: marketOverview는 트리 items와 별개인 마켓 전체 단위 값
// 하나라, 여러 엔드포인트가 공유하는 제네릭 래퍼에 이 필드만을 위해 얹을 수 없다(백엔드 HeatmapResponse
// 참고). market이 ALL_STOCK처럼 마켓 여럿을 합친 조회면 단일 지수값이 없어 null.
export const HeatmapResponseSchema = z.object({
  snapshotTime: z.string().nullable(),
  items: z.array(HeatmapGroupNodeSchema),
  marketOverview: MarketOverviewItemSchema.nullable(),
  // 선택한 분류의 갱신 시각: MARKETRY는 올린 업종 정보·종목 배정 수정, 거래소는 종목 정보 동기화.
  taxonomyUpdatedAt: z.string().nullish(),
  afterHoursStart: z.string().nullish(),
  // 연속 5거래일 정지로 이 지도에서 뺀 종목 수 — 설정창 위쪽 종목 수의 분모를 전체 종목 수와 맞추는 데 쓴다. 옛 서버 응답에는 없다.
  suspendedStockCount: z.number().default(0),
})
export type HeatmapResponse = z.infer<typeof HeatmapResponseSchema>

export interface MonthCloseGroup {
  groupId: number
  stableKey?: string | null
  groupName: string
  isExcluded: boolean
  children: MonthCloseGroup[]
  stocks: {
    stockCode: string
    stockName: string
    currentPrices: (number | null)[]
    changeRates: (number | null)[]
    totalMarketValues: (number | null)[]
  }[]
}

const MonthCloseGroupSchema: z.ZodType<MonthCloseGroup> = z.lazy(() =>
  z.object({
    groupId: z.number(),
    stableKey: z.string().uuid().nullish(),
    groupName: z.string(),
    isExcluded: z.boolean(),
    children: z.array(MonthCloseGroupSchema),
    stocks: z.array(z.object({
      stockCode: z.string(),
      stockName: z.string(),
      currentPrices: z.array(z.number().nullable()),
      changeRates: z.array(z.number().nullable()),
      totalMarketValues: z.array(z.number().nullable()),
    })),
  }),
)

export const MonthClosesSchema = z.object({
  days: z.array(z.object({ date: z.string(), snapshotTime: z.string() })),
  groups: z.array(MonthCloseGroupSchema),
})
export type MonthCloses = z.infer<typeof MonthClosesSchema>

// 박스/범례 등락률 컬러 스케일의 기준값 하나(admin이 개별 CRUD하는 단위) — src/utils/heatmapColorScale.ts 참고.
// side는 별도 필드로 두지 않고 thresholdPercent의 부호로 표현한다(음수=하락, 0=기준, 양수=상승).
// id는 서버가 발급 — 로컬에서 막 추가해서 아직 서버에 반영 안 된 행은 id가 없다(생성 응답으로 받기 전까지).
// colorLabel은 백엔드에서 ColorTone enum(RED/ORANGE/...)이라 대문자로 오는데, 프론트 내부(톤 프리셋
// 버튼 이름 비교 등)는 전부 소문자 기준이라 파싱 시점에 소문자로 변환해서 그 차이를 여기서 흡수한다.
export const HeatmapScaleThresholdSchema = z.object({
  id: z.number(),
  thresholdPercent: z.number(),
  color: z.string(),
  colorLabel: z
    .string()
    .nullable()
    .transform(v => v?.toLowerCase() ?? null),
})

// GET /map/scale 응답
export const HeatmapScaleResponseSchema = z.object({
  thresholds: z.array(HeatmapScaleThresholdSchema),
})

// /api/mine/* 응답의 필드명은 group* 이다. /api/map 응답도 같은 groupId/groupName을 쓰지만, 두 응답은 별개 계약이다.
export const GroupItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  parentId: z.number().nullable(),
  depth: z.number(),
  // 업종 제외 여부 — 일본·미국 내 기준 화면만 쓴다(한국은 지도 응답의 값을 쓴다).
  excluded: z.boolean().optional(),
})
export type GroupItem = z.infer<typeof GroupItemSchema>

// GET /mine/stock-groups 응답 (백엔드 StockSectorListItem)
export const StockGroupListItemSchema = z.object({
  stockCode: z.string(),
  market: MarketSchema,
  stockName: z.string(),
  // NXT 거래 가능 종목(키움 nxtEnable=Y)인지.
  nxtEnabled: z.boolean(),
  alias: z.string().nullable(),
  totalMarketValue: z.number().nullable(),
  marketValueTier: z.string().nullable(),
  industryName: z.string().nullable(),
  parentGroupName: z.string().nullable(),
  groupName: z.string().nullable(),
  groupId: z.number().nullable(),
})
export type StockGroupListItem = z.infer<typeof StockGroupListItemSchema>

// GET /map/stock-catalog 응답 (백엔드 StockCatalogItem) — 로그인 없이 읽는 종목 공통 정보. 회원별 분류·별칭은 없다.
export const StockCatalogItemSchema = z.object({
  stockCode: z.string(),
  market: MarketSchema,
  nxtEnabled: z.boolean(),
  industryName: z.string().nullable(),
})

// GET /map/nxt-blocked-stocks 응답 (백엔드 NxtBlockedStock) — NXT에서 거래되다가 투자 유의 지정으로 막힌 종목. 시가총액 큰 순서.
export const NxtBlockedStockSchema = z.object({
  stockCode: z.string(),
  stockName: z.string(),
  orderWarning: z.string(),
})

// PATCH /mine/stock-groups/bulk 응답. failedStockCodes가 비어있으면 전부 반영된 것.
export const BulkAssignResponseSchema = z.object({
  failedStockCodes: z.array(z.string()),
  // 분류에서 빼는 요청(bulk-unassign)은 null이다.
  groupId: z.number().nullable(),
})

// delete-preview API의 blockingStocks 항목 (백엔드 StockSectorItem — 위 StockSectorListItem과는
// 다른 타입이라 market/totalMarketValue/parentSectorName이 없음)
export const StockGroupItemSchema = z.object({
  stockCode: z.string(),
  stockName: z.string(),
  groupName: z.string(),
})

export const GroupDeletePreviewSchema = z.object({
  groupName: z.string(),
  deletable: z.boolean(),
  blockingStocks: z.array(StockGroupItemSchema),
  deletableGroups: z.array(z.string()),
  // 지우면 분류에서 빠질 종목 수(비활성·화면에 없는 종목 포함). 예전 서버 응답에는 없다.
  moveStockCount: z.number().default(0),
  // 삭제할 수 없는 이유 — 보호 업종이거나 하위 업종이 있을 때다.
  blockReason: z.enum(['PROTECTED', 'HAS_SUB_GROUPS', 'HAS_SUB_SECTORS']).nullish().transform(value => (value === 'HAS_SUB_SECTORS' ? 'HAS_SUB_GROUPS' : value ?? null)),
  subGroupNames: z.array(z.string()).default([]),
})
export type GroupDeletePreview = z.infer<typeof GroupDeletePreviewSchema>

// ─── Auth ──────────────────────────────────────────────────────────────────

export const AuthRoleSchema = z.enum(['USER', 'ADMIN'])

// GET /auth/session, POST /auth/refresh 응답 — 비로그인이면 authenticated=false에 나머지는 전부 null.
export const AuthSessionResponseSchema = z.object({
  authenticated: z.boolean(),
  userId: z.number().nullable(),
  email: z.string().nullable(),
  // OAuth 제공자(롤링 배포 중인 구버전 응답과 로컬 세션은 없을 수 있다).
  issuer: z.string().nullish(),
  role: AuthRoleSchema.nullable(),
  // 프로필 닉네임과 사진 버전(없으면 null).
  nickname: z.string().nullish(),
  profileImageVersion: z.number().nullish(),
  // 닉네임을 다시 바꿀 수 있게 되는 시각(epoch 밀리초) — 지금 바꿀 수 있으면 null.
  nicknameChangeableAt: z.number().nullish(),
  // 특별 회원 표시(운영자는 role로 따로 구분한다).
  special: z.boolean().nullish(),
})
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>

// GET/PUT /profile/** 응답 — 사진이 있으면 imageVersion(epoch 밀리초)으로 GET /profile/image?v= 주소를 만든다.
export const ProfileResponseSchema = z.object({
  nickname: z.string().nullable(),
  hasImage: z.boolean(),
  imageVersion: z.number().nullable(),
  nicknameChangeableAt: z.number().nullish(),
})

// GET /profile/nickname/availability 응답 — 다른 사용자가 쓰지 않으면 true(내 닉네임과 같아도 true).
export const NicknameAvailabilityResponseSchema = z.object({
  available: z.boolean(),
})

// GET/PATCH /settings/preferences — 사용자가 바꾼 값만 담는 sparse JSON. 값 형태가 키마다 달라 값 자체는
// 검증하지 않는다.
export const UserPreferencesSchema = z.record(z.string(), z.unknown())
export type UserPreferences = z.infer<typeof UserPreferencesSchema>
