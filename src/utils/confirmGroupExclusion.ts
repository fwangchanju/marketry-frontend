import { appConfirm } from '@/utils/appDialogBus'

// 지도·그래프의 우클릭 창에서 그룹을 뺄 때 묻는 확인 창.
export const confirmGroupExclusion = (name: string) => appConfirm(`[${name}]\n지도에서 제외하시겠습니까?`, { title: '그룹 제외' })
