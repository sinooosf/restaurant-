import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { useOrder } from '../../context/OrderContext'
import { useLanguage } from '../../i18n/LanguageContext'

export default function OrderStatusChip({ bottom }) {
  const { order, trackingVisible, showTracking } = useOrder()
  const { t } = useLanguage()

  // Only shown while the customer has an order but the status screen is hidden.
  const show = Boolean(order) && !trackingVisible

  const ready = order?.status === 'ready' || order?.status === 'completed'
  const label = ready ? t('order.chipReady') : t('order.chipProgress')

  // The cart bar is always at the bottom of the screen, so this button
  // sits just above it.
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="status-chip"
          type="button"
          onClick={showTracking}
          initial={{ opacity: 0, y: 16, scale: 0.92, x: '-50%' }}
          animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
          exit={{ opacity: 0, y: 16, scale: 0.92, x: '-50%' }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          style={{ bottom }}
          className={`absolute left-1/2 z-30 flex items-center gap-2 whitespace-nowrap rounded-full py-2 pe-2.5 ps-3.5 text-xs font-semibold text-white shadow-float ${
            ready ? 'bg-success' : 'bg-charcoal'
          }`}
        >
          <span aria-hidden="true" className={`h-2 w-2 animate-pulse rounded-full ${ready ? 'bg-white' : 'bg-brand'}`} />
          <span>
            {label} &middot; {t('order.viewStatus')}
          </span>
          <ChevronRight size={14} className="rtl:-scale-x-100" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}
