import { useLanguage } from '../../i18n/LanguageContext'
import { hourLabel, money } from './format'

// Money per hour as orange bars, number of orders as a teal line.
export default function SalesBars({ hours }) {
  const { t, lang } = useLanguage()
  // 9 AM to 10 PM, widened if there were orders outside those hours.
  const busy = hours.map((h, i) => (h.orders ? i : null)).filter((i) => i !== null)
  const first = Math.min(9, ...busy)
  const last = Math.max(22, ...busy)
  const shown = hours.slice(first, last + 1).map((h, i) => ({ hour: first + i, revenue: h.revenue || 0, orders: h.orders || 0 }))
  const maxMoney = Math.max(1, ...shown.map((h) => h.revenue))
  const maxOrders = Math.max(1, ...shown.map((h) => h.orders))

  const height = (value, max) => (value / max) * 88
  const line = shown.map((h, i) => `${((i + 0.5) / shown.length) * 100},${100 - height(h.orders, maxOrders)}`).join(' ')

  return (
    <div className="mt-4">
      <div className="mb-3 flex gap-5 text-xs text-[#64748b]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#ff5838]" />{t('admin.overview.metricRevenue')} ({money(maxMoney > 1 ? maxMoney : 0, lang)} max)</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#4c9db0]" />{t('admin.overview.metricOrders')}</span>
      </div>

      <div dir="ltr" role="img" aria-label={t('admin.ui.salesChart')}>
        <div className="relative h-48 border-b border-[#e2e8f0]">
          <div className="absolute inset-0 flex items-end">
            {shown.map((h) => (
              <div key={h.hour} className="flex h-full flex-1 items-end justify-center" title={`${hourLabel(h.hour, lang)}: ${money(h.revenue, lang)} · ${h.orders}`}>
                <div className="w-3/5 max-w-10 rounded-t-md bg-[#ff5838]" style={{ height: `${height(h.revenue, maxMoney)}%` }} />
              </div>
            ))}
          </div>
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points={line} fill="none" stroke="#4c9db0" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="mt-1.5 flex text-[10px] text-[#94a3b8]">
          {shown.map((h, i) => <span key={h.hour} className="flex-1 whitespace-nowrap text-center">{i % 3 === 0 ? hourLabel(h.hour, lang) : ''}</span>)}
        </div>
      </div>
    </div>
  )
}
