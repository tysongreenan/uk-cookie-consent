import { Check } from 'lucide-react'
import { SectionHead } from './section-head'

const LANGUAGES = [
  { code: 'EN', name: 'English', sample: 'We use cookies' },
  { code: 'FR', name: 'Français', sample: 'Nous utilisons des cookies' },
  { code: 'ES', name: 'Español', sample: 'Usamos cookies' },
  { code: 'DE', name: 'Deutsch', sample: 'Wir verwenden Cookies' },
  { code: 'PT', name: 'Português', sample: 'Utilizamos cookies' },
  { code: 'IT', name: 'Italiano', sample: 'Utilizziamo i cookie' },
  { code: 'NL', name: 'Nederlands', sample: 'Wij gebruiken cookies' },
  { code: 'SV', name: 'Svenska', sample: 'Vi använder cookies' },
  { code: 'DA', name: 'Dansk', sample: 'Vi bruger cookies' },
  { code: 'JA', name: '日本語', sample: 'Cookieの使用について' },
  { code: 'ZH', name: '中文', sample: '我们使用Cookie' },
  { code: 'KO', name: '한국어', sample: '쿠키를 사용합니다' },
  { code: 'AR', name: 'العربية', sample: 'نستخدم ملفات تعريف', rtl: true },
  { code: 'HI', name: 'हिन्दी', sample: 'हम कुकीज़ का उपयोग करते हैं' },
  { code: 'NB', name: 'Norsk', sample: 'Vi bruker informasjonskapsler' },
  { code: 'FI', name: 'Suomi', sample: 'Käytämme evästeitä' },
] as const

const POINTS = [
  'Detects the visitor’s browser language',
  'English and French plus 14 more',
  'Right-to-left text supported',
]

export function LanguageSectionV2() {
  return (
    <section id="languages" className="bg-background py-10 lg:py-14">
      <div className="mx-auto max-w-[1312px] px-5 md:px-8">
        <div className="rounded-3xl bg-[linear-gradient(120deg,#e3f2f4_0%,#eef7f2_50%,#fdf8ef_100%)] p-6 sm:p-10 lg:p-14">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
            <div>
              <SectionHead
                align="left"
                className="!mb-6 lg:!mb-6"
                title={<>One banner,<br />16 languages.</>}
                lede="Your cookie banner automatically detects your visitor's browser language and displays in their native tongue. No configuration needed — it just works."
              />
              <ul className="space-y-3">
                {POINTS.map((t) => (
                  <li key={t} className="flex items-center gap-3 text-[15px] text-foreground">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
              {LANGUAGES.map((lang) => (
                <div
                  key={lang.code}
                  className="flex flex-col gap-0.5 rounded-xl bg-white/90 p-3.5 shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)]"
                >
                  <span className="font-mono text-[11px] tracking-wide text-muted-foreground">{lang.code}</span>
                  <span className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{lang.name}</span>
                  <span
                    className="text-[12.5px] leading-snug text-muted-foreground"
                    dir={'rtl' in lang && lang.rtl ? 'rtl' : undefined}
                  >
                    {lang.sample}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
