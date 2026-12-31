import { snapshotCountRange, snapshotCountRangeLabel } from '@/utils/snapshotMarketValue'
import { Fragment, type CSSProperties } from 'react'
import { InfoSection } from '@/components/InfoDocument'
import { EXCHANGE_ACCENT_HEX } from '@/utils/settingDefaults'
import { SECTOR_TAG_COLORS } from '@/utils/sectorTags'
import type { DefaultTagEntry, DefaultTagRow } from '@/utils/defaultTagRows'
import type { TelegramImageValues } from '@/hooks/useTelegramImageSetting'
import { ACCENT_PALETTE } from '@/utils/accentPalette'
import { LoadNote } from '@/components/LoadState'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import NewBadge from '@/components/NewBadge'
// 텔레그램 설정의 MARKETRY 그림도 확정 심볼(투명 배경)을 쓴다(2026-11-16 사용자 결정, 정사각형이라 찌그러지지 않는다).
import MarketFlagIcon from '@/components/MarketFlagIcon'
import type { MarketFlag } from '@/utils/marketFlag'
import marketrySymbol from '@/assets/marketry-symbol-confirmed.png'

const DEPTHS = ['대분류', '중분류', '소분류']
// 묶음은 설정창 탭과 같고, 2026-12-13 사용자 결정으로 "공통 설정"을 각 MODE 칸 맨 위로 올렸다.
// rows는 아래 NAMES의 번호다. 상위 그룹 강조는 그룹 분류, 강조 색상은 공통 설정에 둔다(2026-12-09 색상 탭 정리).
// 종목 구성은 국가별로 따로 두는 시가총액 범위를 국가마다 한 줄씩 적는다(COUNTRIES).
export type DefaultModeProfile = 'marketry' | 'exchange' | 'mine'
const TABS: { label: string; icon: SettingsSectionIconName; rows: number[]; countries?: boolean }[] = [
  { label: '공통 설정', icon: 'experiment', rows: [8, 10] },
  { label: '종목 구성', icon: 'composition', rows: [], countries: true },
  { label: '종목 박스', icon: 'stock-display', rows: [5, 6, 7] },
  { label: '그룹 분류', icon: 'industry', rows: [2, 3, 4, 9] },
]
// 사이트의 국가 순서(한국 → 일본 → 대만 → 미국). 한국은 앞머리 없는 옛 이름이고 다른 국가는 "국가." 앞머리를 붙인다.
const DEFAULT_TIER_COUNTRIES = [
  { prefix: '', label: '시가총액 범위 - 한국 (KRW)' },
  { prefix: 'japan.', label: '시가총액 범위 - 일본' },
  { prefix: 'taiwan.', label: '시가총액 범위 - 대만' },
  { prefix: 'usa.', label: '시가총액 범위 - 미국' },
] as const
const NAMES = ['시가총액 범위', '그룹 제외', '그룹 분류 깊이', '그룹 지표', '지표 표시 단계', '박스 크기', '박스 내 표기', '등락률 소수점', '강조 색상', '상위 그룹 강조', '등락률 색상 켜기']
const METRICS: Record<string, string> = {
  weightedAvgChangeRate: '시총 가중 등락률', simpleAvgChangeRate: '동일 가중 등락률',
  upDownCount: '상승/하락 종목 수', marketValue: '그룹 시가총액 합계',
}
const ACTION_CLASS = 'flex h-[25px] w-[90px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] border-0 px-1.5 text-[13px]/4 font-semibold text-ui-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-35'
// 설정값·현재값 글자는 칸 머리와 맞춰 가운데 정렬한다(2026-12-13 사용자 결정).
const VALUE_CLASS = 'min-h-[25px] min-w-0 text-center rounded-[4px] border border-transparent bg-[var(--ui-control)] px-2 py-1 text-[13px]/4 font-medium'
const LABEL_CLASS = 'flex min-h-[25px] min-w-0 items-center gap-1 px-1 text-[13px]/4 font-medium text-ui-white'

function won(value: number) {
  if (value >= 1e12) return `${(value / 1e12).toLocaleString('ko-KR')}조`
  return `${(value / 1e8).toLocaleString('ko-KR')}억`
}

function ColorValue({ color, fixed = false }: { color: string; fixed?: boolean }) {
  const fixedLabels: Record<string, string> = { '#12b8a6': '청록', [EXCHANGE_ACCENT_HEX]: '하늘', '#6688ff': '선명한 파랑', '#aabaff': '연한 파랑' }
  const label = fixedLabels[color.toLowerCase()] ?? ACCENT_PALETTE.find(option => option.value.toLowerCase() === color.toLowerCase())?.label ?? color
  return <span className="inline-flex h-4 items-center gap-2 leading-4"><span aria-hidden="true" className="h-3.5 w-[8px] shrink-0 border border-ui-white/35 [clip-path:polygon(50%_0,100%_18%,100%_100%,0_100%,0_18%)]" style={{ backgroundColor: color }} />{label}{fixed && ' (고정)'}</span>
}

