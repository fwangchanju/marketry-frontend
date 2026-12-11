import { InfoSection } from '@/components/InfoDocument'
import { EXCHANGE_ACCENT_HEX } from '@/utils/settingDefaults'
import type { TelegramImageValues } from '@/hooks/useTelegramImageSetting'
import { ACCENT_PALETTE } from '@/utils/accentPalette'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
// 텔레그램 설정의 MARKETRY 그림도 확정 심볼(투명 배경)을 쓴다(2026-11-16 사용자 결정, 정사각형이라 찌그러지지 않는다).
import marketrySymbol from '@/assets/marketry-symbol-confirmed.png'
import krxLogo from '@/assets/krx-logo.png'

const DEPTHS = ['대분류', '중분류', '소분류']
// 설정창 탭과 같은 묶음 — rows는 아래 names의 번호다. 상위 그룹 강조는 그룹 분류, 강조 색상은 공통 설정에 둔다(2026-12-09 색상 탭 정리).
const TABS: { label: string; icon: SettingsSectionIconName; rows: number[] }[] = [
  { label: '종목 구성', icon: 'composition', rows: [0] },
  { label: '그룹 분류', icon: 'industry', rows: [2, 3, 4, 9] },
  { label: '종목 박스', icon: 'stock-display', rows: [5, 6, 7] },
  { label: '공통 설정', icon: 'experiment', rows: [8] },
]
const METRICS: Record<string, string> = {
  weightedAvgChangeRate: '시총 가중 등락률', simpleAvgChangeRate: '동일 가중 등락률',
  upDownCount: '상승/하락 종목 수', marketValue: '그룹 시가총액 합계',
}
const ACTION_CLASS = 'flex h-[25px] w-[90px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] border-0 px-1.5 text-[13px]/4 font-semibold text-ui-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-35'
const VALUE_CLASS = 'min-h-[25px] min-w-0 rounded-[4px] border border-transparent bg-[var(--ui-control)] px-2 py-1 text-[13px]/4 font-medium'
const LABEL_CLASS = 'flex min-h-[25px] min-w-0 items-center gap-1 px-1 text-[13px]/4 font-medium text-ui-white'

function won(value: number) {
  if (value >= 1e12) return `${(value / 1e12).toLocaleString('ko-KR')}조`
  return `${(value / 1e8).toLocaleString('ko-KR')}억`
}

function ColorValue({ color }: { color: string }) {
  const fixedLabels: Record<string, string> = { '#12b8a6': '청록', [EXCHANGE_ACCENT_HEX]: '하늘', '#6688ff': '선명한 파랑', '#aabaff': '연한 파랑' }
  const label = fixedLabels[color.toLowerCase()] ?? ACCENT_PALETTE.find(option => option.value.toLowerCase() === color.toLowerCase())?.label ?? color
  return <span className="inline-flex h-4 items-center gap-2 leading-4"><span aria-hidden="true" className="h-3.5 w-[8px] shrink-0 border border-ui-white/35 [clip-path:polygon(50%_0,100%_18%,100%_100%,0_100%,0_18%)]" style={{ backgroundColor: color }} />{label}</span>
}

function range(values: Record<string, unknown>) {
  const min = Number(values['tierRangeMinValue'] ?? 0)
  const max = values['tierRangeMaxValue'] as number | null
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
  ]
}

function SettingValue({ value, index, profileLabel }: { value: TelegramImageValues | null; index: number; profileLabel: string }) {
  if (!value) return <>-</>
  const items = labels(value, profileLabel)
  if (index === 8 && profileLabel === 'MARKETRY') return <>청록 (고정)</>
  if (index === 8 && profileLabel === '거래소') return <>하늘 (고정)</>
  if (index === 8) return <ColorValue color={items[index]} />
  return <>{items[index]}</>
}

function hasDifferentValue(saved: TelegramImageValues | null, current: TelegramImageValues | null, index: number, profileLabel: string) {
  if (!saved || !current) return false
  if (index === 8) return String(saved.preferences['strongIndustryColor'] ?? '').toLowerCase() !== String(current.preferences['strongIndustryColor'] ?? '').toLowerCase()
  return labels(saved, profileLabel)[index] !== labels(current, profileLabel)[index]
}

