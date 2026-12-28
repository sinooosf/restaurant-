import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Armchair, Clock3, Flame, PieChart, Receipt, ShoppingBag, UtensilsCrossed, Zap, ChartColumn, ClipboardList } from 'lucide-react'
import { useAdminAuth } from '../AdminAuthContext'
import { canOpen } from '../roles'
import { adminFetchOrders, adminFetchOverview, adminFetchTables } from '../../services/api'
import { useLanguage } from '../../i18n/LanguageContext'
import SalesBars from '../components/SalesBars'
import { Card, CardTitle, ErrorBanner, PageTop, Spinner, StatusBadge } from '../components/ui'
import { clockTime, orderNumber, orderTableLabel, percentChange } from '../components/format'

const POLL_MS = 10000

export default function AdminOverview() {
  const { password, staff } = useAdminAuth()
  const { t, lang } = useLanguage()
  const [range, setRange] = useState('today')
  const [data, setData] = useState(null)
  const [orders, setOrders] = useState([])
  const [tables, setTables] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setData(null)

    async function load() {
      // The floor plan and the order list are extras: if one of them fails,
      // the numbers still show.
      const extra = (promise, set) => promise
        .then((result) => {
          const rows = Array.isArray(result) ? result : result?.orders
          if (!cancelled && Array.isArray(rows)) set(rows)
        })
        .catch(() => {})
      extra(adminFetchOrders(password, range), setOrders)
      extra(adminFetchTables(password), setTables)
      try {
        const result = await adminFetchOverview(password, range)
        if (!cancelled) {
          setData(result)
          setError('')
        }
      } catch (err) {
        if (!cancelled) setError(err.message)
      }
    }

    load()
    const timer = setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [password, range])

  const isToday = range === 'today'

  return (
    <div className="space-y-4">
      <PageTop
        title={t('admin.overview.welcome', { name: staff?.name || 'Owner' })}
        subtitle={isToday ? t('admin.overview.subtitleToday') : t('admin.overview.subtitleYesterday')}
        range={range}
        onRange={setRange}
      />

      <ErrorBanner message={error} onClose={() => setError('')} />

      {!data ? (
        <div className="flex justify-center py-32">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <Content data={data} orders={orders} tables={tables} isToday={isToday} lang={lang} />
      )}
    </div>
  )
}

function Content({ data, orders, tables, isToday }) {
  const { current, previous, hourly } = data
  const { t, formatMoney } = useLanguage()
  const vs = isToday ? t('admin.overview.vsYesterday') : t('admin.overview.vsDayBefore')
  const hours = hourly.current || []

  const stats = [
    { key: 'totalSales', icon: ShoppingBag, color: '#ff5838', value: formatMoney(current.revenue), now: current.revenue, before: previous.revenue, spark: hours.map((h) => h.revenue) },
    { key: 'totalOrders', icon: ClipboardList, color: '#4c9db0', value: current.orders, now: current.orders, before: previous.orders, spark: hours.map((h) => h.orders) },
    { key: 'itemsSold', icon: UtensilsCrossed, color: '#16a34a', value: current.items ?? 0, now: current.items, before: previous.items },
    { key: 'avgOrder', icon: Receipt, color: '#1e293b', value: formatMoney(current.avg), now: current.avg, before: previous.avg },
  ]

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => <Stat key={stat.key} {...stat} label={t(`admin.overview.${stat.key}`)} vs={vs} />)}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.2fr)]">
        <OrdersMix byType={data.byType} />
        <FloorPlan tables={tables} />
        <div className="min-w-0 lg:col-span-2 2xl:col-span-1">
          <Incoming orders={orders} />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
        <BestSellers items={[...(data.topItems || [])].sort((a, b) => b.quantity - a.quantity)} />
        <Card className="min-w-0 p-4 sm:p-5">
          <CardTitle tone="teal" icon={<ChartColumn size={20} />} title={t('admin.overview.salesShort')} />
          <SalesBars hours={hours} />
        </Card>
      </div>
    </>
  )
}

