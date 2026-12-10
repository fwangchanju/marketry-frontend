import japanStocks from '@/data/japanStocks.json'
import usaStocks from '@/data/usaStocks.json'
import type { CurrencyUnit } from '@/utils/exchangeRate'
import type { SnapshotMarket } from '@/utils/markets'

type StockSheetDefinition = {
  // 종목의 영어 이름과 시장 분류. 어떤 종목이 있는지는 다른 화면과 같은 목록(useMarketStocks)이 정한다.
  details: readonly { code: string; name: string; englishName?: string; sector: string }[]
  // 시가총액 단위와 원 환산. 환율은 서버에서 받고, 못 받으면 fallbackKrwRate(1단위 당 원)를 쓴다.
  unit: CurrencyUnit & { perEok: number }
  // 시장 분류 열 이름.
  sectorColumnLabel: string
}

// STOCK 표에서 시장마다 다른 값. 종목 파일이 커서 STOCK 화면만 불러온다.
export const SNAPSHOT_STOCK_SHEETS: Readonly<Record<SnapshotMarket, StockSheetDefinition>> = {
  JAPAN: { details: japanStocks, unit: { suffix: 'JPY', perEok: 100_000_000, rateUnit: 100, fallbackKrwRate: 8.2 }, sectorColumnLabel: '야후 분류' },
  USA: { details: usaStocks, unit: { suffix: 'USD', perEok: 100_000_000, rateUnit: 1, fallbackKrwRate: 1320 }, sectorColumnLabel: 'GICS 분류' },
  TAIWAN: { details: [], unit: { suffix: 'TWD', perEok: 100_000_000, rateUnit: 1, fallbackKrwRate: 40 }, sectorColumnLabel: '거래소 업종' },
}
