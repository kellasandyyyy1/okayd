import { IconArrowLeft, IconArrowRight, IconRefresh } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Badge } from '../components/Badge'
import { Button, IconButton } from '../components/Button'
import { cx } from '../lib/cx'
import { Scene, StoryBar } from './Scene'
import { story } from './story'

/** How a project goes, one step at a time. Tap the bar, press Next or swipe the picture. */
export function Guide() {
  const [at, setAt] = useState(0)
  const last = at === story.length - 1
  const go = (to: number) => setAt(Math.max(0, Math.min(story.length - 1, to)))
  return (
    <section aria-label="How a project goes" className="@container">
      <div className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] card @2xl:grid-cols-2">
        <motion.div
          onPanEnd={(_, { offset }) => Math.abs(offset.x) > 40 && Math.abs(offset.x) > Math.abs(offset.y) && go(at + (offset.x < 0 ? 1 : -1))}
          className="touch-pan-y bg-fill/60 px-5 py-4 @2xl:order-last @2xl:content-center @2xl:p-8"
        >
          <Scene at={at} />
        </motion.div>
        <div className="flex flex-col gap-4 p-4 @2xl:justify-between @2xl:gap-8 @2xl:p-8">
          <StoryBar at={at} onPick={go} />
          {/* All of them share one place, so the card keeps its height from step to step. */}
          <div aria-live="polite" className="grid overflow-x-clip">
            {story.map(({ label, who, title, text }, index) => (
              <div key={label} className={cx('col-start-1 row-start-1 grid content-start justify-items-start gap-2 transition-[opacity,translate] duration-500', index === at ? '' : cx('invisible opacity-0', index < at ? '-translate-x-6' : 'translate-x-6'))}>
                <Badge status="neutral">{who === 'you' ? 'You do this' : 'Your client does this'}</Badge>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h3>
                <p className="text-base text-pretty text-muted">{text}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <IconButton icon={IconArrowLeft} label="Previous step" disabled={at === 0} onClick={() => go(at - 1)} />
            <Button icon={last ? IconRefresh : IconArrowRight} onClick={() => go(last ? 0 : at + 1)} className="min-w-36">
              {last ? 'See it again' : `Next: ${story[at + 1].label}`}
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
