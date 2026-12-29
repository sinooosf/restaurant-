import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CATEGORIES,
  MENU_ITEMS,
  getItemsForCategory,
} from '../data/menu'
import { useTableId } from '../hooks/useTableId'
import { DELIVERY_TABLE_ID, tableLabel } from '../data/tables'
import { deliveryProblem } from '../utils/deliveryDetails'
import { useCart } from '../context/CartContext'
import { useOrder } from '../context/OrderContext'
import { useLanguage } from '../i18n/LanguageContext'
import { itemMatchesSearch } from '../i18n/menuText'
import { useWaiter } from '../context/WaiterContext'
import Header from '../components/layout/Header'
import Hero from '../components/menu/Hero'
import SearchBar from '../components/menu/SearchBar'
import CategoryList from '../components/menu/CategoryList'
import MenuSection from '../components/menu/MenuSection'
import ProductSheet from '../components/menu/ProductSheet'
import CartBar from '../components/cart/CartBar'
import CheckoutSheet from '../components/order/CheckoutSheet'
import OrderTracking from '../components/order/OrderTracking'
import OrderStatusChip from '../components/order/OrderStatusChip'
import CallWaiterButton from '../components/waiter/CallWaiterButton'
import ChatbotPanel, { ChatbotBoundary } from '../components/chatbot/ChatbotPanel'
import OrderHistoryPanel from '../components/history/OrderHistoryPanel'
import TableNotFound from './TableNotFound'
import { TableChecking, TableClosed, TableOffline } from './TableStatusScreens'

// The server's error messages are written in English. Recognise the common
// ones and show them in the customer's language; anything else gets a
// friendly generic message.
function friendlyOrderError(message, t) {
  const text = String(message || '')
  if (/not available right now/i.test(text)) return t('err.unavailable')
  if (/already (finished|started)|no longer/i.test(text)) return t('err.finished')
  if (/being cleaned|out of service/i.test(text)) return t('err.tableClosed')
  if (/phone/i.test(text)) return t('delivery.phoneInvalid')
  if (/address/i.test(text)) return t('delivery.addressRequired')
  if (/empty order|nothing to add/i.test(text)) return t('err.empty')
  return t('err.generic')
}

// Picked with "See all": every dish, category after category.
const ALL = 'all'

