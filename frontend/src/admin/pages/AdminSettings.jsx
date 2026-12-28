import { useEffect, useState } from 'react'
import { Phone, Settings, Store, Upload } from 'lucide-react'
import { useLanguage } from '../../i18n/LanguageContext'
import { useAdminAuth } from '../AdminAuthContext'
import { adminSaveSettings, adminUploadImage, fetchSettings, resolveImage } from '../../services/api'
import { setSettings } from '../../data/settings'
import { brandLogo } from '../brand'
import StaffSection from '../components/StaffSection'
import { prepareImage } from '../../utils/prepareImage'
import { Card, CardTitle, ErrorBanner, Field, GhostButton, PageTop, PrimaryButton, Spinner } from '../components/ui'

const CONTACT = ['phone', 'email', 'address', 'hours']

export default function AdminSettings() {
  const { password, staff } = useAdminAuth()
  // The manager only looks after the staff; the rest is the owner's.
  const owner = (staff?.role || 'owner') === 'owner'
  const { t } = useLanguage()
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  // Fetched here (not from the cache) so a failed load can never be saved back.
  useEffect(() => {
    if (owner) fetchSettings().then(setForm).catch((err) => setError(err.message))
  }, [owner])

  const change = (key, value) => {
    setSaved(false)
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function chooseLogo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const blob = await prepareImage(file, { keepTransparency: true })
      const { image } = await adminUploadImage(password, blob)
      change('logo', resolveImage(image))
    } catch (err) {
      setError(err.code ? t('admin.settings.badImage') : err.message)
    }
    setBusy(false)
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const next = await adminSaveSettings(password, form)
      setForm(next)
      setSettings(next)
      setSaved(true)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  const input = (key, maxLength) => (
    <Field key={key} label={t(`admin.settings.${key}`)}>
      <input className="input" maxLength={maxLength} required={key === 'name'} value={form[key]} onChange={(e) => change(key, e.target.value)} />
    </Field>
  )

  return (
    <div className="space-y-6">
      <PageTop icon={<Settings size={34} />} title={t('admin.settings.title')} subtitle={t(owner ? 'admin.settings.subtitle' : 'admin.staff.subtitle')} />
      <ErrorBanner message={error} onClose={() => setError('')} />

      {owner && (!form ? (
        !error && <div className="flex justify-center py-24"><Spinner /></div>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-4 sm:p-5">
              <CardTitle tone="orange" icon={<Store size={20} />} title={t('admin.settings.brand')} />
              {input('name', 60)}
              {input('tagline', 80)}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-fg/55">{t('admin.settings.logo')}</span>
                <div className="flex flex-wrap items-center gap-3">
                  <img src={brandLogo(form.logo)} alt="" className="h-20 w-20 rounded-xl border border-fg/10 bg-fg/5 object-contain p-1" />
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-fg/15 px-4 py-2.5 text-sm text-fg hover:bg-fg/5">
                    <Upload size={15} /> {t('admin.settings.upload')}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={chooseLogo} />
                  </label>
                  {form.logo !== '/logo.png' && <GhostButton onClick={() => change('logo', '/logo.png')}>{t('admin.settings.reset')}</GhostButton>}
                </div>
                <p className="mt-1 text-[11px] text-fg/30">{t('admin.settings.logoHint')}</p>
              </div>
            </Card>

            <Card className="space-y-4 p-4 sm:p-5">
              <CardTitle tone="teal" icon={<Phone size={20} />} title={t('admin.settings.contact')} />
              <p className="text-xs text-fg/45">{t('admin.settings.contactHint')}</p>
              {CONTACT.map((key) => input(key, key === 'address' ? 200 : key === 'phone' ? 40 : 120))}
            </Card>
          </div>

          <div className="flex items-center gap-3">
            <PrimaryButton type="submit" disabled={busy}>{busy ? t('admin.settings.saving') : t('admin.settings.save')}</PrimaryButton>
            {saved && <span role="status" className="text-sm text-emerald-600">{t('admin.settings.saved')}</span>}
          </div>
        </form>
      ))}

      <StaffSection />
    </div>
  )
}
