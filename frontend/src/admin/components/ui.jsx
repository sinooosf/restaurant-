import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useIsDesktop } from '../useIsDesktop'
import { Bell, Calendar, ChevronDown, Globe, StickyNote, Truck } from 'lucide-react'
import { useAdminShell } from '../AdminShellContext'
import { useLanguage } from '../../i18n/LanguageContext'
import { STATUS_META, clockTime, itemsSummary, orderNumber, orderTableLabel } from './format'

// What the customer wrote with a delivery order, shown as plain visible text
// (never a hover tip): phone, address and the note for the kitchen.
// Shows nothing for an order that has neither.
export function OrderExtras({ order, className = '' }) {
  const isDelivery = order?.type === 'delivery'
  if (!isDelivery && !order?.note) return null
  return (
    <div className={`space-y-1 text-[13px] ${className}`}>
      {isDelivery && (
        <p className="flex items-start gap-1.5 text-sky-700">
          <Truck size={13} className="mt-0.5 shrink-0" />
          <span className="min-w-0 whitespace-pre-line break-words">
            <bdi dir="ltr" className="font-semibold">{order.phone}</bdi>
            {order.address ? <> · {order.address}</> : null}
          </span>
        </p>
      )}
      {order.note && (
        <p className="flex items-start gap-1.5 text-amber-700/90">
          <StickyNote size={13} className="mt-0.5 shrink-0" />
          <span className="min-w-0 whitespace-pre-line break-words">{order.note}</span>
        </p>
      )}
    </div>
  )
}

// A clock that ticks every few seconds ("14:32", 24-hour like the design).
export function useClock() {
  const { locale } = useLanguage()
  const read = () =>
    new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

  const [time, setTime] = useState(read)

  useEffect(() => {
    setTime(read())
    const timer = setInterval(() => setTime(read()), 5000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale])

  return time
}

// Closes a popup when the user clicks anywhere else.
export function useClickOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return

    function handle(event) {
      if (ref.current && !ref.current.contains(event.target)) onOutside()
    }

    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [ref, onOutside, active])
}

/* ---------------------------------------------------------------------- */
/* Cards                                                                  */
/* ---------------------------------------------------------------------- */

export function Card({ className = '', children, ...rest }) {
  return (
    <section
      className={`rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.09),0_2px_6px_rgba(15,23,42,0.07)] ${className}`}
      {...rest}
    >
      {children}
    </section>
  )
}

