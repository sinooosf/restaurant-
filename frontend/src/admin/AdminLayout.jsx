import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import {
  Armchair,
  BellRing,
  ChartColumn,
  ClipboardList,
  House,
  SquarePlus,
  BellOff,
  LogOut,
  Menu as MenuIcon,
  MessageSquareMore,
  QrCode,
  Settings,
  Utensils,
  UsersRound,
} from 'lucide-react'
import { useSettings } from '../data/settings'
import { useAdminAuth } from './AdminAuthContext'
import { canOpen, homeOf } from './roles'
import { BrandName, brandLogo } from './brand'
import { AdminShellProvider, useAdminShell } from './AdminShellContext'
import { useLanguage } from '../i18n/LanguageContext'
import { orderTableLabel } from './components/format'

const NAV_ITEMS = [
  { to: '/admin', labelKey: 'admin.layout.nav.overview', icon: House, end: true },
  { to: '/admin/new-order', labelKey: 'admin.layout.nav.newOrder', icon: SquarePlus },
  { to: '/admin/orders', labelKey: 'admin.layout.nav.orders', icon: ClipboardList, badge: true },
  { to: '/admin/reports', labelKey: 'admin.layout.nav.reports', icon: ChartColumn },
  { to: '/admin/menu', labelKey: 'admin.layout.nav.menu', icon: Utensils },
  { to: '/admin/tables', labelKey: 'admin.layout.nav.tables', icon: Armchair },
  { to: '/admin/chatbot', labelKey: 'admin.layout.nav.chatbot', icon: MessageSquareMore },
  { to: '/admin/staff', labelKey: 'admin.layout.nav.staff', icon: UsersRound },
  { to: '/admin/settings', labelKey: 'admin.layout.nav.settings', icon: Settings },
]

export default function AdminLayout() {
  const { isAuthed } = useAdminAuth()

  if (!isAuthed) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <AdminShellProvider>
      <Shell />
    </AdminShellProvider>
  )
}

