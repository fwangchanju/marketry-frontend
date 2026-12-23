import client from './client'
import { HeatmapScaleResponseSchema, MarketValueTierListResponseSchema, UserPreferencesSchema, type UserPreferences } from '@/types/api'

// 로그인 사용자 본인의 설정(/api/settings/**). 비회원 기본값은 여기서 받지 않는다.
// 색상 스케일 기준값(threshold) 단건 CRUD — heatmap.ts의 공개 기본값(/map/scale)과 달리 로그인 사용자
// 본인 값을 읽고 고친다. 처음엔 전체 배열을 통째로 PUT하는 full-replace 방식이었으나, 삭제 하나만 하려
// 해도 안 건드린 행까지 매번 다 지웠다 다시 만드는 낭비였고, id를 프론트에 내려준 순간 그 id가 다음
// 저장마다 전부 새로 발급돼버려서 "id로 개별 삭제"가 애초에 불안정해져서 폐기함.
export const getUserColorScale = () => client.get('/settings/scale').then(r => HeatmapScaleResponseSchema.parse(r.data))

export const getUserValueTiers = () =>
  client.get('/settings/value-tiers').then(r => MarketValueTierListResponseSchema.parse(r.data))

// 사용자가 바꾼 값만 담는 sparse JSON. 전체 교체(PUT)만 지원 — 부분 patch API는 없다.
export const getUserPreferences = () =>
  client.get('/settings/preferences').then(r => UserPreferencesSchema.parse(r.data))

// 바꾼 값만 보낸다. removedKeys는 지워서 기본값으로 되돌릴 이름이다.
export interface PreferenceChanges { values: UserPreferences; removedKeys: string[] }
export const changeUserPreferences = (changes: PreferenceChanges) => client.patch('/settings/preferences', changes)

// 화면을 닫거나 새로고침하는 순간에 쓰는 저장. 화면이 사라져도 요청이 끊기지 않는다(결과는 알 수 없다).
export const changeUserPreferencesOnLeave = (changes: PreferenceChanges) => {
  void fetch('/api/settings/preferences', { method: 'PATCH', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) }).catch(() => {})
}
