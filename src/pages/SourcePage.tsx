import DocumentPageLayout from '@/components/DocumentPageLayout'
import { INFO_CARDS, INFO_LIST, InfoCard, InfoPageHeading, InfoSection } from '@/components/InfoDocument'

const DATA_SOURCES: { source: string; category: string; items: string[] }[] = [
  { source: '키움증권', category: '국내 시장 데이터', items: ['시세 · 등락률 · 시가총액', '코스피 · 코스닥 지수 · 거래대금', '종목명 · 업종명', '신규 상장 종목', 'NXT 거래 가능 종목'] },
  { source: '토스증권', category: '거래 일정 · 상태', items: ['날짜 · 시간 · 거래 세션 · 휴장일', '거래정지 · 상장폐지 종목'] },
  { source: 'NEXTRADE', category: 'NXT 거래 정보', items: ['NXT 거래 가능 종목 (키움증권 데이터 누락 시 보조)'] },
  { source: '야후파이낸스', category: '해외 시장 데이터', items: ['시세 · 등락률 · 시가총액', '닛케이 225 · S&P 500 지수', '대만 장중 시세 · 장중 대만 가권지수', '미국 선물 · 환율 · 금리 · 원자재 지표', '일본 종목 영문명 · 일본·미국 업종명', '원화 환산 환율(엔 · 대만달러 · 달러)'] },
  { source: '대만증권거래소 · 타이베이거래소', category: '대만 시장 데이터', items: ['종가 · 등락률 · 시가총액', '대만 가권지수', '종목 · 업종 분류'] },
  { source: '중앙은행 · 미국 정부 기관 · 거래소', category: '주요 일정', items: ['미국 연준(Federal Reserve) · 유럽중앙은행(ECB) · 일본은행(Bank of Japan) · 한국은행 회의 일정', '미국 노동통계국(BLS) · 경제분석국(BEA) 지표 발표 일정', '미국 노동통계국(BLS) CPI · PPI · 고용 숫자(전년 대비와 증감은 직접 계산)', '미국 연준 · 유럽중앙은행 · 일본은행 발표문의 금리', '한국은행 경제통계시스템(ECOS) 기준금리', '한국 · 일본 · 대만 · 미국 · 중국 거래소 휴장일'] },
  { source: 'MARKETRY', category: '서비스 분류', items: ['종목 · 그룹 분류'] },
  { source: '내 기준', category: '이용자 설정', items: ['이용자가 직접 만든 분류'] },
]

const PROCESSING_RULES: { title: string; description: string }[] = [
  {
    title: '시각 · 거래 세션',
    description: '시계는 화면 데이터의 기준 시각입니다. 한국·일본은 한국 시간(UTC+9), 대만은 타이베이, 미국은 뉴욕 현지 시간입니다. 한국은 거래일 시간표를 우선 적용하고, 없을 때는 프리마켓 08:00~09:00 · 정규장 09:00~15:40 · 애프터마켓 15:40~다음 개장 직전으로 표시합니다.',
  },
  {
    title: '지도 박스 크기',
    description: '종목·그룹 박스 면적은 시가총액^(비율÷100)으로 계산합니다. 0%는 같은 크기, 50%는 시가총액의 제곱근 비율, 100%는 시가총액 비례입니다.',
  },
  {
    title: '등락률 · 그룹',
    description: '등락률은 선택한 기준(종가·합산·별도)의 기준 가격과 현재 가격으로 계산합니다. 그룹 시가총액은 포함 종목을 합산하며 MARKETRY 분류 또는 이용자의 내 기준을 사용합니다. 시총 가중 등락률은 전일 시가총액이 큰 종목을 더 크게 반영한 평균이고, 동일 가중 등락률은 모든 종목을 똑같이 반영한 평균입니다. 일본 과거 시가총액은 야후의 최신 시가총액을 주가 비율로 환산한 값입니다. 일본·대만·미국의 원화 시가총액은 야후 환율로 환산합니다.',
  },
  {
    title: '캘린더 · 월간 누적',
    description: '날짜별 그룹 등락률은 정규장 종가 기준입니다. 종목은 날마다 전일 시가총액으로 다시 골라 설정한 범위에 드는 것만 계산합니다. 월간 누적은 이 하루 등락률을 그 달의 거래일만큼 이어서 곱한 값이며, 같은 종목을 계속 보유했을 때의 수익률과 다를 수 있습니다.',
  },
]

export default function SourcePage() {
  return (
    <DocumentPageLayout
      title="SOURCE"
      panelDescription="시장 데이터의 출처와 기준입니다."
      heading={(
        <InfoPageHeading
          flushBottom
          title="데이터"
          summary="아래 출처의 정보를 가공해 시장 지도를 보여 줍니다. 오류나 지연이 있을 수 있으며 투자 참고용으로만 제공합니다."
        />
      )}
    >
      <article className="mx-auto max-w-4xl space-y-5">
        <InfoSection number="1" title="출처">
          <div className={INFO_CARDS}>
            {DATA_SOURCES.map(({ source, category, items }) => (
              <InfoCard key={source} title={source} badge={category}>
                <ul className={INFO_LIST}>
                  {items.map(item => <li key={item}>{item}</li>)}
                </ul>
              </InfoCard>
            ))}
          </div>
        </InfoSection>

        <InfoSection number="2" title="표시·가공 기준">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {PROCESSING_RULES.map(({ title, description }, index) => (
              <section key={title} className="border border-ui-border bg-ui-panel p-4">
                <p className="text-xs font-bold text-brand">기준 {index + 1}</p>
                <h3 className="mt-2 text-base font-bold text-ui-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ui-text">{description}</p>
              </section>
            ))}
          </div>
        </InfoSection>
      </article>
    </DocumentPageLayout>
  )
}
