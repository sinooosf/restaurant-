import { Component, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, RotateCcw, Send, User } from 'lucide-react'
// Files in /public are referenced by URL, never imported.
const ChatbotAvatar = '/bot.png'
import { useCart } from '../../context/CartContext'
import FadeImage from '../ui/FadeImage'
import { getFinalPrice } from '../../data/menu'
import { useLanguage } from '../../i18n/LanguageContext'
import { quickQuestions, getBotResponse } from './chatbotResponses'

// If anything inside the chat ever throws, only the chat is dropped (and the
// panel simply closes) — the menu and the customer's cart keep working
// instead of the whole page going blank.
export class ChatbotBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('The chatbot crashed:', error)
    this.props.onCrash?.()
  }

  componentDidUpdate(previous) {
    // Let the customer try again the next time they open it.
    if (this.state.failed && this.props.open && !previous.open) {
      this.setState({ failed: false })
    }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function ChatbotPanel({
  open,
  onClose,
  onNavigateToCategory,
}) {
  const { t, lang } = useLanguage()
  // The greeting is stored as a marker so it always shows in the chosen language.
  const greeting = { id: 'greeting', from: 'bot', text: t('chat.greeting') }
  const [messages, setMessages] = useState([{ id: 'greeting', from: 'bot', greeting: true }])
  const [draft, setDraft] = useState('')
  const { addItem } = useCart()
  const scrollRef = useRef(null)
  const timers = useRef(new Set())

  // Cancel any reply that is still "typing" when the panel unmounts, so a
  // late timer can never update a component that is already gone.
  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((id) => clearTimeout(id))
      pending.clear()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const box = scrollRef.current
    if (!box) return

    box.scrollTo({ top: box.scrollHeight, behavior: 'auto' })
  }, [messages, open])

  function pushExchange(userText) {
    const userMessage = {
      id: `u-${Date.now()}`,
      from: 'user',
      text: userText,
    }

    const loadingMessage = {
      id: `loading-${Date.now()}`,
      from: 'bot',
      loading: true,
    }

    setMessages((prev) => [
      ...prev,
      userMessage,
      loadingMessage,
    ])

    const timerId = setTimeout(() => {
      timers.current.delete(timerId)

      let response
      try {
        response = getBotResponse(userText, lang)
      } catch (error) {
        console.error('Chatbot could not answer:', error)
        response = { text: t('chat.crash') }
      }

      const botMessage = {
        id: `b-${Date.now()}`,
        from: 'bot',
        ...response,
      }

      setMessages((prev) =>
        prev.map((message) =>
          message.id === loadingMessage.id
            ? botMessage
            : message
        )
      )
    }, 700)

    timers.current.add(timerId)
  }

  function handleQuickQuestion(question) {
    pushExchange(question)
  }

  function handleSubmit(event) {
    event.preventDefault()

    const trimmed = draft.trim()

    if (!trimmed) return

    pushExchange(trimmed)
    setDraft('')
  }

  function handleClear() {
    setMessages([{ id: 'greeting', from: 'bot', greeting: true }])
  }

  return (
    <AnimatePresence>
      {open && (
    <motion.div
      key="chatbot"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 z-[80] flex flex-col overflow-hidden bg-page will-change-[transform,opacity]"
    >

      {/* HEADER */}
      <header className="border-b border-edge bg-surface pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 pb-3">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('chat.close')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-charcoal shadow-card"
          >
            <ArrowLeft size={20} className="rtl:-scale-x-100" />
          </button>

          <img src={ChatbotAvatar} alt={t('chat.avatar')} className="h-12 w-12 shrink-0 object-contain" />

          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold text-charcoal">{t('chat.header')}</p>
            <p className="truncate text-xs text-muted">{t('chat.subheader')}</p>
          </div>

          <button
            type="button"
            onClick={handleClear}
            aria-label={t('chat.new')}
            title={t('chat.new')}
            className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-subtle"
          >
            <RotateCcw size={19} className="transition-transform duration-500 group-active:-rotate-[360deg]" />
          </button>
        </div>
      </header>

      {/* MESSAGES */}
      <div
        ref={scrollRef}
        className="mx-auto w-full max-w-xl flex-1 space-y-4 overflow-y-auto px-4 py-5"
      >
        {messages.map((message) => (
          <ChatBubble
            key={message.id}
            message={message.greeting ? greeting : message}
            onAdd={addItem}
            onView={onNavigateToCategory}
          />
        ))}
      </div>

      {/* QUICK QUESTIONS */}
      <div className="no-scrollbar mx-auto flex w-full max-w-xl shrink-0 gap-2 overflow-x-auto px-4 pb-3 pt-1">
        {quickQuestions(lang).map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => handleQuickQuestion(question)}
            className="shrink-0 rounded-full border border-edge bg-surface px-3.5 py-2 text-xs font-medium text-charcoal shadow-card transition hover:border-brand hover:text-brand"
          >
            {question}
          </button>
        ))}
      </div>

      {/* INPUT */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-xl items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-1"
      >
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t('chat.placeholder')}
          className="min-w-0 flex-1 rounded-full border border-edge bg-surface px-4 py-3 text-base text-heading shadow-card placeholder:text-faint transition focus:border-brand focus:outline-none"
        />

        <button
          type="submit"
          aria-label={t('chat.send')}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-brand transition hover:bg-brand-dark active:scale-95"
        >
          <Send size={17} className="rtl:-scale-x-100" />
        </button>
      </form>
    </motion.div>
      )}
    </AnimatePresence>
  )
}

function ChatBubble({ message, onAdd, onView }) {
  const { t, formatMoney, itemName } = useLanguage()
  const isUser = message.from === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`flex items-end gap-2 ${
        isUser ? 'flex-row-reverse' : ''
      }`}
    >
      {/* AVATAR */}
      {isUser ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-charcoal text-white">
          <User size={15} />
        </span>
      ) : (
        <div className="relative shrink-0">
          <img
            src={ChatbotAvatar}
            alt={t('chat.avatar')}
            className="relative h-8 w-8"
          />
        </div>
      )}

      {/* MESSAGE */}
      <div
        className={`max-w-[75%] rounded-2xl border px-3.5 py-2.5 text-sm shadow-card ${
          isUser
            ? 'rounded-ee-sm border-brand bg-brand text-white'
            : 'rounded-es-sm border-edge/70 bg-surface text-heading'
        }`}
      >

        {/* LOADING */}
        {message.loading ? (
          <div className="flex items-center gap-1.5 py-1">

            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-faint [animation-delay:-0.3s]" />

            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-faint [animation-delay:-0.15s]" />

            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-faint" />

          </div>
        ) : (
          <>
            <p className="whitespace-pre-line">{message.text}</p>

            {/* RICH CONTENT */}
            {message.richContent?.type === 'items' && (
              <div className="mt-2.5 space-y-2">
                {message.richContent.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-subtle p-1.5 text-heading"
                  >
                    <FadeImage
                      src={item.image}
                      alt={itemName(item)}
                      className="h-10 w-10 shrink-0 rounded-lg"
                    />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">
                        {itemName(item)}
                      </p>

                      <p className="text-[11px] text-muted">
                        {formatMoney(getFinalPrice(item))}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onView?.(item.categoryId)
                      }
                      className="rounded-full border border-edge bg-surface px-2 py-1 text-[11px] font-medium transition hover:border-brand"
                    >
                      {t('chat.view')}
                    </button>

                    <button
                      type="button"
                      onClick={() => onAdd(item.id)}
                      className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-brand-dark"
                    >
                      {t('chat.add')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  )
}
