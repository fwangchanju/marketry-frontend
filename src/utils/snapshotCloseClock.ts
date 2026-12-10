// 하루에 시세가 여러 개인 스냅샷 시장의 종가 줄 시각(현지 시각 HH:mm) — 미국은 프리마켓·정규장·애프터마켓 5분 시세가 있고 16:00 줄이 그날 종가다(2026-11-27).
// 일본은 하루의 마지막 줄이 종가라 따로 정하지 않는다(null). 날짜를 고르거나 텔레그램 종가 지도를 그릴 때 이 줄을 쓴다.
// 화면 모듈(snapshotMarkets)과 달력이 같이 쓰므로 순환 참조가 없게 별도 파일로 둔다.
export const SNAPSHOT_CLOSE_CLOCK = { JAPAN: null, USA: '16:00', TAIWAN: null } as const
