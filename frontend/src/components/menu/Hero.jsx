import { useSettings } from '../../data/settings'
import { useLanguage } from '../../i18n/LanguageContext'

// The top of the menu: the big question and a food picture. To use your own
// picture, replace public/images/hero.webp (a cut-out with a see-through
// background looks best). The small line under the headline is the "tagline"
// from the dashboard's Settings page.
const HERO_IMAGE = '/images/hero.webp'

export default function Hero() {
  const { t } = useLanguage()
  const site = useSettings()
  const second = t('hero.line2')

  return (
    // overflow-x-clip: the picture runs off the side without widening the page
    <section className="relative -mx-4 flex min-h-[10.5rem] items-center overflow-x-clip px-4 pb-8 pt-1 short:min-h-32 short:pb-6 sm:min-h-56 lg:min-h-72">
      {/* Soft shape and picture, on the far side of the text */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 flex w-[44%] justify-end sm:w-[42%]">
        <div className="absolute -end-6 top-0 h-[92%] w-full max-w-md lg:end-0 rounded-[48%_52%_40%_60%/55%_45%_55%_45%] bg-brand-soft" />
        <img
          src={HERO_IMAGE}
          alt=""
          className="absolute -end-5 top-[46%] h-auto w-full max-w-40 -translate-y-1/2 rounded-full shadow-float short:max-w-32 sm:end-10 sm:w-4/5 sm:max-w-52 lg:max-w-64"
        />
      </div>

      <div className="relative w-[64%] sm:w-[55%]">
        <h1 className="text-[1.75rem] font-extrabold leading-[1.12] tracking-tight text-charcoal min-[390px]:text-[2rem] short:text-2xl sm:text-4xl lg:text-5xl">
          {t('hero.line1')}
          <br />
          {second ? `${second} ` : ''}
          <span className="text-brand">{t('hero.accent')}</span>
        </h1>

        {site.tagline && <p className="mt-1.5 text-sm text-muted short:mt-1 short:text-xs sm:text-base">{site.tagline}</p>}

        <span className="mt-2 block h-1 w-11 rounded-full bg-brand" />
      </div>
    </section>
  )
}