export default function TelegramImageSettings({
  number,
  title,
  profileLabel,
  saved,
  current,
  loadState,
  isSaved,
  onLoad,
  onSave,
}: {
  number: string
  title: string
  profileLabel: string
  saved: TelegramImageValues | null
  current: TelegramImageValues | null
  loadState: 'idle' | 'loading' | 'ready' | 'error'
  isSaved: boolean
  onLoad: () => void
  onSave: () => void
}) {
  const names = ['시가총액 범위', '그룹 제외', '그룹 분류 깊이', '그룹 지표', '지표 표시 단계', '박스 크기', '박스 내 표기', '등락률 소수점', '강조 색상', '상위 그룹 강조']
  const hasChange = saved !== null && current !== null && [0, 2, 3, 4, 5, 6, 7, 9].some(index => hasDifferentValue(saved, current, index, profileLabel))
  return <InfoSection number={number} title={title}>
    <div className="mx-auto w-full max-w-[674px] overflow-hidden border border-ui-border bg-ui-panel p-4 text-sm">
      <div className="space-y-3">
        <section aria-label={profileLabel} className="rounded-md border border-ui-border bg-ui-background/50 px-3 py-2">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-ui-white"><img src={profileLabel === '거래소' ? krxLogo : marketrySymbol} alt="" aria-hidden="true" className="h-10 w-10 shrink-0 object-contain" style={profileLabel === '거래소' ? { clipPath: 'circle(44.7% at 53% 50.4%)' } : undefined} />{profileLabel}</h3>
        </section>
        {TABS.map(tab => {
          return <section key={tab.label} aria-label={tab.label} className="rounded-md border border-ui-border bg-ui-background/50 p-3">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ui-white"><SettingsSectionIcon icon={tab.icon} className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />{tab.label}<span className="h-px flex-1 bg-ui-border" /></h3>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.5fr)] gap-x-2 text-center text-xs font-semibold text-ui-muted"><span>항목</span><span>설정값</span><span>현재값</span></div>
            {tab.rows.map(index => {
              const name = names[index]
              const isDifferent = hasDifferentValue(saved, current, index, profileLabel)
              return <div key={name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.5fr)] gap-2 border-t border-ui-border/50 py-2">
                <span className={LABEL_CLASS}>{name}</span>
                <span className={`${VALUE_CLASS} flex items-center justify-between gap-1 text-ui-white`}>
                  <span className="min-w-0"><SettingValue value={saved} index={index} profileLabel={profileLabel} /></span>
                </span>
                <span className={`${VALUE_CLASS} flex items-center justify-between gap-1 ${isDifferent ? '!border-brand !bg-[var(--brand-surface)] text-ui-white' : 'text-ui-white'}`}>
                  <span className="min-w-0">{isDifferent && <span className="sr-only">설정값과 다름: </span>}{index === 8 && (profileLabel === 'MARKETRY' || profileLabel === '거래소') ? '-' : <SettingValue value={current} index={index} profileLabel={profileLabel} />}</span>
                </span>
              </div>
            })}
          </section>
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ui-border pt-3">
        <button type="button" disabled={loadState === 'loading'} onClick={onLoad} className={`${ACTION_CLASS} bg-ui-control font-medium hover:bg-ui-control-hover focus-visible:outline-brand`}>{loadState === 'loading' ? '불러오는 중' : '불러오기'}</button>
        <button type="button" disabled={loadState !== 'ready' || !hasChange} onClick={onSave} className={`${ACTION_CLASS} bg-brand-surface hover:bg-brand-surface-hover focus-visible:outline-brand`}>저장</button>
        {loadState === 'ready' && <span role="status" className="text-xs text-ui-muted">{hasChange ? '저장 전' : isSaved ? '저장 완료' : '변경 없음'}</span>}
      </div>
    </div>
  </InfoSection>
}