function Shell() {
  const { logout, staff } = useAdminAuth()
  const site = useSettings()
  const { summary, navOpen, setNavOpen } = useAdminShell()
  const { pathname } = useLocation()
  const { t } = useLanguage()

  // Close the slide-over menu after choosing a page (small screens).
  useEffect(() => {
    setNavOpen(false)
  }, [pathname, setNavOpen])

  // Every page opens at the top (the scroll position is not carried over).
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  if (!canOpen(staff.role, pathname)) return <Navigate to={homeOf(staff.role)} replace />

  return (
    // "admin-theme" gives the whole dashboard its own colors (see index.css).
    <div className="admin-theme relative min-h-dvh bg-[#f8fafc] text-fg">

      {/* Dark backdrop behind the slide-over menu (small screens) */}
      {navOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          onClick={() => setNavOpen(false)}
        />
      )}

      {/* ------------------------------------------------------------ */}
      {/* SIDEBAR                                                       */}
      {/* ------------------------------------------------------------ */}
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-[232px] flex-col overflow-y-auto bg-[#1e293b] text-white transition-transform duration-300 lg:translate-x-0 rtl:lg:translate-x-0 ${
          navOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex flex-col items-center px-5 pb-2 pt-5">
          <img src={brandLogo(site.logo)} alt="" className="h-16 w-auto max-w-full object-contain" />
          <p className="mt-1.5 max-w-full truncate text-xl font-bold tracking-tight">
            <BrandName name={site.name} />
          </p>
        </div>

        {/* Navigation */}
        <nav className="mt-3 flex flex-col gap-1 px-3">
          {NAV_ITEMS.filter((item) => canOpen(staff.role, item.to)).map(({ to, labelKey, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-[15px] font-medium transition ${
                  isActive ? 'bg-[#ff5838] text-white' : 'text-white/75 hover:bg-white/[0.07] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={20} strokeWidth={1.8} />
                  <span className="flex-1">{t(labelKey)}</span>

                  {badge && summary.pendingCount > 0 && (
                    <span
                      className={`flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                        isActive ? 'bg-white text-[#e8431f]' : 'bg-[#ff5838] text-white'
                      }`}
                    >
                      {summary.pendingCount > 99 ? '99+' : summary.pendingCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto px-3 pb-4 pt-4">
          {canOpen(staff.role, '/admin/tables') && (
            <div className="mb-3 hidden rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center [@media(min-height:860px)]:block">
              <QrCode size={30} className="mx-auto" />
              <p className="mt-2 text-sm font-semibold">{t('admin.layout.qr.title')}</p>
              <p className="mt-0.5 text-xs text-white/60">{t('admin.layout.qr.text')}</p>
              <Link to="/admin/tables" className="mt-2.5 inline-block rounded-lg bg-[#ff5838] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e8431f]">
                {t('admin.layout.qr.button')}
              </Link>
            </div>
          )}

          <AlertsSwitch />
          <p className="truncate px-4 pb-2 text-xs text-white/60">
            {staff.name}{staff.name.toLowerCase() !== staff.role && ` · ${t(`admin.login.role.${staff.role}`)}`}
          </p>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-white/[0.07] px-4 py-2.5 text-[15px] font-medium text-white/85 transition hover:bg-white/[0.12] hover:text-white"
          >
            <LogOut size={19} strokeWidth={1.8} />
            {t('admin.layout.logout')}
          </button>
        </div>
      </aside>

      {/* ------------------------------------------------------------ */}
      {/* PAGE                                                          */}
      {/* ------------------------------------------------------------ */}
      <MobileTopBar />

      <main className="min-h-dvh px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:ms-[232px] lg:px-7 lg:pb-10 lg:pt-6 xl:px-8">
        <WaiterAlerts />
        <AlertsBanner />
        <Outlet />
      </main>

      <MobileTabBar />
    </div>
  )
}


// Phones and tablets: a bar that stays at the top while you scroll, so the
// menu button and the logo are always one tap away (no scrolling back up).
function MobileTopBar() {
  const { setNavOpen, setTopbarSlot } = useAdminShell()
  const site = useSettings()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const current =
    NAV_ITEMS.filter((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to))).pop() ||
    NAV_ITEMS[0]

  return (
    <header className="sticky top-0 z-20 -mb-px flex h-14 items-center gap-2 border-b border-fg/[0.07] bg-[#f8fafc]/95 px-3 backdrop-blur sm:gap-3 sm:px-6 lg:hidden">
      <button
        type="button"
        onClick={() => setNavOpen(true)}
        aria-label={t('admin.ui.openMenu')}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-fg/10 text-fg/80"
      >
        <MenuIcon size={19} />
      </button>
      <img src={brandLogo(site.logo)} alt={site.name} className="h-9 w-auto max-w-24 shrink-0 object-contain" />
      <p className="hidden min-w-0 flex-1 truncate text-sm font-semibold text-fg/85 sm:block">{t(current.labelKey)}</p>
      {/* The day picker, language and bell of the current page are placed here */}
      <div ref={setTopbarSlot} className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2" />
    </header>
  )
}

// Phones and tablets: every page one tap away at the bottom of the screen.
function MobileTabBar() {
  const { summary } = useAdminShell()
  const { staff } = useAdminAuth()
  const { t } = useLanguage()
  const barRef = useRef(null)

  // Keep the current page's tab visible if the row has to scroll.
  const { pathname } = useLocation()
  useEffect(() => {
    barRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [pathname])

  return (
    <nav
      ref={barRef}
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-fg/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {NAV_ITEMS.filter((item) => canOpen(staff.role, item.to)).map(({ to, labelKey, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `relative flex h-16 min-w-[3.25rem] flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition sm:text-xs ${
              isActive ? 'text-fg' : 'text-fg/55'
            }`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && <span className="absolute inset-x-3 top-0 h-0.5 rounded-b bg-[#ff5838]" />}
              <span className="relative">
                <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? 'text-[#ff5838]' : ''} />
                {badge && summary.pendingCount > 0 && (
                  <span className="absolute -end-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff5838] px-1 text-[9px] font-bold text-white">
                    {summary.pendingCount > 99 ? '99+' : summary.pendingCount}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{t(labelKey)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

// The on/off switch for alerts on this device, in the side menu.
function AlertsSwitch() {
  const { push } = useAdminShell()
  const { t } = useLanguage()
  if (!push || push.status === 'unsupported') return null
  const on = push.status === 'on'
  const denied = push.status === 'denied'
  return (
    <button
      type="button"
      disabled={denied || push.status === 'working'}
      onClick={on ? push.disable : push.enable}
      title={denied ? t('admin.layout.alerts.denied') : undefined}
      className="mb-1 flex w-full items-center gap-3.5 rounded-xl px-5 py-3 text-start text-[14px] font-medium text-white/75 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-60"
    >
      {on ? <BellRing size={21} strokeWidth={1.8} className="text-emerald-600" /> : <BellOff size={21} strokeWidth={1.8} />}
      <span className="flex-1">{denied ? t('admin.layout.alerts.denied') : on ? t('admin.layout.alerts.on') : t('admin.layout.alerts.enable')}</span>
    </button>
  )
}

// Asks once to turn on alerts for this device (new orders and waiter calls
// pop up with a sound even when the dashboard is closed). Either button closes
// it for good on this device; the side menu keeps an on/off switch.
const ALERTS_DISMISSED = 'mtc-alerts-dismissed'

function AlertsBanner() {
  const { push } = useAdminShell()
  const { t } = useLanguage()
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(ALERTS_DISMISSED) === '1'
    } catch {
      return false
    }
  })

  if (!push || push.status === 'unsupported') return null

  // Already on, blocked or unavailable: nothing to show here (the menu has the switch).
  if (push.status === 'on' || push.status === 'denied') return null

  if (dismissed) return null

  const close = () => {
    try {
      localStorage.setItem(ALERTS_DISMISSED, '1')
    } catch {
      /* ignore */
    }
    setDismissed(true)
  }

  return (
    <div className="mb-3 flex flex-col gap-2.5 rounded-2xl border border-[#ff5838]/40 bg-[#fff1ed] px-3 py-3 sm:flex-row sm:items-center sm:px-4">
      <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ff5838] text-white sm:flex">
        <BellRing size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-fg">{t('admin.layout.alerts.title')}</p>
        <p className="hidden text-xs text-fg/60 sm:block">{t('admin.layout.alerts.text')}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => {
            close()
            push.enable()
          }}
          className="rounded-lg bg-[#ff5838] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#ff5838]"
        >
          {t('admin.layout.alerts.enable')}
        </button>
        <button
          type="button"
          onClick={close}
          className="rounded-lg border border-fg/15 px-4 py-2 text-sm text-fg/80 hover:bg-fg/5"
        >
          {t('admin.layout.alerts.later')}
        </button>
      </div>
    </div>
  )
}

// Red banners at the top of every page: "Table 3 is calling a waiter".
// They stay until a staff member presses "Answered" (the sound rings once,
// when the call arrives — see AdminShellContext).
function WaiterAlerts() {
  const { summary, resolveWaiterCall } = useAdminShell()
  const { t, lang } = useLanguage()
  const calls = summary.waiterCalls || []

  if (calls.length === 0) return null

  return (
    <div role="alert" className="sticky top-16 z-20 mb-5 space-y-2 lg:top-2">
      {calls.map((call) => {
        const minutes = Math.max(0, Math.floor((Date.now() - new Date(call.createdAt).getTime()) / 60000))
        return (
          <div
            key={call.id}
            className="flex items-center gap-3 rounded-2xl border border-[#ff5838]/60 bg-[#fff1ed] px-3 py-2 sm:px-4 sm:py-3 shadow-[0_8px_30px_rgba(217,21,31,0.35)] backdrop-blur"
          >
            <span className="flex h-9 w-9 shrink-0 animate-pulse sm:h-10 sm:w-10 items-center justify-center rounded-full bg-[#ff5838] text-white">
              <BellRing size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-fg">
                {t('admin.layout.waiter.title', { table: orderTableLabel({ tableId: call.tableId }, lang) })}
              </p>
              <p className="text-xs text-fg/55">
                {minutes === 0 ? t('admin.layout.waiter.now') : t('admin.layout.waiter.ago', { n: minutes })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => resolveWaiterCall(call.id)}
              className="shrink-0 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#e8431f] transition hover:bg-white/80"
            >
              {t('admin.layout.waiter.answered')}
            </button>
          </div>
        )
      })}
    </div>
  )
}
