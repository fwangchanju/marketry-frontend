export type MetricPage = 'SUMMARY' | 'COMPARE' | 'MAP' | 'GRAPH' | 'SECTOR' | 'STOCK' | 'CHART' | 'CALENDAR' | 'TREND'
export type MetricType = 'PAGE_LOAD' | 'CLIENT_ERROR' | 'MAP_MOBILE_CAPTURE' | 'PC_CAPTURE'

export function metricPageFromPath(pathname: string): MetricPage | null {
  if (pathname === '/') return 'SUMMARY'
  if (pathname === '/compare') return 'COMPARE'
  if (pathname === '/chart' || pathname.startsWith('/chart/')) return 'CHART'
  if (pathname === '/map' || pathname.startsWith('/map/')) return 'MAP'
  if (pathname === '/graph' || pathname.startsWith('/graph/')) return 'GRAPH'
  if (pathname.startsWith('/calendar/')) return 'CALENDAR'
  if (pathname.startsWith('/trend/')) return 'TREND'
  if (pathname.startsWith('/sector/')) return 'SECTOR'
  if (pathname.startsWith('/stock/')) return 'STOCK'
  return null
}

export function reportClientMetric(page: MetricPage, type: MetricType, durationMs?: number) {
  void fetch('/api/metrics/client-events', {
    method: 'POST',
    credentials: 'omit',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page, type, ...(durationMs === undefined ? {} : { durationMs: Math.round(durationMs) }) }),
  }).catch(() => undefined)
}