function Stat({ icon: Icon, color, label, value, now, before, spark, vs }) {
  const delta = percentChange(now ?? 0, before ?? 0)
  return (
    <Card className="flex min-w-0 items-center gap-3 !border-transparent p-3 text-white sm:p-4" style={{ backgroundColor: color }}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-md sm:h-12 sm:w-12" style={{ color }}>
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-white/90">{label}</p>
        <p className="break-words text-lg font-bold leading-tight sm:text-2xl">{value}</p>
        {delta !== null && (
          <p className="text-xs text-white/85">
            <span dir="ltr" className="inline-block font-semibold text-white">
              {delta >= 0 ? '↑ +' : '↓ '}{delta}%
            </span>{' '}{vs}
          </p>
        )}
      </div>
      {spark && <Spark values={spark} color="rgba(255,255,255,0.85)" />}
    </Card>
  )
}

// Tiny bars: the last hours that had sales.
function Spark({ values, color }) {
  const last = values.map((v, hour) => ({ v: v || 0, hour })).filter((p) => p.v > 0).slice(-7)
  const max = Math.max(1, ...last.map((p) => p.v))
  return (
    <div aria-hidden="true" dir="ltr" className="hidden h-10 shrink-0 items-end gap-0.5 sm:flex">
      {last.map((p) => <span key={p.hour} className="w-1 rounded-sm" style={{ height: `${Math.max(12, (p.v / max) * 100)}%`, backgroundColor: color }} />)}
    </div>
  )
}