// tone paints the title as a colored band across the top of the card. The card
// must be padded "p-4 sm:p-5" (see .card-head in index.css).
export function CardTitle({ icon, title, subtitle, action, tone }) {
  return (
    <div className={`flex items-start justify-between gap-3 ${tone ? `card-head card-head-${tone}` : ''}`}>
      <div className="flex items-center gap-3">
        {icon && <span className="card-icon text-[#ff5838]">{icon}</span>}
        <div>
          <h2 className="text-[17px] font-semibold leading-tight text-fg">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-fg/45">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

const TONES = {
  red: 'bg-[#ff5838]',
  green: 'bg-[#16a34a]',
  blue: 'bg-[#4c9db0]',
  purple: 'bg-[#1e293b]',
  orange: 'bg-[#f59e0b]',
  gray: 'bg-slate-500',
}

export function IconTile({ tone = 'red', children, className = '' }) {
  return (
    <span
      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

// Long amounts (59,400,000 DH) shrink instead of being cut off.
function bigNumberSize(value) {
  const length = typeof value === 'string' || typeof value === 'number' ? String(value).length : 0
  if (length > 16) return 'text-[13px] sm:text-[16px]'
  if (length > 12) return 'text-[15px] sm:text-[20px]'
  if (length > 9) return 'text-[18px] sm:text-[24px]'
  return 'text-[22px] sm:text-[30px]'
}

const STAT_TINTS = {
  red: '!bg-[#fff1ed] !border-[#ffc9bc]',
  green: '!bg-[#ecfdf3] !border-[#bbf0cd]',
  blue: '!bg-[#e9f5f8] !border-[#bfe0e8]',
  purple: '!bg-[#e9edf4] !border-[#cbd5e1]',
  orange: '!bg-[#fff8e6] !border-[#fde3a7]',
  gray: '!bg-[#f8fafc]',
}

// The big number cards across the top of every page.
//   delta: a number (percent, shown green/red with an arrow) or null
export function StatCard({ icon, tone, label, value, delta, sub, children }) {
  return (
    <Card className={`relative overflow-hidden p-3 sm:px-5 sm:py-5 ${STAT_TINTS[tone] || STAT_TINTS.red}`}>
      <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <IconTile tone={tone} className="!h-9 !w-9 !rounded-xl sm:!h-14 sm:!w-14 sm:!rounded-2xl [&_svg]:!h-5 [&_svg]:!w-5 sm:[&_svg]:!h-7 sm:[&_svg]:!w-7">{icon}</IconTile>

        <div className="min-w-0">
          <p className="text-xs text-fg/70 sm:text-[13px]">{label}</p>
          <p className={`mt-0.5 break-words font-bold leading-tight text-fg ${bigNumberSize(value)}`}>{value}</p>

          {delta !== undefined && delta !== null && (
            <p
              className={`mt-0.5 text-[13px] font-medium ${
                delta >= 0 ? 'text-emerald-600' : 'text-red-600'
              }`}
            >
              <span dir="ltr" className="inline-block">
                {delta >= 0 ? '↑' : '↓'} {delta >= 0 ? '+' : ''}
                {delta}%
              </span>
            </p>
          )}

          {sub && <p className="text-[13px] text-fg/50">{sub}</p>}
          {children}
        </div>
      </div>
    </Card>
  )
}

/* ---------------------------------------------------------------------- */
/* Small pieces                                                           */
/* ---------------------------------------------------------------------- */

export function StatusBadge({ status, className = '' }) {
  const { t } = useLanguage()
  const meta = STATUS_META[status] || STATUS_META.completed
  return (
    <span
      className={`inline-flex min-w-[88px] items-center justify-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${meta.pill} ${className}`}
    >
      {t(meta.labelKey)}
    </span>
  )
}

export function TablePill({ tableId }) {
  const { tableLabel } = useLanguage()
  // To Home is orange, Delivery blue, real tables red.
  const color = String(tableId) === 'home' ? 'bg-amber-100 text-amber-700' : String(tableId) === 'delivery' ? 'bg-sky-100 text-sky-700' : 'bg-[#fff1ed] text-[#c93a1b]'
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium ${color}`}
    >
      {tableLabel(tableId)}
    </span>
  )
}

export function Spinner({ className = '' }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-fg/15 border-t-[#ff5838] ${className}`}
    />
  )
}

export function ErrorBanner({ message, onClose }) {
  const { t } = useLanguage()
  if (!message) return null
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/[0.07] px-4 py-3 text-sm text-red-700">
      <span>{message}</span>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('admin.ui.close')} className="text-red-700/70 hover:text-red-700">
          ✕
        </button>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------- */
/* Dropdown (the "Today", "All Status", "All Categories" pills)           */
/* ---------------------------------------------------------------------- */

export function Dropdown({ value, options, onChange, icon, className = '', align = 'right', ariaLabel, compact = false, iconOnly = false }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickOutside(ref, () => setOpen(false), open)

  const current = options.find((option) => option.value === value) || options[0]

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        className={`flex w-full items-center rounded-xl border border-fg/[0.09] bg-white text-sm font-medium text-fg/90 transition hover:border-fg/20 ${
          compact ? 'h-10 gap-1.5 px-2.5' : 'h-11 gap-2.5 px-4'
        }`}
      >
        {icon}
        {!iconOnly && <span className="flex-1 whitespace-nowrap text-start">{current.label}</span>}
        <ChevronDown size={15} className={`text-fg/50 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute top-full z-40 mt-2 min-w-full overflow-hidden rounded-xl border border-fg/10 bg-white py-1 shadow-2xl shadow-slate-900/10 ${
            align === 'right' ? 'end-0' : 'start-0'
          }`}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              className={`block w-full whitespace-nowrap px-4 py-2 text-start text-sm transition hover:bg-fg/[0.06] ${
                option.value === value ? 'text-[#ff5838]' : 'text-fg/80'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------- */
/* Top bar: title on the left, date picker + clock + bell on the right    */
/* ---------------------------------------------------------------------- */

export function PageTop({ icon, title, subtitle, range, onRange, showBell = true, children }) {
  const clock = useClock()
  const { t, lang, setLang, languages } = useLanguage()
  const { topbarSlot } = useAdminShell()
  const isDesktop = useIsDesktop()

  const rangeOptions = [
    { value: 'today', label: t('admin.common.today') },
    { value: 'yesterday', label: t('admin.common.yesterday') },
  ]
  const languageOptions = languages.map((language) => ({ value: language.code, label: language.name }))

  // On phones and tablets the day picker, language and bell live in the bar
  // that stays at the top of the screen (so they are always one tap away);
  // on a computer they sit next to the title as before.
  const inTopBar = !isDesktop && Boolean(topbarSlot)

  const controls = (
    <>
      {showBell && <Bell_ />}

      {onRange && (
        <Dropdown
          value={range}
          onChange={onRange}
          options={rangeOptions}
          icon={<Calendar size={17} className="text-fg/80" />}
          className="shrink-0"
          compact={inTopBar}
        />
      )}

      <Dropdown
        value={lang}
        onChange={setLang}
        options={languageOptions}
        icon={<Globe size={17} className="text-fg/80" />}
        className="shrink-0"
        ariaLabel={t('admin.ui.language')}
        compact={inTopBar}
        iconOnly={inTopBar}
      />

      {!inTopBar && <span className="hidden text-[17px] font-medium tabular-nums text-fg md:block">{clock}</span>}
    </>
  )

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && <span className="hidden text-fg lg:block">{icon}</span>}

        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-none tracking-tight text-fg lg:text-[32px]">{title}</h1>
          {subtitle && <p className="mt-2 hidden text-sm text-fg/65 sm:block sm:truncate">{subtitle}</p>}
        </div>
      </div>

      {inTopBar ? (
        <>
          {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
          {createPortal(controls, topbarSlot)}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap sm:gap-3">
          {children}
          {controls}
        </div>
      )}
    </div>
  )
}

// The notification bell: a red dot while orders are waiting, and a list of
// them when clicked.
function Bell_() {
  const { summary } = useAdminShell()
  const { t, lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickOutside(ref, () => setOpen(false), open)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('admin.ui.notifications')}
        className="relative flex h-11 w-11 items-center justify-center rounded-xl text-fg/85 transition hover:bg-fg/[0.06]"
      >
        <Bell size={21} />
        {summary.pendingCount > 0 && (
          <span className="absolute end-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-[#ff5838] ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80 border border-fg/10 bg-white shadow-2xl shadow-slate-900/10">
          <p className="border-b border-fg/[0.07] px-4 py-3 text-sm font-semibold text-fg">
            {summary.pendingCount > 0
              ? t('admin.ui.ordersWaiting', { count: summary.pendingCount })
              : t('admin.ui.noOrdersWaiting')}
          </p>

          <div className="max-h-72 overflow-y-auto">
            {summary.pending.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-fg/40">{t('admin.ui.allCaughtUp')}</p>
            ) : (
              summary.pending.map((order) => (
                <div key={order.id} className="flex items-center gap-3 border-b border-fg/[0.05] px-4 py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">
                      #{orderNumber(order)} · {orderTableLabel(order, lang)}
                    </p>
                    <p className="truncate text-xs text-fg/45">{itemsSummary(order, 2, lang)}</p>
                    <OrderExtras order={order} className="mt-1" />
                  </div>
                  <span className="text-xs text-fg/40">{clockTime(order.createdAt, lang)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------- */
/* Modal                                                                  */
/* ---------------------------------------------------------------------- */

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  const { t } = useLanguage()
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`fade-up max-h-[90dvh] w-full overflow-y-auto rounded-2xl border border-fg/10 bg-white shadow-2xl shadow-slate-900/20 ${
          wide ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-fg/[0.07] px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-fg/45">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('admin.ui.close')}
            className="rounded-lg px-2 py-1 text-fg/50 transition hover:bg-fg/[0.07] hover:text-fg"
          >
            ✕
          </button>
        </div>
        <div className="px-4 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-fg/55">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-fg/30">{hint}</span>}
    </label>
  )
}

export function PrimaryButton({ className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff5838] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(255,88,56,0.25)] transition hover:bg-[#ff5838] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function GhostButton({ className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-fg/[0.12] bg-fg/[0.03] px-4 py-2.5 text-sm font-medium text-fg/85 transition hover:bg-fg/[0.08] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