// 표기는 MAP 설정창과 같다. 한국은 금액(화폐 단위는 국가 이름 옆에 한 번), 다른 국가는 종목 수다.
function range(values: Record<string, unknown>, prefix = '') {
  if (prefix) {
    const { count, skip } = snapshotCountRange(values[`${prefix}tierRangeMinValue`], values[`${prefix}tierRangeMaxValue`])
    return snapshotCountRangeLabel(prefix, count, skip)
  }
  const min = Number(values[`${prefix}tierRangeMinValue`] ?? 0)
  const max = (values[`${prefix}tierRangeMaxValue`] ?? null) as number | null
  if (!min && max == null) return '전체 시가총액'
  if (!min) return `${won(max!)} 미만`
  if (max == null) return `${won(min)} 이상`
  return `${won(max)} 미만 ~ ${won(min)} 이상`
}

function labels(values: TelegramImageValues, profileLabel: string) {
  const p = values.preferences
  const depth = (v: unknown) => profileLabel === '거래소' ? '대분류' : DEPTHS[Number(v)] ?? '-'
  const depthRange = (min: unknown, max: unknown) => {
    const first = depth(min)
    const last = depth(max)
    return first === last ? first : `${first} ~ ${last}`
  }
  const enabled = (key: string, text: string) => p[key] === false ? '끄기' : text
  const stock = ['끄기', '종목명', '등락률', '종목명 + 등락률'][Number(p['stockLabelModeIndex']) || 3] ?? '-'
  const top = `${depth(p['topPickDepth'])} · ${Number(p['topPickCount']) || 2}개`
  const lastDepth = profileLabel === '거래소' ? '대분류' : p['selectedMaxDepth'] == null ? '소분류' : depth(Number(p['selectedMaxDepth']) - 1)
  const metric = p['activeDepthMetric']
  const resolvedMetric = Array.isArray(metric) ? (metric[0] === 0 && metric[1] === 1 ? 'simpleAvgChangeRate' : ['weightedAvgChangeRate', 'simpleAvgChangeRate', 'upDownCount', 'marketValue'][metric[0]] ?? 'simpleAvgChangeRate') : metric === 'avgChangeRate' || metric === null ? 'simpleAvgChangeRate' : String(metric)
  return [
    range(p), '', enabled('sectorLevelEnabled', lastDepth === '대분류' ? '대분류' : `대분류 ~ ${lastDepth}`),
    enabled('depthMetricEnabled', METRICS[resolvedMetric] ?? '-'),
    depthRange(p['depthMetricMinIndex'], p['depthMetricMaxIndex']),
    `${p['boxSizeMarketCapRatio']}%`, enabled('stockLabelEnabled', stock),
    ['정수', '소수 첫째자리', '소수 둘째자리'][Number(p['decimalPlacesIndex'])] ?? '-',
    String(p['strongIndustryColor'] ?? '-'), enabled('topPickEnabled', top),
    p['colorCustomOn'] === true ? '켜기' : '끄기',
  ]
}

// 행 번호 또는 국가별 시가총액 줄("tier:japan.")의 표시 글자.
type RowId = number | `tier:${string}`
function rowText(values: TelegramImageValues, row: RowId, profileLabel: string) {
  return typeof row === 'number' ? labels(values, profileLabel)[row] : range(values.preferences, row.slice('tier:'.length))
}

function SettingValue({ value, index, profileLabel }: { value: TelegramImageValues | null; index: RowId; profileLabel: string }) {
  if (!value) return <>-</>
  if (typeof index !== 'number') return <>{rowText(value, index, profileLabel)}</>
  const items = labels(value, profileLabel)
  // MARKETRY·거래소의 고정 색상도 내 기준과 같은 견본을 붙인다(2026-12-13 사용자 결정).
  if (index === 8 && profileLabel === 'MARKETRY') return <ColorValue color="#12b8a6" fixed />
  if (index === 8 && profileLabel === '거래소') return <ColorValue color={EXCHANGE_ACCENT_HEX} fixed />
  if (index === 8) return <ColorValue color={items[index]} />
  return <>{items[index]}</>
}