function OrdersMix({ byType }) {
  const { t } = useLanguage()
  const rows = [
    ['dineIn', byType?.table || 0, '#ff5838'],
    ['online', byType?.home || 0, '#4c9db0'],
    ['delivery', byType?.delivery || 0, '#94a3b8'],
  ]
  const total = rows.reduce((sum, row) => sum + row[1], 0)
  let from = 0
  const slices = rows.map(([, count, color]) => {
    const to = from + (total ? (count / total) * 100 : 0)
    const slice = `${color} ${from}% ${to}%`
    from = to
    return slice
  })

  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <CardTitle tone="teal" icon={<PieChart size={20} />} title={t('admin.overview.posTitle')} />
      <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
        <div
          className="flex h-36 w-36 shrink-0 items-center justify-center rounded-full"
          style={{ background: total ? `conic-gradient(${slices.join(', ')})` : '#e2e8f0' }}
        >
          <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white">
            <span className="text-3xl font-bold text-fg">{total}</span>
            <span className="text-xs text-[#64748b]">{t('admin.overview.orders')}</span>
          </div>
        </div>
        <ul className="min-w-[130px] flex-1 space-y-3 text-sm">
          {rows.map(([key, count, color]) => (
            <li key={key} className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
              <span className="flex-1 text-[#64748b]">{t(`admin.overview.${key}`)}</span>
              <span className="font-bold text-fg">{count}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

const TABLE_COLORS = { available: '#16a34a', occupied: '#f59e0b', cleaning: '#8b5cf6', out_of_service: '#94a3b8' }
const STATE_KEYS = { available: 'admin.overview.freeTables', occupied: 'admin.tables.state.occupied', cleaning: 'admin.tables.state.cleaning', out_of_service: 'admin.tables.state.out_of_service' }

// The dining room, using the positions saved on the Tables page.
function FloorPlan({ tables }) {
  const { t, tableLabel } = useLanguage()
  const { staff } = useAdminAuth()
  const real = tables.filter((table) => (table.kind || 'table') === 'table')
  const rows = Math.max(1, Math.ceil(real.length / 4))

  return (
    <Card className="flex min-w-0 flex-col p-4 sm:p-5">
      <CardTitle
        tone="charcoal"
        icon={<Armchair size={20} />}
        title={t('admin.overview.floorTitle')}
        action={canOpen(staff.role, '/admin/tables') && (
          <Link to="/admin/tables" className="whitespace-nowrap text-sm font-medium text-[#ff5838]">{t('admin.overview.viewAll')}</Link>
        )}
      />
      <div dir="ltr" className="relative mt-4 min-h-[210px] flex-1 overflow-hidden rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc]" style={{ minHeight: Math.max(210, rows * 64) }}>
        {real.map((table, i) => {
          // Saved positions use the Tables page room (tables sit between 33% and
          // 88% of its height); stretch that to fill this card.
          const x = table.posX ?? (((i % 4) + 0.5) / 4) * 100
          const y = table.posY != null ? 12 + ((table.posY - 33) / 55) * 76 : ((Math.floor(i / 4) + 0.5) / rows) * 100
          return (
            <span
              key={table.id}
              title={`${tableLabel(table.id)} · ${t(STATE_KEYS[table.state] || STATE_KEYS.available)}`}
              className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg text-sm font-bold text-white ring-4 ring-[#e2e8f0]"
              style={{ left: `${x}%`, top: `${y}%`, backgroundColor: TABLE_COLORS[table.state] || TABLE_COLORS.available }}
            >
              {table.id}
            </span>
          )
        })}
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-[#64748b]">
        {Object.entries(TABLE_COLORS).map(([state, color]) => (
          <li key={state} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            {t(STATE_KEYS[state])}
          </li>
        ))}
      </ul>
    </Card>
  )
}

const TABS = [['tabNew', 'preparing'], ['tabProgress', 'almost'], ['tabReady', 'ready']]

function Incoming({ orders }) {
  const { t, lang } = useLanguage()
  const [tab, setTab] = useState('preparing')
  const list = orders.filter((order) => order.status === tab)
  const open = orders.filter((order) => TABS.some(([, status]) => status === order.status))
  const waiting = open.length
    ? Math.round(open.reduce((sum, order) => sum + (Date.now() - new Date(order.createdAt)), 0) / open.length / 60000)
    : 0

  return (
    <Card className="flex h-full min-w-0 flex-col p-4 sm:p-5">
      <CardTitle
        tone="orange"
        icon={<Zap size={20} />}
        title={t('admin.overview.incoming')}
        action={<Link to="/admin/orders" className="whitespace-nowrap text-sm font-medium text-[#ff5838]">{t('admin.overview.viewAll')}</Link>}
      />
      <div role="tablist" className="mt-3 grid grid-cols-3 border-b border-[#e2e8f0] text-sm">
        {TABS.map(([key, status]) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={tab === status}
            onClick={() => setTab(status)}
            className={`border-b-2 pb-2 font-medium ${tab === status ? 'border-[#ff5838] text-[#ff5838]' : 'border-transparent text-[#64748b]'}`}
          >
            {t(`admin.overview.${key}`)} ({orders.filter((order) => order.status === status).length})
          </button>
        ))}
      </div>

      <ul className="min-h-[150px] flex-1 divide-y divide-[#f1f5f9]">
        {!list.length && <li className="py-10 text-center text-sm text-[#94a3b8]">{t('admin.overview.nothingHere')}</li>}
        {list.slice(0, 5).map((order) => (
          <li key={order.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="font-semibold text-fg">#{orderNumber(order)}</span>
            <span className="min-w-0 flex-1 truncate text-[#64748b]">{orderTableLabel(order, lang)}</span>
            <span className="text-xs text-[#94a3b8]">{clockTime(order.createdAt, lang)}</span>
            <StatusBadge status={order.status} className="!min-w-0" />
          </li>
        ))}
      </ul>

      <p className="flex items-center gap-2 border-t border-[#e2e8f0] pt-3 text-sm text-[#64748b]">
        <Clock3 size={16} />
        <span className="flex-1">{t('admin.overview.pendingOrders')}: {open.length}</span>
        <span dir="ltr" className="font-bold text-fg">{waiting} min</span>
      </p>
    </Card>
  )
}

function BestSellers({ items }) {
  const { t, itemName, lang } = useLanguage()
  const max = Math.max(1, ...items.map((item) => item.quantity))
  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <CardTitle tone="charcoal" icon={<Flame size={20} />} title={t('admin.overview.bestSellers')} />
      {!items.length && <p className="py-10 text-center text-sm text-[#94a3b8]">{t('admin.overview.noOrdersYet')}</p>}
      <ul className="mt-4 space-y-3.5" lang={lang}>
        {items.map((item) => (
          <li key={item.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-fg">{itemName(item)}</span>
              <span className="shrink-0 text-xs text-[#64748b]">{t('admin.overview.soldCount', { count: item.quantity })}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f1f5f9]">
              <div className="h-full rounded-full bg-[#ff5838]" style={{ width: `${(item.quantity / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
