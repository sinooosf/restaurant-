import { BellRing, Check, LoaderCircle } from 'lucide-react'
import { useWaiter } from '../../context/WaiterContext'
import { useLanguage } from '../../i18n/LanguageContext'

// One button, two looks:
//   variant="floating"  a white pill that stays on the menu screen
//   variant="inline"    a full-width row inside the order status sheet
export default function CallWaiterButton({ variant = 'floating', style, className = '' }) {
  const { available, status, call } = useWaiter()
  const { t } = useLanguage()

  if (!available) return null

  const busy = status === 'sending'
  const waiting = status === 'waiting'
  const answered = status === 'answered'
  const failed = status === 'error'

  const label = busy
    ? t('waiter.calling')
    : waiting
      ? t('waiter.waiting')
      : answered
        ? t('waiter.came')
        : failed
          ? t('waiter.retry')
          : t('waiter.call')

  const icon = busy ? (
    <LoaderCircle size={19} className="animate-spin" />
  ) : answered ? (
    <Check size={19} />
  ) : (
    <BellRing size={19} className={status === 'idle' ? 'animate-[wiggle_2.4s_ease-in-out_infinite] motion-reduce:animate-none' : ''} />
  )

  // the round badge behind the bell tells the state at a glance
  const badge = answered ? 'bg-success' : failed ? 'bg-danger' : waiting || busy ? 'bg-teal' : 'bg-charcoal'

  const circle = (
    <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${badge}`}>
      {icon}
      {status === 'idle' && <span aria-hidden="true" className="absolute end-0 top-0 h-3 w-3 rounded-full bg-brand ring-2 ring-surface" />}
    </span>
  )

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={call}
        disabled={busy || waiting}
        aria-live="polite"
        className={`flex w-full items-center justify-center gap-2.5 rounded-2xl border border-edge bg-surface py-1.5 text-sm font-semibold text-charcoal shadow-card transition disabled:cursor-default ${className}`}
      >
        {circle}
        {label}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={call}
      disabled={busy || waiting}
      aria-live="polite"
      style={style}
      className={`absolute end-3 z-[35] flex items-center gap-2.5 rounded-full border border-edge/70 bg-surface py-1.5 pe-5 ps-1.5 text-sm font-semibold text-charcoal shadow-float transition active:scale-95 disabled:cursor-default lg:end-8 ${className}`}
    >
      {circle}
      {label}
    </button>
  )
}
