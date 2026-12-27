import { motion } from 'motion/react'
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '../lib/cx'

type Tab = { id: string; label: string; count?: number; content: ReactNode }

export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0]?.id)
  const base = useId()
  const list = useRef<HTMLDivElement>(null)

  function onKeyDown(event: KeyboardEvent) {
    const index = tabs.findIndex((tab) => tab.id === active)
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(tabs[next].id)
    list.current?.querySelectorAll<HTMLElement>('[role=tab]')[next].focus()
  }

  return (
    <div>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex overflow-x-auto border-b [scrollbar-width:none]">
        {tabs.map((tab) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${base}-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${base}-${tab.id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              className={cx(
                'relative flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-medium transition-colors focus-visible:-outline-offset-2',
                selected ? 'text-ink' : 'text-muted desktop:hover:text-ink',
              )}
            >
              {tab.label}
              {tab.count !== undefined && <span className="text-xs text-muted tabular-nums">{tab.count}</span>}
              {selected && (
                <motion.span layoutId={`${base}-line`} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-x-0 bottom-0 h-0.5 bg-ink" />
              )}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} role="tabpanel" id={`${base}-${tab.id}-panel`} aria-labelledby={`${base}-${tab.id}`} hidden={tab.id !== active} tabIndex={0} className="pt-4">
          {tab.content}
        </div>
      ))}
    </div>
  )
}
