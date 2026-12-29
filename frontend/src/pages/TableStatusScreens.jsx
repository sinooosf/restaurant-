import { Ban, RefreshCw, Sparkles, WifiOff } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'

// Shown for a moment while we ask the server whether a scanned table exists
// (only when it isn't in the list loaded at startup).
export function TableChecking() {
  const { t } = useLanguage()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-page px-6 text-center">
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-edge border-t-brand" />
      <p className="text-xl font-extrabold text-charcoal">{t('table.opening')}</p>
      <p className="max-w-xs text-sm text-muted">
        {t('table.openingText')}
      </p>
    </div>
  )
}

// Shown when the server could not be reached at all. Deliberately NOT the
// "Table not found" screen: the table is probably fine, the connection isn't.
export function TableOffline({ onRetry }) {
  const { t } = useLanguage()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-page px-6 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-brand">
        <WifiOff size={34} />
      </span>
      <p className="text-xl font-extrabold text-charcoal">{t('table.offline')}</p>
      <p className="max-w-xs text-sm text-muted">
        {t('table.offlineText')}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-brand transition hover:bg-brand-dark"
      >
        <RefreshCw size={15} /> {t('table.retry')}
      </button>
    </div>
  )
}

// Shown instead of the menu when staff marked the table as "cleaning" or "out
// of service" on the dashboard. It opens the menu by itself as soon as the
// table is open again (useTableId keeps asking the server).
export function TableClosed({ reason, tableLabel, onRetry }) {
  const { t } = useLanguage()
  const cleaning = reason === 'cleaning'
  const Icon = cleaning ? Sparkles : Ban

  return (
    <div role="status" className="flex h-full flex-col items-center justify-center gap-4 bg-page px-6 text-center">
      <span
        className={`flex h-20 w-20 items-center justify-center rounded-full ${
          cleaning ? 'bg-warning/15 text-warning' : 'bg-danger/10 text-danger'
        }`}
      >
        <Icon size={34} />
      </span>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{tableLabel}</p>
      <p className="text-2xl font-extrabold text-charcoal">{cleaning ? t('table.cleaning') : t('table.outOfService')}</p>
      <p className="max-w-xs text-sm leading-relaxed text-muted">
        {cleaning ? t('table.cleaningText') : t('table.outOfServiceText')}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 flex items-center gap-2 rounded-2xl border border-edge bg-surface px-6 py-3 text-sm font-semibold text-charcoal shadow-card transition hover:border-brand"
      >
        <RefreshCw size={15} /> {t('table.checkAgain')}
      </button>
    </div>
  )
}
