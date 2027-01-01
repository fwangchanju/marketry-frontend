export const MOBILE_BALANCED_BOX_SIZE_RATIO = 60

// 이전 설정에서 균형으로 저장된 50·65·70·75는 새 균형값 60으로 읽는다.
export function normalizeMobileBoxSizeRatio(ratio: number): number {
  return ratio === 50 || ratio === 65 || ratio === 70 || ratio === 75 ? MOBILE_BALANCED_BOX_SIZE_RATIO : ratio
}
