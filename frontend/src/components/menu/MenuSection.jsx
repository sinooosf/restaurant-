import { ArrowRight } from 'lucide-react'
import MenuItemCard from './MenuItemCard'
import { useLanguage } from '../../i18n/LanguageContext'

const STYLES = `
@keyframes menu-rise {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: none; }
}
.menu-rise { animation: menu-rise 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards; }
`

// The heading and the grid of dishes. `resetKey` changes when another category
// is chosen, which replays the fade-in.
export default function MenuSection({ title, items, resetKey, showAllLabel, onToggleAll, onOpenItem }) {
  const { t } = useLanguage()

  return (
    <section className="pt-3">
      <style>{STYLES}</style>

      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <h2 className="flex items-start gap-1 text-2xl font-extrabold tracking-tight text-charcoal short:text-xl">
            {title}
            {/* little orange sparks */}
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-brand rtl:-scale-x-100">
              <path d="M3 7 4 2M7 9l5-4M8 13l6 0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </h2>
          <p className="text-xs text-muted">{t('common.dishes', { count: items.length })}</p>
        </div>

        {showAllLabel && (
          <button type="button" onClick={onToggleAll} className="flex shrink-0 items-center gap-1 py-1 text-sm font-semibold text-brand">
            {showAllLabel}
            <ArrowRight size={15} className="rtl:-scale-x-100" />
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-subtle px-4 py-10 text-center text-sm text-muted">{t('menu.noMatch')}</p>
      ) : (
        <div key={resetKey} className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item, index) => (
            <div key={item.id} className="menu-rise flex" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
              <MenuItemCard item={item} onOpen={onOpenItem} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