export default function TablePage() {
  const { tableId, status: tableStatus, retry: retryTable, closed: tableClosed } = useTableId()
  const { t } = useLanguage()
  const isDelivery = tableId === DELIVERY_TABLE_ID

  const [activeCategoryId, setActiveCategoryId] = useState(
    CATEGORIES[0]?.id ?? ''
  )

  const [searchTerm, setSearchTerm] = useState('')
  // The dish whose details are open (tap on its picture).
  const [openItem, setOpenItem] = useState(null)
  const closeItem = useCallback(() => setOpenItem(null), [])
  const scrollerRef = useRef(null)
  const searchRef = useRef(null)
  const browseRef = useRef(null)
  const [chatbotOpen, setChatbotOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  // The list of dishes in the cart bar (opened by the cart button in the header).
  const [cartOpen, setCartOpen] = useState(false)

  // Controls the "Is this your last order?" confirmation.
  const [confirmOrderOpen, setConfirmOrderOpen] = useState(false)

  const [placing, setPlacing] = useState(false)

  // The customer's optional note for the kitchen ("no onions"), typed in the
  // confirmation box and sent with the order.
  const [orderNote, setOrderNote] = useState('')

  // Delivery link only: the phone number and the address (written like a
  // note, several lines are fine). Both are required for the first order.
  const [deliveryPhone, setDeliveryPhone] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  // 'phone' | 'address' | null — which delivery field needs fixing.
  const [detailsProblem, setDetailsProblem] = useState(null)

  // Height of the closed cart bar at the bottom — the menu keeps that much
  // room below its last row.
  const [cartBarHeight, setCartBarHeight] = useState(84)
  const handleCartBarHeight = useCallback((height) => setCartBarHeight(height), [])

  // Shown inside the confirmation if the server refuses (e.g. the kitchen
  // already finished the order so nothing can be added anymore).
  const [orderError, setOrderError] = useState('')

  const cart = useCart()
  const order = useOrder()
  const { available: hasWaiter } = useWaiter()

  // True once the customer already has an order running: new dishes are
  // ADDED to that order instead of creating a second one.
  const addingToOrder = Boolean(order.order)

  // Coming to the order status screen leaves the search behind.
  const searchLocked = Boolean(order.order) && order.trackingVisible

  useEffect(() => {
    if (searchLocked) {
      setSearchTerm('')
      setOpenItem(null)
    }
  }, [searchLocked])

  // -------------------------------------------------------------------------
  // WHICH DISHES TO SHOW
  // -------------------------------------------------------------------------

  const term = searchTerm.trim()
  const showingAll = activeCategoryId === ALL

  const items = useMemo(() => {
    const bestFirst = (a, b) => Number(b.isBest) - Number(a.isBest)

    // search looks through every category (English, French or Arabic names)
    if (term) return MENU_ITEMS.filter((item) => itemMatchesSearch(item, term)).sort(bestFirst)
    if (activeCategoryId === ALL) return CATEGORIES.flatMap((category) => getItemsForCategory(category.id))
    return [...getItemsForCategory(activeCategoryId)].sort(bestFirst)
  }, [activeCategoryId, term])

  // Scrolls the page so that `ref` sits right under the header.
  function scrollUpTo(ref) {
    const scroller = scrollerRef.current
    const node = ref.current
    if (!scroller || !node) return
    const header = scroller.querySelector('header')?.offsetHeight || 0
    const top = node.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - header
    if (scroller.scrollTop > top || ref === searchRef) scroller.scrollTo?.({ top: Math.max(top, 0), behavior: 'smooth' })
  }

  function handleSearchChange(value) {
    // first letter typed: lift the search box to the top, so the results show
    // above the phone's keyboard
    if (value && !searchTerm) scrollUpTo(searchRef)
    setSearchTerm(value)
  }

  if (tableStatus === 'checking') return <TableChecking />
  if (tableStatus === 'offline') return <TableOffline onRetry={retryTable} />
  if (tableStatus !== 'valid') return <TableNotFound />

  // Staff closed this table. "Out of service" always shows its message. A
  // table "being cleaned" does not interrupt guests who already have an order
  // running, so they can still follow it.
  if (tableClosed === 'out_of_service' || (tableClosed && !order.order)) {
    return <TableClosed reason={tableClosed} tableLabel={tableLabel(tableId, t)} onRetry={retryTable} />
  }

  // -------------------------------------------------------------------------
  // CATEGORY
  // -------------------------------------------------------------------------

  function handleSelectCategory(categoryId) {
    setSearchTerm('')
    setActiveCategoryId(categoryId)
  }

  // -------------------------------------------------------------------------
  // CHATBOT
  // -------------------------------------------------------------------------

  function handleNavigateFromChat(categoryId) {
    handleSelectCategory(categoryId)
    setChatbotOpen(false)
    scrollUpTo(browseRef)
  }

  // -------------------------------------------------------------------------
  // PLACE ORDER
  // -------------------------------------------------------------------------

  // CartBar calls this FIRST.
  // We don't submit anything yet.
  function handleRequestPlaceOrder() {
    if (cart.totalCount === 0 || placing) {
      return
    }

    setOrderError('')
    setDetailsProblem(null)
    setConfirmOrderOpen(true)
  }

  // User clicked NO.
  // Simply close the confirmation and keep shopping.
  function handleContinueShopping() {
    setOrderError('')
    setDetailsProblem(null)
    setConfirmOrderOpen(false)
  }

  // User clicked YES.
  // THIS is where the real order is submitted.
  async function handleConfirmPlaceOrder() {
    if (cart.totalCount === 0 || placing) {
      return
    }

    // A delivery order cannot be sent without a phone number and an address
    // (adding dishes to an order that is already placed needs neither).
    const needsDetails = isDelivery && !order.order
    if (needsDetails) {
      const problem = deliveryProblem({ phone: deliveryPhone, address: deliveryAddress })
      if (problem) {
        setDetailsProblem(problem)
        return
      }
    }

    setPlacing(true)
    setOrderError('')
    setDetailsProblem(null)

    try {
      if (order.order) {
        // Already ordering: add these dishes to the SAME order.
        await order.addToOrder(cart.lines, orderNote)
      } else {
        await order.placeOrder(
          tableId,
          cart.lines,
          orderNote,
          needsDetails ? { phone: deliveryPhone.trim(), address: deliveryAddress.trim() } : {}
        )
      }

      // Both of them open the tracking screen automatically.
      setOrderNote('')
      setDeliveryPhone('')
      setDeliveryAddress('')
      setConfirmOrderOpen(false)
      setCartOpen(false)
    } catch (error) {
      console.error('Failed to send order:', error)
      setOrderError(friendlyOrderError(error?.message, t))
    } finally {
      setPlacing(false)
    }
  }

  // -------------------------------------------------------------------------
  // UI
  // -------------------------------------------------------------------------

  // room under the last row for the things that float over the menu
  const chipShown = Boolean(order.order) && !order.trackingVisible
  const bottomSpace = cartBarHeight + (hasWaiter ? 68 : 12) + (chipShown ? 46 : 0)

  return (
    <div className="relative flex h-full flex-col bg-page">

      {/* Everything under the chat is hidden while it is open, so the
          browser stops painting (and animating) a whole menu nobody can see. */}
      <div className={`flex min-h-0 flex-1 flex-col ${chatbotOpen || historyOpen ? 'invisible' : ''}`}>

        {/* The page scrolls here; the header stays on top. */}
        <div ref={scrollerRef} data-testid="menu-scroller" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <Header
            tableId={tableId}
            onOpenCart={() => setCartOpen((open) => !open)}
            onOpenChatbot={() => setChatbotOpen(true)}
            onOpenHistory={() => setHistoryOpen(true)}
          />

          <main className="mx-auto w-full max-w-5xl px-4" style={{ paddingBottom: bottomSpace + 16 }}>
            <Hero />

            <div ref={searchRef}>
              <SearchBar value={searchTerm} onChange={handleSearchChange} />
            </div>

            <div ref={browseRef}>
              {!term && (
                <CategoryList
                  categories={CATEGORIES}
                  activeCategoryId={activeCategoryId}
                  onSelect={handleSelectCategory}
                />
              )}
            </div>

            {/* while searching the page stays tall, so it can't jump around */}
            <div className={term ? 'min-h-[70dvh]' : ''}>
              <MenuSection
                title={term ? t('search.results') : t('menu.title')}
                items={items}
                resetKey={term ? 'search' : activeCategoryId}
                showAllLabel={term ? null : showingAll ? t('menu.showLess') : t('menu.seeAll')}
                onToggleAll={() => setActiveCategoryId(showingAll ? CATEGORIES[0]?.id ?? '' : ALL)}
                onOpenItem={setOpenItem}
              />
            </div>
          </main>
        </div>

        {/* CART */}
        <CartBar
          onPlaceOrder={handleRequestPlaceOrder}
          placing={placing}
          expanded={cartOpen}
          onToggleExpanded={() => setCartOpen((open) => !open)}
          onHeightChange={handleCartBarHeight}
          placeLabel={addingToOrder ? t('cart.addToOrder') : t('cart.place')}
        />

        {/* "Order in progress" button, for when the tracking screen is hidden */}
        <OrderStatusChip bottom={cartBarHeight + 4} />

        {/* CALL WAITER — always visible, just above the cart bar. When the
            "order in progress" button is showing it sits one step higher. */}
        <CallWaiterButton style={{ bottom: cartBarHeight + 6 + (chipShown ? 46 : 0) }} />

        {/* ORDER TRACKING */}
        <OrderTracking />

        {/* DISH DETAILS */}
        <ProductSheet item={openItem} onClose={closeItem} />

      </div>

      {/* CHATBOT */}
      <ChatbotBoundary open={chatbotOpen} onCrash={() => setChatbotOpen(false)}>
        <ChatbotPanel
          open={chatbotOpen}
          onClose={() => setChatbotOpen(false)}
          onNavigateToCategory={handleNavigateFromChat}
        />
      </ChatbotBoundary>

      {/* ORDER HISTORY */}
      <OrderHistoryPanel open={historyOpen} onClose={() => setHistoryOpen(false)} />

      {/* LAST STEP before the order is sent */}
      <CheckoutSheet
        open={confirmOrderOpen}
        tableId={tableId}
        adding={addingToOrder}
        placing={placing}
        error={orderError}
        note={orderNote}
        onNoteChange={setOrderNote}
        phone={deliveryPhone}
        onPhoneChange={(value) => {
          setDeliveryPhone(value)
          if (detailsProblem === 'phone') setDetailsProblem(null)
        }}
        address={deliveryAddress}
        onAddressChange={(value) => {
          setDeliveryAddress(value)
          if (detailsProblem === 'address') setDetailsProblem(null)
        }}
        problem={detailsProblem}
        onClose={handleContinueShopping}
        onConfirm={handleConfirmPlaceOrder}
      />

    </div>
  )
}
