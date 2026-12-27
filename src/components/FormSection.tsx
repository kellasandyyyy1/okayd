import type { ReactNode } from 'react'

/** Heading above the fields, or beside them on desktop so wide screens stay readable. */
export function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t py-6 first:border-t-0 first:pt-0 tablet:py-8 desktop:grid-cols-[240px_minmax(0,640px)] desktop:gap-12">
      <div className="grid content-start gap-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && <p className="max-w-[52ch] text-pretty text-muted">{hint}</p>}
      </div>
      <div className="steady-notes grid content-start gap-4">{children}</div>
    </section>
  )
}
