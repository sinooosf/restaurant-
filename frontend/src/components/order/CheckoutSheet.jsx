import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bike, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { useCart } from '../../context/CartContext'
import { useLanguage } from '../../i18n/LanguageContext'
import { DELIVERY_TABLE_ID, HOME_TABLE_ID } from '../../data/tables'
import { MAX_ADDRESS } from '../../utils/deliveryDetails'

const FIELD =
  'mt-1.5 w-full rounded-2xl border bg-surface px-4 py-3 text-base text-heading placeholder:text-faint shadow-soft focus:outline-none'
const fieldBorder = (bad) => (bad ? 'border-danger' : 'border-edge focus:border-brand')

// The last step before the order goes to the kitchen: check it, add the
// delivery details (delivery link only) and a note, then send.
export default function CheckoutSheet({ open, ...props }) {
  return <AnimatePresence>{open && <Sheet key="checkout" {...props} />}</AnimatePresence>
}

function Sheet({
  tableId,
  adding,
  placing,
  error,
  note,
  onNoteChange,
  phone,
  onPhoneChange,
  address,
  onAddressChange,
  problem,
  onClose,
  onConfirm,
}) {
  const { lines, totalCount, totalPrice } = useCart()
  const { t, formatMoney, itemName, tableLabel } = useLanguage()

  const isHome = tableId === HOME_TABLE_ID
  const isDelivery = tableId === DELIVERY_TABLE_ID
  const Icon = isDelivery ? Bike : isHome ? ShoppingBag : UtensilsCrossed

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && !placing && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, placing])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-[100] flex items-end justify-center bg-charcoal/45 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !placing) onClose()
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        exit={{ y: 60 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex max-h-[94%] w-full max-w-md flex-col rounded-t-3xl bg-surface shadow-float sm:rounded-3xl"
      >
        <div className="min-h-0 overflow-y-auto px-5 pt-5">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1 text-xs font-semibold text-teal">
            <Icon size={13} />
            {tableLabel(tableId)}
          </p>

          <h2 id="checkout-title" className="mt-2 text-2xl font-extrabold tracking-tight text-charcoal">
            {adding ? t('confirm.titleAdd') : t('confirm.titleLast')}
          </h2>

          <p className="mt-1 text-sm leading-relaxed text-muted">
            {adding
              ? t('confirm.bodyAdd')
              : isDelivery
                ? t('confirm.bodyDelivery')
                : isHome
                  ? t('confirm.bodyHome')
                  : t('confirm.bodyTable')}
          </p>

          {/* Current order summary */}
          <div className="mt-4 rounded-2xl bg-subtle p-4 shadow-soft">
            <div className="max-h-32 space-y-1.5 overflow-y-auto">
              {lines.map((line) => (
                <div key={line.item.id} className="flex justify-between gap-3 text-sm text-charcoal">
                  <span className="truncate">
                    {line.quantity} × {itemName(line.item)}
                  </span>
                  <span className="shrink-0 font-medium">{formatMoney(line.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-edge pt-3">
              <span className="text-sm font-semibold text-muted">{t('common.items', { count: totalCount })}</span>
              <span className="text-lg font-extrabold text-heading">{formatMoney(totalPrice)}</span>
            </div>
          </div>

          {/* Delivery link: where to bring it. The address is written like a
              note (a text box), the phone number is a short field. */}
          {isDelivery && !adding && (
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-sm font-semibold text-charcoal">{t('delivery.phoneLabel')} *</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(event) => onPhoneChange(event.target.value.slice(0, 25))}
                  maxLength={25}
                  disabled={placing}
                  aria-invalid={problem === 'phone'}
                  placeholder={t('delivery.phonePlaceholder')}
                  className={`${FIELD} text-start ${fieldBorder(problem === 'phone')}`}
                />
                {problem === 'phone' && (
                  <span role="alert" className="mt-1 block text-xs font-medium text-danger">{t('delivery.phoneInvalid')}</span>
                )}
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-charcoal">{t('delivery.addressLabel')} *</span>
                <textarea
                  value={address}
                  onChange={(event) => onAddressChange(event.target.value.slice(0, MAX_ADDRESS))}
                  maxLength={MAX_ADDRESS}
                  rows={3}
                  disabled={placing}
                  aria-invalid={problem === 'address'}
                  placeholder={t('delivery.addressPlaceholder')}
                  className={`${FIELD} resize-none ${fieldBorder(problem === 'address')}`}
                />
                {problem === 'address' && (
                  <span role="alert" className="mt-1 block text-xs font-medium text-danger">{t('delivery.addressRequired')}</span>
                )}
              </label>
            </div>
          )}

          {/* Note for the kitchen */}
          <label className="mt-4 block pb-1">
            <span className="text-sm font-semibold text-charcoal">{t('note.label')}</span>
            <textarea
              value={note}
              onChange={(event) => onNoteChange(event.target.value.slice(0, 300))}
              maxLength={300}
              rows={2}
              disabled={placing}
              placeholder={t('note.placeholder')}
              className={`${FIELD} resize-none ${fieldBorder(false)}`}
            />
          </label>
        </div>

        <div className="border-t border-edge px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          {error && (
            <p role="alert" className="mb-3 rounded-2xl bg-danger/10 px-4 py-2.5 text-sm font-medium leading-relaxed text-danger">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={placing}
              className="flex-1 rounded-2xl border border-edge bg-surface py-3 text-sm font-semibold text-charcoal shadow-soft transition hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('confirm.no')}
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={placing}
              className="flex-[1.4] rounded-2xl bg-brand py-3 text-sm font-semibold text-white shadow-brand transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {placing ? t('confirm.sending') : adding ? t('confirm.yesAdd') : t('confirm.yesPlace')}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
