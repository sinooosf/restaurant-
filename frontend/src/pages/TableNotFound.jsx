import { Link } from 'react-router-dom'
import { VALID_TABLE_IDS, isOpenLink } from '../data/tables'
import { useLanguage } from '../i18n/LanguageContext'

export default function TableNotFound() {
  const { t } = useLanguage()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-page px-6 text-center">
      <p className="text-2xl font-extrabold text-charcoal">{t('table.notFound')}</p>
      <p className="max-w-xs text-sm text-muted">
        {t('table.notFoundText')}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {VALID_TABLE_IDS.filter((id) => !isOpenLink(id)).map((id) => (
          <Link
            key={id}
            to={`/table/${id}`}
            className="rounded-2xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-brand"
          >
            {t('common.table', { id })}
          </Link>
        ))}
      </div>
    </div>
  )
}
