const LEGAL_LINKS = [
  { label: 'Məxfilik siyasəti', href: 'https://fitnest.az/az/privacy' },
  { label: 'Şərtlər', href: 'https://fitnest.az/az/terms' },
  { label: 'FAQ', href: 'https://fitnest.az/az/faq' },
]

/** Login-style frame: content column on the left, brand photo on the right (lg+). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen bg-white text-[#011729] lg:grid-cols-2 dark:bg-[#011729] dark:text-white">
      <section className="flex min-h-screen flex-col px-6 py-8 sm:px-10">
        <div className="flex flex-1 items-center justify-center py-10">{children}</div>

        <nav aria-label="Hüquqi məlumat" className="flex justify-center gap-6 text-sm text-[#476c8c] dark:text-[#8fb1c6]">
          {LEGAL_LINKS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-[#14234b] dark:hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
      </section>

      <section className="relative m-4 hidden overflow-hidden rounded-[28px] bg-[#011729] lg:block">
        <img src="/brand/login-gym.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(1,23,41,0)_40%,rgba(1,23,41,0.85)_100%)]" />
        <span className="absolute top-6 right-6 flex size-14 items-center justify-center rounded-full bg-white shadow-lg">
          <img src="/brand/fitnest-mark.svg" alt="" width={30} height={30} />
        </span>
        <div className="absolute right-12 bottom-12 left-12">
          <p className="text-[52px] leading-[60px] font-light tracking-tight text-white">
            Bütün zallar,<br />bir <span className="font-bold">paneldə</span>
          </p>
        </div>
      </section>
    </main>
  )
}