function hasDifferentValue(saved: TelegramImageValues | null, current: TelegramImageValues | null, index: RowId, profileLabel: string) {
  if (!saved || !current) return false
  // MARKETRY·거래소의 강조 색상은 고정이라 비교하지 않는다.
  if (index === 8) return profileLabel === '내 기준' && String(saved.preferences['strongIndustryColor'] ?? '').toLowerCase() !== String(current.preferences['strongIndustryColor'] ?? '').toLowerCase()
  return rowText(saved, index, profileLabel) !== rowText(current, index, profileLabel)
}

function ValueRow({ name, index, saved, current, profileLabel }: { name: string; index: RowId; saved: TelegramImageValues | null; current: TelegramImageValues | null; profileLabel: string }) {
  const isDifferent = hasDifferentValue(saved, current, index, profileLabel)
  const fixedColor = index === 8 && profileLabel !== '내 기준'
  return <div className={`grid grid-cols-3 gap-2 border-t border-ui-border/50 py-2`}>
    <span className={`${LABEL_CLASS} whitespace-nowrap justify-center`}>{name}</span>
    <span className={`${VALUE_CLASS} flex items-center justify-center gap-1 text-center text-ui-white`}>
      <span className="min-w-0"><SettingValue value={saved} index={index} profileLabel={profileLabel} /></span>
    </span>
    <span className={`${VALUE_CLASS} flex items-center justify-center gap-1 text-center ${isDifferent ? '!border-brand !bg-[var(--brand-surface)] text-ui-white' : 'text-ui-white'}`}>
      <span className="min-w-0">{isDifferent && <span className="sr-only">설정값과 다름: </span>}{fixedColor ? '-' : <SettingValue value={current} index={index} profileLabel={profileLabel} />}</span>
    </span>
  </div>
}

const COLUMN_HEAD = <div className="grid grid-cols-3 gap-x-2 text-center text-xs font-semibold text-ui-muted"><span>항목</span><span>설정값</span><span>현재값</span></div>

// 불러오기·저장 버튼 줄. 공통 설정 칸도 같은 모양을 쓴다.
export function DefaultActions({ loadState, canSave, isSaved, onLoad, onSave }: { loadState: 'idle' | 'loading' | 'ready' | 'error'; canSave: boolean; isSaved: boolean; onLoad: () => void; onSave: () => void }) {
  return <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ui-border pt-3">
    <button type="button" disabled={loadState === 'loading'} onClick={onLoad} className={`${ACTION_CLASS} bg-ui-control font-medium hover:bg-ui-control-hover focus-visible:outline-brand`}>{loadState === 'loading' ? '불러오는 중' : '불러오기'}</button>
    <button type="button" disabled={loadState !== 'ready' || !canSave} onClick={onSave} className={`${ACTION_CLASS} bg-brand-surface hover:bg-brand-surface-hover focus-visible:outline-brand`}>저장</button>
    {loadState === 'ready' && <span role="status" className="text-xs text-ui-muted">{canSave ? '저장 전' : isSaved ? '저장 완료' : '변경 없음'}</span>}
    {loadState === 'error' && <LoadNote state="error" className="text-xs text-ui-muted" />}
  </div>
}

// MODE와 상관없는 공통 기본값(종목 정보·종목 차트 여는 방식). 설정창 공통 설정 탭의 글자를 그대로 쓴다.
export type CommonDefaultValues = { stockPopupOnHover: boolean; stockChartTrigger: string }
const CHART_TRIGGER_LABELS: Record<string, string> = { rightClick: '우클릭', click: '원 클릭', doubleClick: '더블 클릭' }
const commonRows = (values: CommonDefaultValues | null) => values
  ? [values.stockPopupOnHover ? '마우스 올리기' : '우클릭', CHART_TRIGGER_LABELS[values.stockChartTrigger] ?? '-']
  : ['-', '-']

