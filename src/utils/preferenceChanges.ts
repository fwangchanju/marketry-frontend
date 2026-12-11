// 설정 변경 목록. 값이 undefined면 저장값을 지운다는 뜻이다(null은 값이다).
export type PreferenceEntries = Array<[string, unknown]>

export function toPreferenceChanges(entries: PreferenceEntries): { values: Record<string, unknown>; removedKeys: string[] } {
  const values: Record<string, unknown> = {}
  const removed = new Set<string>()
  for (const [key, value] of entries) {
    if (value === undefined) {
      removed.add(key)
      delete values[key]
    } else {
      values[key] = value
      removed.delete(key)
    }
  }
  return { values, removedKeys: [...removed] }
}

export function applyPreferenceEntries(preferences: Record<string, unknown>, entries: PreferenceEntries): Record<string, unknown> {
  const { values, removedKeys } = toPreferenceChanges(entries)
  const next = { ...preferences, ...values }
  for (const key of removedKeys) delete next[key]
  return next
}

export function preferenceDifference(before: Record<string, unknown>, after: Record<string, unknown>): PreferenceEntries {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map(key => [key, after[key]])
}
