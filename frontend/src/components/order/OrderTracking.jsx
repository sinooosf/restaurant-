import { AnimatePresence, motion } from 'framer-motion'
import { BellRing, Check, ChefHat, Flame, X } from 'lucide-react'
import { useOrder } from '../../context/OrderContext'
import { useLanguage } from '../../i18n/LanguageContext'
import { DELIVERY_TABLE_ID, HOME_TABLE_ID } from '../../data/tables'
import CallWaiterButton from '../waiter/CallWaiterButton'

const STAGE_KEYS = {
  preparing: 'order.stage.preparing',
  almost: 'order.stage.almost',
  ready: 'order.stage.ready',
}

export default function OrderTracking() {
  const {
    order,
    stages,
    trackingVisible,
    hideTracking,
    cancel,
    finishOrder,
  } = useOrder()

  // The sheet gets everything through props (not from the context) so it
  // can still draw itself correctly while it slides away.
  return (
    <AnimatePresence>
      {order && trackingVisible && (
        <TrackingSheet
          key="tracking"
          order={order}
          stages={stages}
          hideTracking={hideTracking}
          cancel={cancel}
          finishOrder={finishOrder}
        />
      )}
    </AnimatePresence>
  )
}

function TrackingSheet({
  order,
  stages,
  hideTracking,
  cancel,
  finishOrder,
}) {
  const { t, formatMoney, itemName, tableLabel } = useLanguage()
  const isCancelled = order.status === 'cancelled'
  // "completed" is the staff closing a ready order — to the customer it is still "ready".
  const isReady = order.status === 'ready' || order.status === 'completed'
  const isFinished = isCancelled || isReady

  const stageIndex = isReady ? stages.length - 1 : stages.indexOf(order.status)

  const fillPercent =
    stageIndex <= 0
      ? 0
      : (stageIndex / (stages.length - 1)) * 100

  // Only Preparing allows cancelling or adding more.
  const canModifyOrder = order.status === 'preparing'

  const subtitle = isCancelled
    ? t('order.sub.cancelled')
    : isReady
      ? t('order.sub.ready')
      : t('order.sub.progress')

  const title = isCancelled
    ? t('order.title.cancelled')
    : isReady
      ? t('order.title.ready')
      : order.status === 'almost'
        ? t('order.title.almost')
        : t('order.title.progress')

  // What happens next, in one line.
  const tableId = String(order.tableId)
  const next =
    tableId === DELIVERY_TABLE_ID
      ? t('order.next.delivery')
      : tableId === HOME_TABLE_ID
        ? t('order.next.home')
        : t('order.next.table', { id: tableId })

  const [HeroIcon, heroColors] = isCancelled
    ? [X, 'bg-danger/10 text-danger']
    : isReady
      ? [BellRing, 'bg-success/10 text-success']
      : order.status === 'almost'
        ? [Flame, 'bg-warning/15 text-warning']
        : [ChefHat, 'bg-brand-soft text-brand']

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 z-50 flex items-end justify-center bg-charcoal/45 sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ y: 70, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 70, opacity: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        // stops below the header, so its buttons stay reachable
        className="relative max-h-[calc(100%-4.5rem)] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-float sm:rounded-3xl"
      >

        {/* The order's number, top-left (top-right in Arabic) — the same "#22"
            the restaurant sees on its dashboard, so customer and staff can
            talk about the same order. */}
        {order.number != null && (
          <span
            aria-label={t('order.number', { n: order.number })}
            className="absolute start-5 top-5 rounded-full bg-subtle px-3 py-1 text-sm font-bold leading-none text-charcoal"
          >
            <bdi>#{order.number}</bdi>
          </span>
        )}

        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <span className={`flex h-16 w-16 items-center justify-center rounded-full ${heroColors}`}>
            <HeroIcon size={30} />
          </span>

          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
            {tableLabel(order.tableId)} &middot; {subtitle}
          </p>

          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-charcoal">{title}</h2>

          {!isFinished && <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">{next}</p>}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* PROGRESS (or the cancelled message) */}
        {/* ------------------------------------------------------------- */}

        {isCancelled ? (
          <p className="mt-3 px-2 text-center text-sm leading-relaxed text-muted">{t('order.cancelledText')}</p>
        ) : (
          <div className="relative mt-6 px-2">

            {/* The line runs from the middle of the first circle to the middle of
                the last one. Three equal columns keep the circles in the same
                places whatever the language (French labels are longer). */}
            <span aria-hidden="true" className="absolute inset-x-[16.667%] top-4 h-1 rounded-full bg-edge">
              <span
                className="block h-full rounded-full bg-success transition-all duration-700"
                style={{ width: `${fillPercent}%` }}
              />
            </span>

            <ol className="relative grid grid-cols-3">
              {stages.map((stage, index) => {
                const done = index < stageIndex || isReady
                const current = index === stageIndex && !isReady

                return (
                  <li key={stage} aria-current={current ? 'step' : undefined} className="flex min-w-0 flex-col items-center gap-2">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                        done
                          ? 'bg-success text-white'
                          : current
                            ? 'bg-brand text-white ring-4 ring-brand/20'
                            : 'border-2 border-edge bg-surface text-faint'
                      }`}
                    >
                      {done ? <Check size={17} /> : index + 1}
                    </span>

                    <span
                      className={`text-center text-xs leading-tight ${
                        current ? 'font-bold text-heading' : done ? 'font-medium text-charcoal' : 'text-faint'
                      }`}
                    >
                      {t(STAGE_KEYS[stage])}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* ORDER ITEMS */}
        {/* ------------------------------------------------------------- */}

        <div className={`mt-6 rounded-2xl bg-subtle p-4 shadow-soft ${isCancelled ? 'opacity-60' : ''}`}>
          <div className="max-h-40 space-y-1.5 overflow-y-auto">
            {order.items.map((line, index) => (
              <div key={`${line.id}-${index}`} className="flex justify-between gap-3 text-sm text-charcoal">
                <span className="truncate">
                  {line.quantity} &times; {itemName(line)}
                </span>
                <span className="shrink-0 font-medium">{formatMoney(line.unitPrice * line.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex justify-between border-t border-edge pt-3 text-base font-extrabold text-heading">
            <span>{t('order.total')}</span>
            <span>{formatMoney(order.total)}</span>
          </div>
        </div>

        {order.address && (
          <p className="mt-3 rounded-2xl border border-edge px-4 py-2.5 shadow-soft text-sm leading-relaxed text-muted">
            <span className="font-semibold text-charcoal">{t('delivery.to')}: </span>
            <bdi className="whitespace-pre-line">{order.address}</bdi>
            {order.phone && <bdi dir="ltr" className="block">{order.phone}</bdi>}
          </p>
        )}

        {order.note && (
          <p className="mt-3 rounded-2xl border border-edge px-4 py-2.5 shadow-soft text-sm leading-relaxed text-muted">
            <span className="font-semibold text-charcoal">{t('note.yours')}: </span>
            <bdi className="whitespace-pre-line">{order.note}</bdi>
          </p>
        )}

        {/* Waiting for the food? The waiter can be called from here too. */}
        {!isFinished && <CallWaiterButton variant="inline" className="mt-4" />}

        {/* ------------------------------------------------------------- */}
        {/* ACTIONS */}
        {/* ------------------------------------------------------------- */}

        {isFinished ? (
          // Ready or Cancelled: the customer closes it themselves.
          <button
            type="button"
            onClick={finishOrder}
            className="mt-5 w-full rounded-2xl bg-brand py-3.5 text-sm font-semibold text-white shadow-brand transition hover:bg-brand-dark"
          >
            {isReady ? t('order.done') : t('order.close')}
          </button>
        ) : (
          <>
            <div className="mt-4 flex gap-3">
              {/* CANCEL */}
              <button
                type="button"
                onClick={cancel}
                disabled={!canModifyOrder}
                className={`flex-1 rounded-2xl border py-3 text-sm font-semibold transition ${
                  canModifyOrder
                    ? 'border-danger/40 text-danger shadow-soft hover:bg-danger/5'
                    : 'cursor-not-allowed border-edge text-faint/70'
                }`}
              >
                {t('order.cancel')}
              </button>

              {/* ADD MORE */}
              <button
                type="button"
                onClick={hideTracking}
                disabled={!canModifyOrder}
                className={`flex-1 rounded-2xl py-3 text-sm font-semibold transition ${
                  canModifyOrder
                    ? 'bg-brand text-white shadow-brand hover:bg-brand-dark'
                    : 'cursor-not-allowed bg-subtle text-faint'
                }`}
              >
                {t('order.addMore')}
              </button>
            </div>
            {!canModifyOrder && <p className="mt-2 text-center text-xs text-muted">{t('order.locked')}</p>}
          </>
        )}

      </motion.div>
    </motion.div>
  )
}
