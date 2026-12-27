import { useCallback, useEffect, useState } from 'react'
import { Trash2, UsersRound } from 'lucide-react'
import { useLanguage } from '../../i18n/LanguageContext'
import { useAdminAuth } from '../AdminAuthContext'
import { SHARED_ROLES } from '../roles'
import { adminCreateStaff, adminDeleteStaff, adminFetchStaff } from '../../services/api'
import { Card, ErrorBanner, Field, GhostButton, Modal, PageTop, PrimaryButton, Spinner } from '../components/ui'

const EMPTY = { name: '', role: 'waiter', email: '', password: '' }
const emailFor = (name) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  return slug ? `${slug}@redcat.com` : ''
}

export default function AdminStaff() {
  const { password } = useAdminAuth()
  const { t } = useLanguage()
  const [staff, setStaff] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(null)

  const load = useCallback(
    () => adminFetchStaff(password).then(setStaff).catch((err) => setError(err.message)),
    [password],
  )
  useEffect(() => { load() }, [load])

  const change = (key, value) => setForm((f) => ({
    ...f,
    [key]: value,
    // The email follows the name until someone types their own.
    ...(key === 'name' && f.email === emailFor(f.name) ? { email: emailFor(value) } : {}),
  }))

  async function run(action) {
    setBusy(true)
    setError('')
    setAdded('')
    try {
      await action()
      await load()
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  function hire(event) {
    event.preventDefault()
    run(async () => {
      const person = await adminCreateStaff(password, form)
      setForm({ ...EMPTY, role: form.role })
      setAdded(person.name)
    })
  }

  const fire = () => {
    const { id } = leaving
    setLeaving(null)
    run(() => adminDeleteStaff(password, id))
  }

  const input = (key, props) => (
    <Field label={t(`admin.staff.${key}`)} hint={key === 'password' ? t('admin.staff.passwordHint') : undefined}>
      <input className="input" required value={form[key]} onChange={(e) => change(key, e.target.value)} {...props} />
    </Field>
  )

  return (
    <div className="space-y-6">
      <PageTop icon={<UsersRound size={34} />} title={t('admin.staff.title')} subtitle={t('admin.staff.subtitle')} />
      <ErrorBanner message={error} onClose={() => setError('')} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <form onSubmit={hire} className="space-y-4">
            <h2 className="text-base font-semibold text-white">{t('admin.staff.add')}</h2>
            {input('name', { maxLength: 40 })}
            <Field label={t('admin.staff.job')}>
              <select className="input" value={form.role} onChange={(e) => change('role', e.target.value)}>
                {SHARED_ROLES.map((role) => <option key={role} value={role}>{t(`admin.login.role.${role}`)}</option>)}
              </select>
            </Field>
            {input('email', { type: 'email', maxLength: 120, autoComplete: 'off' })}
            {input('password', { minLength: 6, maxLength: 100, autoComplete: 'new-password' })}
            <PrimaryButton type="submit" disabled={busy}>{busy ? t('admin.staff.saving') : t('admin.staff.submit')}</PrimaryButton>
            {added && <p role="status" className="text-sm text-emerald-400">{t('admin.staff.added', { name: added })}</p>}
          </form>
        </Card>

        <div className="space-y-4">
          {!staff ? (
            !error && <div className="flex justify-center py-12"><Spinner /></div>
          ) : (
            SHARED_ROLES.map((role) => {
              const list = staff.filter((person) => person.role === role)
              return (
                <Card key={role} className="p-5">
                  <h2 className="text-base font-semibold text-white">{t(`admin.login.role.${role}`)} ({list.length})</h2>
                  {!list.length && <p className="mt-3 text-sm text-white/45">{t('admin.staff.empty')}</p>}
                  <ul className="mt-2 divide-y divide-white/[0.06]">
                    {list.map((person) => (
                      <li key={person.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">{person.name}</p>
                          <p className="truncate text-xs text-white/45" dir="ltr">{person.email}</p>
                        </div>
                        <GhostButton
                          disabled={busy}
                          onClick={() => setLeaving(person)}
                          aria-label={`${t('admin.staff.remove')} ${person.name}`}
                          className="!border-red-500/30 !px-3 !text-red-300"
                        >
                          <Trash2 size={16} />
                        </GhostButton>
                      </li>
                    ))}
                  </ul>
                </Card>
              )
            })
          )}
        </div>
      </div>

      {leaving && (
        <Modal title={t('admin.staff.remove')} onClose={() => setLeaving(null)}>
          <p className="text-sm text-white/80">{t('admin.staff.confirm', { name: leaving.name })}</p>
          <div className="mt-5 flex justify-end gap-2">
            <GhostButton onClick={() => setLeaving(null)}>{t('admin.staff.cancel')}</GhostButton>
            <PrimaryButton onClick={fire}>{t('admin.staff.remove')}</PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  )
}