export function CommonDefaultSettings({ number, saved, current, loadState, isSaved, onLoad, onSave }: { number: string; saved: CommonDefaultValues; current: CommonDefaultValues | null; loadState: 'idle' | 'loading' | 'ready' | 'error'; isSaved: boolean; onLoad: () => void; onSave: () => void }) {
  const savedRows = commonRows(saved)
  const currentRows = commonRows(current)
  const hasChange = current !== null && savedRows.some((value, index) => value !== currentRows[index])
  return <InfoSection number={number} title="공통 설정">
    <div className="mx-auto w-full max-w-[674px] overflow-hidden border border-ui-border bg-ui-panel p-4 text-sm">
      <section aria-label="공통 설정" className="rounded-md border border-ui-border bg-ui-background/50 p-3">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ui-white"><SettingsSectionIcon icon="experiment" className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />공통 설정<span className="h-px flex-1 bg-ui-border" /></h3>
        {COLUMN_HEAD}
        {['종목 정보 여는 방식', '종목 차트 여는 방식'].map((name, index) => {
          const isDifferent = current !== null && savedRows[index] !== currentRows[index]
          return <div key={name} className="grid grid-cols-3 gap-2 border-t border-ui-border/50 py-2">
            <span className={`${LABEL_CLASS} justify-center`}>{name}</span>
            <span className={`${VALUE_CLASS} text-ui-white`}>{savedRows[index]}</span>
            <span className={`${VALUE_CLASS} ${isDifferent ? '!border-brand !bg-[var(--brand-surface)]' : ''} text-ui-white`}>{isDifferent && <span className="sr-only">설정값과 다름: </span>}{currentRows[index]}</span>
          </div>
        })}
      </section>
      <DefaultActions loadState={loadState} canSave={hasChange} isSaved={isSaved} onLoad={onLoad} onSave={onSave} />
    </div>
  </InfoSection>
}

// 태그 칸 — 그룹 분류 아래에 나라별로 저장값·현재값을 같은 색끼리 모아 보여 준다(2026-12-13 사용자 결정).
// 그룹 이름 앞의 색 점은 지도의 태그 색과 같다.
function TagChips({ entries, state }: { entries: DefaultTagEntry[]; state: DefaultTagRow['namesState'] }) {
  if (state === 'loading') return <LoadNote state="loading" className="text-ui-muted" />
  if (state === 'error') return <LoadNote state="error" className="text-ui-muted" />
  if (entries.length === 0) return <span className="text-ui-muted">없음</span>
  return <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
    {entries.map(entry => <span key={entry.key} className="inline-flex items-center gap-1 whitespace-nowrap">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: SECTOR_TAG_COLORS[entry.tag].color }} />
      {entry.name}
    </span>)}
  </span>
}

function TagRow({ row }: { row: DefaultTagRow }) {
  return <div className="grid grid-cols-3 gap-2 border-t border-ui-border/50 py-2">
    <span className={`${LABEL_CLASS} justify-center whitespace-nowrap`}>{row.label}</span>
    <span className={`${VALUE_CLASS} flex items-center justify-center text-ui-white`}><TagChips entries={row.saved} state={row.namesState} /></span>
    <span className={`${VALUE_CLASS} flex items-center justify-center ${row.changed ? '!border-brand !bg-[var(--brand-surface)]' : ''} text-ui-white`}>
      {row.current === null ? '-' : <><span className="sr-only">{row.changed ? '설정값과 다름: ' : ''}</span><TagChips entries={row.current} state={row.namesState} /></>}
    </span>
  </div>
}

function TagSection({ rows }: { rows: DefaultTagRow[] }) {
  return <section aria-label="링크" className="rounded-md border border-ui-border bg-ui-background/50 p-3">
    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ui-white">
      <SettingsSectionIcon icon="colors" className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      링크
      {/* 링크 칸 NEW는 한 달 동안만(2026-12-30 사용자 결정). */}
      <NewBadge lastDay="2027-01-23" />
      <span className="h-px flex-1 bg-ui-border" />
    </h3>
    {COLUMN_HEAD}
    {rows.map(row => <TagRow key={row.market} row={row} />)}
  </section>
}

