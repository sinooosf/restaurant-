import { useEffect, useRef, useState } from 'react'
import { Ban, Minus, Plus } from 'lucide-react'
import { useCart } from '../../context/CartContext'
import { getFinalPrice } from '../../data/menu'
import FadeImage from '../ui/FadeImage'
import { useLanguage } from '../../i18n/LanguageContext'

export default function MenuItemCard({ item, onOpen }) {
  const { quantities, addItem, removeItem } = useCart()
  const { t, formatMoney, itemName } = useLanguage()
  const name = itemName(item)
  const quantity = quantities[item.id] || 0
  const finalPrice = getFinalPrice(item)
  const hasDiscount = item.discountPercent > 0

  // Tapping the card itself works like the + button: adds one, with a short
  // "pressed" look (the card dips down a little, then comes back). Tapping the
  // picture opens the dish's details instead.
  const [pressed, setPressed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  function add() {
    addItem(item.id)
    setPressed(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPressed(false), 220)
  }

  const picture = (
    <>
      {item.image ? (
        <FadeImage src={item.image} alt={name} className="absolute inset-0 rounded-xl" imgClassName="object-contain" />
      ) : (
        <div className="absolute inset-0 rounded-xl bg-subtle" />
      )}

      {hasDiscount && (
        <span className="absolute start-1.5 top-1.5 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white shadow-brand">
          -{item.discountPercent}%
        </span>
      )}

      {!item.available && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl bg-white/80 text-charcoal">
          <Ban size={22} />
          <span className="text-[11px] font-bold tracking-wide">{t('item.unavailableBadge')}</span>
        </div>
      )}
    </>
  )

  return (
    <div
      data-testid="menu-card"
      onClick={item.available ? add : undefined}
      className={`relative flex w-full flex-col rounded-2xl border bg-surface p-1.5 shadow-card transition duration-150 ${
        item.available ? 'cursor-pointer select-none' : ''
      } ${quantity > 0 ? 'border-brand/60' : 'border-edge/70'} ${pressed ? 'translate-y-1.5 scale-[0.98]' : 'translate-y-0 scale-100'}`}
    >
      {onOpen ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onOpen(item) }}
          aria-label={t('item.details', { name })}
          className="relative block aspect-[5/4] w-full"
        >
          {picture}
        </button>
      ) : (
        <div className="relative aspect-[5/4] w-full">{picture}</div>
      )}

      <div className="flex flex-1 flex-col gap-0.5 px-1 pb-0.5 pt-2">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-heading">{name}</p>

        {item.description && <p className="line-clamp-1 text-xs text-muted">{item.description}</p>}

        <p className="flex flex-wrap items-baseline gap-x-1.5 pb-2 pt-0.5">
          <span className="text-base font-bold text-heading">{formatMoney(finalPrice)}</span>
          {hasDiscount && <span className="text-xs text-faint line-through">{formatMoney(item.price)}</span>}
        </p>

        {!item.available ? (
          <div className="mt-auto flex h-10 items-center justify-center rounded-xl bg-subtle text-xs font-semibold text-faint">
            {t('item.unavailable')}
          </div>
        ) : quantity === 0 ? (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); add() }}
            aria-label={t('item.addAria', { name })}
            className="mt-auto flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            <Plus size={17} />
            {t('item.add')}
          </button>
        ) : (
          <div className="mt-auto flex h-10 items-center justify-between rounded-xl bg-brand-soft px-1 shadow-soft">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeItem(item.id) }}
              aria-label={t('item.removeOne', { name })}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-brand shadow-card"
            >
              <Minus size={16} />
            </button>
            <span className="text-sm font-bold text-heading">{quantity}</span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); add() }}
              aria-label={t('item.addAnother', { name })}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white"
            >
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
