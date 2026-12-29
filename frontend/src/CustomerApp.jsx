import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { OrderProvider } from './context/OrderContext'
import { WaiterProvider } from './context/WaiterContext'
import { CATEGORIES, MENU_ITEMS, loadMenuData } from './data/menu'
import { preloadImages } from './utils/preloadImages'
import { DELIVERY_PATH, HOME_PATH, loadTables } from './data/tables'
import { loadChatbotFaqs } from './components/chatbot/chatbotResponses'
import LanguageChooser from './components/layout/LanguageChooser'
import { LanguageProvider, useLanguage } from './i18n/LanguageContext'
import TablePage from './pages/TablePage'
import TableNotFound from './pages/TableNotFound'

// The customer-facing ordering flow — the QR code and the online links land
// here. It fills the screen: two dishes per row on a phone, up to four on a
// computer.
export default function CustomerApp() {
  return (
    <LanguageProvider scope="customer">
      <CustomerShell />
    </LanguageProvider>
  )
}

function CustomerShell() {
  const { setLang } = useLanguage()
  // The customer picks English / French / Arabic first.
  const [languageChosen, setLanguageChosen] = useState(false)
  const [dataLoaded, setDataLoaded] = useState(false)

  useEffect(() => {
    // The language screen's flag is fetched right away (not after the menu),
    // so it is already there when the screen appears.
    preloadImages(['/flags/sa.jpg'])

    Promise.all([loadMenuData(), loadTables(), loadChatbotFaqs()]).finally(() => {
      setDataLoaded(true)
      // Pictures download in the background: the menu never waits for them.
      preloadImages(['/images/hero.webp', '/bot.png', ...CATEGORIES.map((category) => category.image), ...MENU_ITEMS.map((item) => item.image)])
    })
  }, [])

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-page text-heading">
      {!languageChosen ? (
        <LanguageChooser
          onContinue={(code) => {
            setLang(code)
            setLanguageChosen(true)
          }}
        />
      ) : !dataLoaded ? (
        <div role="status" className="flex h-full items-center justify-center">
          <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-edge border-t-brand" />
        </div>
      ) : (
        <CartProvider>
          <OrderProvider>
            <WaiterProvider>
            <Routes>
              <Route path="/" element={<Navigate to="/table/1" replace />} />
              <Route path="/table/:tableId" element={<TablePage />} />
              {/* The special link for customers ordering without a table */}
              <Route path={HOME_PATH} element={<TablePage />} />
              {/* The delivery link: orders with a phone number and an address */}
              <Route path={DELIVERY_PATH} element={<TablePage />} />
              <Route path="*" element={<TableNotFound />} />
            </Routes>
            </WaiterProvider>
          </OrderProvider>
        </CartProvider>
      )}
    </div>
  )
}