export default function TelegramImageSettings({
  id,
  number,
  title,
  profileLabel,
  sources,
  saved,
  current,
  loadState,
  isSaved,
  onLoad,
  onSave,
  tagRows,
}: {
  id?: string
  number: string
  title: string
  profileLabel: 'MARKETRY' | '거래소' | '내 기준'
  // 거래소 MODE는 국가마다 분류 출처가 다르다(한국거래소·야후파이낸스·대만거래소). 칸 맨 위에 국가별로 적는다.
  sources?: readonly (readonly [MarketFlag, string])[]
  // 지도 태그 기본값 — MARKETRY·거래소 칸에만 있다(내 기준은 각자 만든 그룹이라 제외).
  tagRows?: DefaultTagRow[]
  saved: TelegramImageValues | null
  current: TelegramImageValues | null
  loadState: 'idle' | 'loading' | 'ready' | 'error'
  isSaved: boolean
  onLoad: () => void
  onSave: () => void
}) {
  // 내 기준만 강조 색상을 고를 수 있고 등락률 색상 켜기가 있다. MARKETRY·거래소의 강조 색상은 고정이다.
  const rowsOf = (rows: number[]) => rows.filter(row => row !== 10 || profileLabel === '내 기준')
  const allRows: RowId[] = [
    ...DEFAULT_TIER_COUNTRIES.map(country => `tier:${country.prefix}` as const),
    ...TABS.flatMap(tab => rowsOf(tab.rows)),
  ]
  const hasChange = (saved !== null && current !== null && allRows.some(index => hasDifferentValue(saved, current, index, profileLabel))) || (tagRows?.some(row => row.changed) ?? false)
  // 내 기준 머리 아이콘은 연필 대신 그 칸의 강조 색(내 기준이 고른 색)을 채운 동그라미에 "내"를 넣는다(2026-12-13 사용자 결정).
  const mineAccent = String(saved?.preferences.strongIndustryColor ?? current?.preferences.strongIndustryColor ?? '#fff59d')
  // MODE별 강조 색(2026-12-13 사용자 결정): MARKETRY 청록, 거래소 하늘, 내 기준이 고른 색.
  // 이 칸 안(space-y-3)에서만 --brand 계열을 바꿔 항목 아이콘과, 설정값과 다른 현재값의 테두리·바탕에 쓴다.
  // 저장 버튼은 MODE와 상관없는 공통 청록을 유지하도록 이 범위 밖에 둔다.
  const modeAccent = profileLabel === '거래소'
    ? { '--brand': 'var(--exchange-accent)', '--brand-surface': 'var(--exchange-surface)' }
    : profileLabel === '내 기준'
      ? { '--brand': mineAccent, '--brand-surface': `color-mix(in srgb, ${mineAccent} 60%, #0a0a0a)` }
      : undefined
  return <InfoSection id={id} number={number} title={title}>
    <div className="mx-auto w-full max-w-[674px] overflow-hidden border border-ui-border bg-ui-panel p-4 text-sm">
      <div className="space-y-3" style={modeAccent as CSSProperties | undefined}>
        {/* 칸 제목은 MODE 1~3이고, 첫 상자는 세 MODE 모두 같은 높이·글자 크기·색의 한 줄이다(2026-12-13 사용자 결정).
            MARKETRY는 로고와 이름, 거래소는 국기와 그 국가의 분류 출처, 내 기준은 강조 색 동그라미에 "내"와 이름을 적는다. */}
        <section aria-label={profileLabel} className="rounded-md border border-ui-border bg-ui-background/50 px-3 py-2">
          <h3 className="flex min-h-10 flex-wrap items-center gap-x-5 gap-y-1 text-lg font-semibold text-ui-white">
            {sources
              ? sources.map(([country, source]) => <span key={country} className="inline-flex items-center gap-2 whitespace-nowrap"><MarketFlagIcon flag={country} className="!h-5" />{source}</span>)
              : <>{profileLabel === 'MARKETRY'
                ? <img src={marketrySymbol} alt="" aria-hidden="true" className="-my-1 mr-[-12px] h-10 w-10 shrink-0 object-contain" />
                : <span aria-hidden="true" className="-my-1 mr-[-12px] inline-flex h-10 w-10 shrink-0 items-center justify-center"><span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[15px] font-bold leading-none text-ui-background" style={{ backgroundColor: mineAccent }}>내</span></span>}{profileLabel}</>}
          </h3>
        </section>
        {TABS.map(tab => {
          return <Fragment key={tab.label}>
            <section aria-label={tab.label} className="rounded-md border border-ui-border bg-ui-background/50 p-3">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ui-white"><SettingsSectionIcon icon={tab.icon} className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />{tab.label}<span className="h-px flex-1 bg-ui-border" /></h3>
              {COLUMN_HEAD}
              {tab.countries && <>
                {/* 국가별 범위는 한 줄에 "시가총액 범위 - 한국 (KRW)"·"시가총액 범위 - 일본"처럼 적는다(2026-12-13, 2026-12-25 사용자 결정). */}
                {DEFAULT_TIER_COUNTRIES.map(country => <ValueRow key={country.label} name={country.label} index={`tier:${country.prefix}`} saved={saved} current={current} profileLabel={profileLabel} />)}
              </>}
              {rowsOf(tab.rows).map(index => <ValueRow key={NAMES[index]} name={NAMES[index]} index={index} saved={saved} current={current} profileLabel={profileLabel} />)}
            </section>
            {/* 태그 칸은 그룹 분류 바로 아래에 둔다(MARKETRY·거래소만). */}
            {tab.label === '그룹 분류' && tagRows && <TagSection rows={tagRows} />}
          </Fragment>
        })}
      </div>
      <DefaultActions loadState={loadState} canSave={hasChange} isSaved={isSaved} onLoad={onLoad} onSave={onSave} />
    </div>
  </InfoSection>
}
