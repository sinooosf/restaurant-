import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimation } from 'framer-motion'
import { ArrowRight, ChevronDown, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useCart } from '../../context/CartContext'
import FadeImage from '../ui/FadeImage'
import { useLanguage } from '../../i18n/LanguageContext'

export default function CartBar({
  onPlaceOrder,
  placing,
  placeLabel,
  // The list of dishes can be opened from outside (the cart button in the
  // header). If TablePage doesn't pass these, it opens/closes by itself.
  expanded: expandedProp,
  onToggleExpanded,
  // Called with the height of the closed bar, so the menu can leave exactly
  // enough room below its last row.
  onHeightChange,
}) {
  const { lines, totalCount, totalPrice, addItem, removeItem, removeLine } = useCart()
  const { t, formatMoney, itemName } = useLanguage()
  const [internalExpanded, setInternalExpanded] = useState(false)
  const barRef = useRef(null)
  const listRef = useRef(null)

  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar || !onHeightChange) return

    let frame = 0
    const report = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        // the height without the open list: the list floats over the menu
        const list = listRef.current?.getBoundingClientRect().height || 0
        onHeightChange(Math.ceil(bar.getBoundingClientRect().height - list))
      })
    }

    report()

    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(frame)

    const observer = new ResizeObserver(report)
    observer.observe(bar)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [onHeightChange])

  const isControlled = expandedProp !== undefined
  const expanded = isControlled ? expandedProp : internalExpanded

  function toggleExpanded() {
    if (isControlled) onToggleExpanded?.()
    else setInternalExpanded((prev) => !prev)
  }

  const canPlaceOrder = totalCount > 0 && !placing

  // Tapping anywhere outside the cart (or pressing Escape) closes the open
  // list. The header's cart button toggles by itself, so it is left alone
  // here, otherwise it would close and reopen at the same time.
  useEffect(() => {
    if (!expanded) return undefined
    function onOutside(event) {
      if (barRef.current?.contains(event.target)) return
      if (event.target.closest?.('[data-cart-toggle]')) return
      toggleExpanded()
    }
    function onKey(event) {
      if (event.key === 'Escape') toggleExpanded()
    }
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, isControlled, onToggleExpanded])

  async function handlePlaceOrder() {
    if (!canPlaceOrder) return

    try {
      await onPlaceOrder()
    } catch (error) {
      console.error('Failed to place order:', error)
    }
  }

  return (
    <>
      {/* dims the menu behind the open list */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            key="cart-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 bg-charcoal/45"
          />
        )}
      </AnimatePresence>

      <div
        ref={barRef}
        data-testid="cart-bar"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[45] flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      >
        <div className="pointer-events-auto w-full max-w-xl rounded-[1.75rem] border border-edge/70 bg-surface shadow-float">
          {/* THE OPEN CART (slides open and closed smoothly) */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                key="cart-list"
                ref={listRef}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 pb-2 pt-3">
                  <h2 className="text-lg font-extrabold text-charcoal">{t('cart.title')}</h2>
                  <button
                    type="button"
                    onClick={toggleExpanded}
                    aria-label={t('cart.close')}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-subtle text-muted"
                  >
                    <ChevronDown size={20} />
                  </button>
                </div>

                <div className="max-h-[45dvh] space-y-2 overflow-y-auto px-3 pb-3">
                  {totalCount === 0 ? (
                    <p className="rounded-2xl bg-subtle px-4 py-6 text-center text-sm text-muted">{t('cart.empty')}</p>
                  ) : (
                    lines.map(({ item, quantity, unitPrice, lineTotal }) => (
                      <SwipeRow key={item.id} onRemove={() => removeLine(item.id)}>
                        <FadeImage src={item.image} alt={itemName(item)} className="h-14 w-14 shrink-0 rounded-xl" />

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-heading">{itemName(item)}</p>
                          {quantity > 1 && <p className="text-[11px] text-faint">{t('history.each', { price: formatMoney(unitPrice) })}</p>}
                          <p className="text-sm font-bold text-brand">{formatMoney(lineTotal)}</p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() => removeLine(item.id)}
                            aria-label={t('cart.remove', { name: itemName(item) })}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-faint transition hover:text-danger"
                          >
                            <Trash2 size={16} />
                          </button>

                          <div className="flex items-center gap-1 rounded-full bg-subtle p-0.5">
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={t('item.removeOne', { name: itemName(item) })}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-charcoal shadow-card"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-5 text-center text-sm font-bold">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => addItem(item.id)}
                              aria-label={t('item.addAnother', { name: itemName(item) })}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-charcoal shadow-card"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                      </SwipeRow>
                    ))
                  )}
                </div>
                <div className="mx-4 h-px bg-edge" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* THE BAR. On narrow phones the total sits above the item count;
              with more room it reads "Your order | total". */}
          <div className="@container">
            <div className="flex items-center gap-2 p-2">
              <button type="button" onClick={toggleExpanded} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-charcoal text-white @[26rem]:h-12 @[26rem]:w-12">
                  <ShoppingCart size={20} />
                  {totalCount > 0 && (
                    <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-semibold ring-2 ring-surface">
                      {totalCount}
                    </span>
                  )}
                </span>

                {totalCount > 0 ? (
                  <span className="flex min-w-0 flex-1 flex-col-reverse @[22rem]:flex-row @[22rem]:items-center @[22rem]:gap-2 @[26rem]:gap-3">
                    <span className="min-w-0 @[22rem]:flex-1">
                      <span className="hidden truncate text-[13px] font-bold text-heading @[22rem]:block @[26rem]:text-sm">{t('cart.barTitle')}</span>
                      <span className="block truncate text-xs text-muted">{t('common.items', { count: totalCount })}</span>
                    </span>
                    <span aria-hidden="true" className="hidden h-9 w-px shrink-0 bg-edge @[22rem]:block" />
                    <span className="shrink-0 whitespace-nowrap text-base font-extrabold text-heading @[26rem]:text-lg">{formatMoney(totalPrice)}</span>
                  </span>
                ) : (
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-heading">{t('cart.emptyTitle')}</span>
                    <span className="block truncate text-xs text-muted">{t('cart.emptyHint')}</span>
                  </span>
                )}
              </button>

              {totalCount > 0 && (
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={!canPlaceOrder}
                  className="flex h-12 shrink-0 items-center gap-1 rounded-2xl bg-brand px-3 text-[13px] font-semibold text-white shadow-brand transition hover:bg-brand-dark disabled:opacity-60 @[26rem]:gap-1.5 @[26rem]:px-5 @[26rem]:text-sm"
                >
                  {placing ? t('cart.wait') : placeLabel || t('cart.place')}
                  <ArrowRight size={16} className="shrink-0 rtl:-scale-x-100" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// A dish line you can swipe left or right to remove it, like dismissing a
// notification: a red trash can shows behind it, and letting go past the
// halfway mark (or with a quick flick) deletes the dish.
const SWIPE_DISTANCE = 90
const SWIPE_SPEED = 500

function SwipeRow({ children, onRemove }) {
  const controls = useAnimation()
  const [dragging, setDragging] = useState(false)

  async function handleDragEnd(_event, info) {
    setDragging(false)
    const far = Math.abs(info.offset.x) > SWIPE_DISTANCE
    const flick = Math.abs(info.velocity.x) > SWIPE_SPEED && Math.abs(info.offset.x) > 30
    if (far || flick) {
      const direction = info.offset.x > 0 ? 1 : -1
      await controls.start({ x: direction * 420, opacity: 0, transition: { duration: 0.18 } })
      onRemove()
    } else {
      controls.start({ x: 0, transition: { type: 'spring', stiffness: 500, damping: 35 } })
    }
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl ${dragging ? 'bg-danger' : ''}`}>
      {/* The trash can waiting behind the dish, on both sides */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-between px-4 text-white transition-opacity ${dragging ? 'opacity-100' : 'opacity-0'}`}
      >
        <Trash2 size={18} />
        <Trash2 size={18} />
      </span>

      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.9}
        animate={controls}
        onDragStart={() => setDragging(true)}
        onDragEnd={handleDragEnd}
        data-testid="swipe-row"
        className="relative flex touch-pan-y items-center gap-3 rounded-2xl border border-edge bg-surface p-2 shadow-soft"
      >
        {children}
      </motion.div>
    </div>
  )
}
