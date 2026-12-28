import type { ReactNode } from 'react'

type Props = {
  title: string
  actions?: ReactNode
  footer?: ReactNode
  /** Filling the page: the content keeps a readable width in the middle. */
  wide?: boolean
  children: ReactNode
}

/** Fills its parent: fixed header and footer, scrolling body. */
export function Panel({ title, actions, footer, wide, children }: Props) {
  return (
    <section aria-label={title} className="flex h-full min-h-0 flex-col bg-surface">
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b py-1 pr-2 pl-4 tablet:pl-6">
        <h2 className="text-base font-semibold">{title}</h2>
        {actions}
      </header>
      <PanelBody footer={footer} wide={wide}>{children}</PanelBody>
    </section>
  )
}

export function PanelBody({ children, footer, wide }: Pick<Props, 'children' | 'footer' | 'wide'>) {
  const column = wide ? 'mx-auto max-w-[45rem]' : undefined
  return (
    <>
      <div data-toast-area className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 tablet:px-6">
        <div data-panel-body className={column}>
          {children}
        </div>
      </div>
      {footer && (
        <footer className="shrink-0 border-t px-4 py-3 tablet:px-6">
          <div data-panel-body className={column}>
            {footer}
          </div>
        </footer>
      )}
    </>
  )
}
