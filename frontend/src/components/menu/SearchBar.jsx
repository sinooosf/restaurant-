import { Search, X } from 'lucide-react'
import { useLanguage } from '../../i18n/LanguageContext'

export default function SearchBar({ value, onChange }) {
  const { t } = useLanguage()

  return (
    <div className="relative z-10 -mt-6 flex h-14 items-center gap-3 rounded-full border border-edge/70 bg-surface px-5 shadow-card transition-colors focus-within:border-brand short:-mt-5 short:h-12 lg:mx-auto lg:max-w-2xl">
      <Search size={20} className="shrink-0 text-muted" />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={value}
        onChange={(event) => onChange(event.target.value.slice(0, 60))}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('')
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        aria-label={t('header.search')}
        placeholder={t('header.search')}
        // 16px text: anything smaller makes iPhones zoom in when tapped
        className="min-w-0 flex-1 bg-transparent text-base text-heading placeholder:text-faint focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('search.close')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-muted"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
