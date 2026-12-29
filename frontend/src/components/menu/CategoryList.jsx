import { useEffect, useRef } from 'react'
import { Utensils } from 'lucide-react'
import FadeImage from '../ui/FadeImage'
import { useLanguage } from '../../i18n/LanguageContext'

export default function CategoryList({ categories, activeCategoryId, onSelect }) {
  const { categoryName } = useLanguage()
  const scrollRef = useRef(null)
  const itemRefs = useRef({})

  // Keep the selected category in view when the row is wider than the screen.
  useEffect(() => {
    const row = scrollRef.current
    const node = itemRefs.current[activeCategoryId]
    if (!row || !node || row.scrollWidth <= row.clientWidth) return

    // Move only the row (never the whole page).
    const rowBox = row.getBoundingClientRect()
    const box = node.getBoundingClientRect()
    row.scrollBy?.({ left: box.left + box.width / 2 - (rowBox.left + rowBox.width / 2), behavior: 'smooth' })
  }, [activeCategoryId])

  return (
    <nav
      ref={scrollRef}
      className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-4 short:pt-3 lg:justify-center"
    >
      {categories.map((category) => {
        const isActive = category.id === activeCategoryId
        const name = categoryName(category)

        return (
          <button
            key={category.id}
            ref={(node) => {
              itemRefs.current[category.id] = node
            }}
            type="button"
            onClick={() => onSelect(category.id)}
            aria-pressed={isActive}
            className="group flex min-w-[4.75rem] max-w-32 shrink-0 flex-col items-center gap-1.5 transition active:scale-95 short:min-w-[4.25rem] sm:min-w-28"
          >
            <span
              className={`flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-2xl p-2 shadow-card transition-colors duration-200 short:h-[4.25rem] short:w-[4.25rem] sm:h-28 sm:w-28 ${
                isActive ? 'bg-brand shadow-brand' : 'border border-edge/70 bg-surface group-hover:border-brand/50'
              }`}
            >
              {category.image ? (
                <FadeImage src={category.image} alt="" className="h-full w-full" imgClassName="object-contain drop-shadow-md" />
              ) : (
                <Utensils size={26} className={isActive ? 'text-white' : 'text-faint'} />
              )}
            </span>

            <span className={`max-w-full truncate text-center text-[13px] font-semibold short:text-xs sm:text-sm ${isActive ? 'text-brand' : 'text-charcoal'}`}>
              {name}
            </span>
            <span className={`-mt-1 h-[3px] rounded-full bg-brand transition-all duration-300 ${isActive ? 'w-10' : 'w-0'}`} />
          </button>
        )
      })}
    </nav>
  )
}
