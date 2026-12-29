import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { LANGUAGES, directionOf, translate } from '../../i18n/translate'
import { useSettings } from '../../data/settings'
import { BrandName, brandLogo } from '../brand/brand'

// "Choose your language" — shown first, before the menu.
// Three hexagon flags (English, French, and Arabic shown with the Saudi Arabia flag). Tapping one previews the
// screen's own text in that language; "Continue" applies it for the whole
// ordering session (Arabic also flips the layout right-to-left).
// The grid itself stays left-to-right on purpose so the hexagons do not jump
// around while the customer is choosing.

const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'

function UnionJack() {
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <clipPath id="flag-uk-s"><path d="M0,0 v30 h60 v-30 z" /></clipPath>
      <clipPath id="flag-uk-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
      <g clipPath="url(#flag-uk-s)">
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#flag-uk-t)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  )
}

function FrenchFlag() {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="1" height="2" fill="#0055A4" />
      <rect x="1" width="1" height="2" fill="#fff" />
      <rect x="2" width="1" height="2" fill="#EF4135" />
    </svg>
  )
}

// The flag of Saudi Arabia, from the picture supplied by the restaurant
// (public/flags/sa.jpg, already cropped to fit inside the hexagon).
function SaudiFlag() {
  return (
    <img
      src="/flags/sa.jpg"
      alt="Saudi Arabia"
      draggable="false"
      loading="eager"
      decoding="sync"
      className="h-full w-full object-cover"
    />
  )
}

const FLAGS = { en: UnionJack, fr: FrenchFlag, ar: SaudiFlag }

export default function LanguageChooser({ onContinue }) {
  const [selected, setSelected] = useState('en')
  const textDir = directionOf(selected)
  const tr = (key) => translate(selected, key)
  const site = useSettings()

  return (
    <div
      dir="ltr"
      className="absolute inset-0 z-50 flex flex-col items-center justify-between gap-6 overflow-y-auto bg-page px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-10 text-heading short:pt-5"
    >
      <div className="text-center" dir={textDir}>
        <img src={brandLogo(site.logo)} alt="" className="mx-auto h-20 w-20 object-contain short:h-14 short:w-14" />
        <p className="mt-1 text-2xl font-extrabold tracking-tight text-charcoal">
          <BrandName name={site.name} />
        </p>
        <h1 className="mt-6 text-2xl font-extrabold leading-tight tracking-tight text-charcoal short:mt-3">{tr('lang.title')}</h1>
        <p className="mx-auto mt-2 max-w-[17rem] text-sm text-muted">{tr('lang.subtitle')}</p>
        <div className="mx-auto mt-3 h-1 w-11 rounded-full bg-brand" />
      </div>

      <div className="grid w-full max-w-sm grid-cols-3 gap-3" role="radiogroup">
        {LANGUAGES.map((language, index) => {
          const Flag = FLAGS[language.code]
          const active = selected === language.code

          return (
            <motion.button
              key={language.code}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelected(language.code)}
              initial={{ opacity: 0, y: 18, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.08 * index, ease: [0.22, 1, 0.36, 1] }}
              whileTap={{ scale: 0.95 }}
              className={`relative flex flex-col items-center gap-3 rounded-3xl border-2 bg-surface px-2 py-4 shadow-card transition-colors duration-200 ${
                active ? 'border-brand' : 'border-transparent'
              }`}
            >
              <span className="relative block h-[72px] w-[62px]">
                {/* the flag, cut as a hexagon */}
                <span className="absolute inset-0 overflow-hidden bg-subtle" style={{ clipPath: HEX }}>
                  <Flag />
                </span>
              </span>

              <span className={`text-sm font-semibold ${active ? 'text-brand' : 'text-charcoal'}`}>{language.name}</span>

              {active && (
                <span className="absolute -end-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white shadow-brand">
                  <Check size={15} strokeWidth={3} />
                </span>
              )}
            </motion.button>
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => onContinue(selected)}
        dir={textDir}
        className="w-full max-w-sm shrink-0 rounded-2xl bg-brand py-4 text-base font-bold text-white shadow-brand transition hover:bg-brand-dark active:scale-[0.98]"
      >
        {tr('lang.continue')}
      </button>
    </div>
  )
}
