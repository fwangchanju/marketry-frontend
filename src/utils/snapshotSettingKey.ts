import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'

// 일본·미국 화면의 설정 저장 이름을 모드별로 나눈다(시장.모드.항목 규칙, settingsSchema.ts).
// - 내 기준: japan.mine.… 그대로 — 바꾼 값은 임시값이고 설정창의 저장 버튼을 눌러야 계정에 저장된다.
// - MARKETRY: japan.marketry.… — 버튼 없이 이 브라우저에 바로 저장된다(usePageSetting의 browserSaved).
// - 거래소(대만): taiwan.exchange.… — MARKETRY처럼 이 브라우저에 바로 저장된다.
// 앞머리('japan.mine.')에도 그대로 쓸 수 있다(앞머리 + 항목 이름이 저장 이름이 되므로).
export const snapshotSettingKey = (key: string, taxonomy: SnapshotTaxonomy) => (taxonomy === 'MINE' ? key : key.replace(/^(japan|usa|taiwan)\.mine\./, taxonomy === 'KRX' ? '$1.exchange.' : '$1.marketry.'))
