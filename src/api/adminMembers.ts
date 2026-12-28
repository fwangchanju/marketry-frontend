import { z } from 'zod'
import client from './client'

const MemberPageSchema = z.object({
  items: z.array(z.object({
    id: z.number(),
    issuer: z.string().nullable(),
    email: z.string().nullable(),
    nickname: z.string().nullable(),
    role: z.enum(['USER', 'ADMIN']),
    special: z.boolean(),
    createdAt: z.string(),
    lastAccessAt: z.string().nullable(),
    // 최근 30일 중 접속한 날 수 — 서버가 아직 주지 않는 동안은 비어 있다.
    accessDays: z.number().nullable().optional(),
  })),
  total: z.number(),
  accessTrackingAvailable: z.boolean(),
})

export function getAdminMembers(params: { query: string; role: string; issuer: string; sort: string; order: string; page: number }, signal?: AbortSignal) {
  return client.get('/admin/members', { params, signal }).then(response => MemberPageSchema.parse(response.data))
}

export function setMembersSpecial(userIds: number[], special: boolean) {
  return client
    .patch('/admin/members/special', { userIds, special })
    .then(response => z.object({ changed: z.number() }).parse(response.data))
}

export function resetMembersNickname(userIds: number[]) {
  return client
    .patch('/admin/members/nickname-reset', { userIds })
    .then(response => z.object({ reset: z.number() }).parse(response.data))
}

const DailyAccessSchema = z.array(z.object({ date: z.string(), members: z.number() }))

// 최근 N일(오늘 포함)의 일별 접속 회원 수 — 접속한 사람이 없는 날도 0명으로 채워 받는다.
export function getAdminDailyAccess(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/access-daily', { params: { days }, signal }).then(response => DailyAccessSchema.parse(response.data))
}

const SignupDailySchema = z.array(z.object({ date: z.string(), joined: z.number(), total: z.number() }))

// 최근 N일(오늘 포함)의 일별 신규 가입 수와 누적 회원 수 — 가입 시각으로 세므로 과거부터 채워져 있다.
export function getAdminSignups(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/signups', { params: { days }, signal }).then(response => SignupDailySchema.parse(response.data))
}

const VisitorDailySchema = z.array(z.object({ date: z.string(), visitors: z.number(), joined: z.number(), conversionRate: z.number().nullable() }))

// 최근 N일(오늘 포함)의 일별 비회원 방문자 수와 신규 가입 수 — 방문자를 세기 시작하기 전의 날은 0명으로 온다.
export function getAdminVisitors(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/visitors', { params: { days }, signal }).then(response => VisitorDailySchema.parse(response.data))
}

const VisitorSourceSchema = z.array(z.object({ source: z.enum(['NAVER', 'GOOGLE', 'DIRECT', 'ADMIN_AI', 'OTHER']), visitors: z.number() }))

const BotVisitSchema = z.object({
  byName: z.array(z.object({ name: z.string(), visits: z.number() })),
  // headless는 그날 화면 없는 브라우저 횟수다(visits에 포함). 서버가 아직 안 보내면 0으로 본다.
  byDay: z.array(z.object({ date: z.string(), visits: z.number(), headless: z.number().default(0) })),
  // 날짜·로봇 이름별 합(2026-12-06). 서버가 아직 안 보내면 빈 목록으로 본다.
  byDayName: z.array(z.object({ date: z.string(), name: z.string(), visits: z.number() })).default([]),
})

// 최근 N일(오늘 포함)의 검색 로봇 방문 — 이름별 합과 날짜별 합. 사람 방문과 따로 센 값이다.
export function getAdminBotVisits(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/bot-visits', { params: { days }, signal }).then(response => BotVisitSchema.parse(response.data))
}

// 최근 N일(오늘 포함)의 비회원 방문을 유입 경로별로 센 값 — 네 경로가 모두 오고, 경로를 기록하기 전의 방문은 빠진다.
export function getAdminVisitorSources(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/visitor-sources', { params: { days }, signal }).then(response => VisitorSourceSchema.parse(response.data))
}

const VisitorDeviceSchema = z.array(z.object({ device: z.enum(['PC', 'MOBILE']), visitors: z.number() }))

// 최근 N일(오늘 포함)의 비회원 방문을 PC·MOBILE로 센 값 — 두 종류가 모두 오고, 기기를 기록하기 전(2026-12-04)의 방문은 빠진다.
export function getAdminVisitorDevices(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/visitor-devices', { params: { days }, signal }).then(response => VisitorDeviceSchema.parse(response.data))
}

const VisitorHourSchema = z.array(z.object({ hour: z.number(), visitors: z.number() }))

// 최근 N일(오늘 포함)의 비회원 방문을 그날 처음 들어온 시각(0~23시)으로 센 값 — 24개가 모두 오고, 시각을 기록하기 전의 방문은 빠진다.
export function getAdminVisitorHours(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/visitor-hours', { params: { days }, signal }).then(response => VisitorHourSchema.parse(response.data))
}

const AccessFrequencySchema = z.array(z.object({ label: z.string(), members: z.number() }))

// 최근 30일 중 접속한 날 수 구간별 회원 수.
export function getAdminAccessFrequency(signal?: AbortSignal) {
  return client.get('/admin/members/access-frequency', { signal }).then(response => AccessFrequencySchema.parse(response.data))
}

const LoginFunnelSchema = z.object({
  opens: z.number(),
  starts: z.number(),
  successes: z.number(),
  cancels: z.number(),
  failures: z.number(),
  byProvider: z.array(z.object({ provider: z.string(), starts: z.number(), successes: z.number(), cancels: z.number(), failures: z.number() })),
})

// 최근 N일(오늘 포함)의 로그인 단계별 횟수 — 창 열림·시작·성공·취소·실패(2026-12-17부터 쌓임).
export function getAdminLoginFunnel(days: number, signal?: AbortSignal) {
  return client.get('/admin/members/login-funnel', { params: { days }, signal }).then(response => LoginFunnelSchema.parse(response.data))
}
