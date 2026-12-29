import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, X } from 'lucide-react'
import { MAX_PER_ITEM, useCart } from '../../context/CartContext'
import { getFinalPrice } from '../../data/menu'
import FadeImage from '../ui/FadeImage'
import { useLanguage } from '../../i18n/LanguageContext'

// The details of one dish: big picture, description, how many, "Add to cart".
export default function ProductSheet({ item, onClose }) {
  return (
    <AnimatePresence>
      {item && <Sheet key={item.id} item={item} onClose={onClose} />}
    </AnimatePresence>
  )
}

function Sheet({ item, onClose }) {
  const { quantities, addItem } = useCart()
  const { t, formatMoney, itemName } = useLanguage()
  const [amount, setAmount] = useState(1)

  const name = itemName(item)
  const price = getFinalPrice(item)
  const inCart = quantities[item.id] || 0
  const room = Math.max(MAX_PER_ITEM - inCart, 0)
  const chosen = Math.min(amount, Math.max(room, 1))

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function addToCart() {
    addItem(item.id, chosen)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-[90] flex items-end justify-center bg-charcoal/45 sm:items-center sm:p-4"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={name}
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        exit={{ y: 60 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex max-h-[92%] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float sm:rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="absolute end-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-surface text-charcoal shadow-float"
        >
          <X size={20} />
        </button>

        <div className="min-h-0 overflow-y-auto">
          <div className="relative h-72 max-h-[40vh] w-full bg-surface">
            {item.image && <FadeImage src={item.image} alt={name} className="absolute inset-3" imgClassName="object-contain" />}
          </div>

          <div className="px-5 pb-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-heading">{name}</h2>
            {item.description && <p className="mt-1 text-sm leading-relaxed text-muted">{item.description}</p>}
            <p className="mt-2 flex items-baseline gap-2">
              <span className="text-xl font-bold text-brand">{formatMoney(price)}</span>
              {item.discountPercent > 0 && <span className="text-sm text-faint line-through">{formatMoney(item.price)}</span>}
            </p>
            {inCart > 0 && <p className="mt-2 text-sm font-medium text-teal">{t('item.inCart', { n: inCart })}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-edge px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          {item.available && room > 0 ? (
            <>
              <div className="flex h-12 items-center gap-1 rounded-2xl bg-subtle px-1 shadow-soft">
                <button
                  type="button"
                  onClick={() => setAmount(Math.max(chosen - 1, 1))}
                  disabled={chosen <= 1}
                  aria-label={t('item.less')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-charcoal shadow-card disabled:opacity-40"
                >
                  <Minus size={17} />
                </button>
                <span className="w-8 text-center text-base font-bold" data-testid="sheet-quantity">{chosen}</span>
                <button
                  type="button"
                  onClick={() => setAmount(Math.min(chosen + 1, room))}
                  disabled={chosen >= room}
                  aria-label={t('item.more')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-charcoal shadow-card disabled:opacity-40"
                >
                  <Plus size={17} />
                </button>
              </div>

              <button
                type="button"
                onClick={addToCart}
                className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-3 text-sm font-semibold text-white shadow-brand transition hover:bg-brand-dark"
              >
                <span className="truncate">{t('item.addToCart')}</span>
                <span className="shrink-0 font-bold">· {formatMoney(price * chosen)}</span>
              </button>
            </>
          ) : (
            <p className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-subtle text-sm font-semibold text-faint">
              {item.available ? t('item.max') : t('item.unavailable')}
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
