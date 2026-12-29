import { Bike, History, MessageCircle, ShoppingBag, ShoppingCart, UtensilsCrossed } from 'lucide-react'
import { DELIVERY_TABLE_ID, HOME_TABLE_ID } from '../../data/tables'
import { useSettings } from '../../data/settings'
import { useCart } from '../../context/CartContext'
import { useLanguage } from '../../i18n/LanguageContext'
import { BrandName, brandLogo } from '../brand/brand'

// Round white button used for the three icons on the right.
const ICON_BUTTON =
  'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-charcoal shadow-card transition active:scale-95 hover:text-brand'

export default function Header({ tableId, onOpenCart, onOpenChatbot, onOpenHistory }) {
  const { totalCount } = useCart()
  const { t, tableLabel } = useLanguage()
  const site = useSettings()
  const Where = tableId === DELIVERY_TABLE_ID ? Bike : tableId === HOME_TABLE_ID ? ShoppingBag : UtensilsCrossed

  return (
    <header className="sticky top-0 z-[60] bg-page/95 shadow-[0_8px_16px_-14px_rgba(15,23,42,0.35)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.75rem)] tiny:pt-2">
        {/* Logo, name, and where this order goes */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <img src={brandLogo(site.logo)} alt={t('header.logo')} className="h-11 w-11 shrink-0 object-contain" />
          <div className="min-w-0">
            <p className="truncate text-xl font-bold leading-tight tracking-tight text-charcoal">
              <BrandName name={site.name} />
            </p>
            <p className="flex items-center gap-1 text-xs font-semibold text-teal">
              <Where size={12} className="shrink-0" />
              <span className="truncate">{tableLabel(tableId)}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCart}
          data-cart-toggle
          aria-label={t('header.openOrder')}
          className={ICON_BUTTON}
        >
          <ShoppingCart size={20} />
          {totalCount > 0 && (
            <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white ring-2 ring-page">
              {totalCount}
            </span>
          )}
        </button>

        <button type="button" onClick={onOpenHistory} aria-label={t('header.openHistory')} title={t('header.openHistory')} className={ICON_BUTTON}>
          <History size={20} />
        </button>

        <button type="button" onClick={onOpenChatbot} aria-label={t('header.openChat')} title={t('header.openChat')} className={ICON_BUTTON}>
          <MessageCircle size={20} />
        </button>
      </div>
    </header>
  )
}
