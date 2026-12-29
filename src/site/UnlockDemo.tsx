import { IconDownload, IconFileZip, IconLock, IconRefresh } from '@tabler/icons-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { PaidCheck } from '../components/PaidCheck'
import { cx } from '../lib/cx'

const SOFT = { type: 'spring', stiffness: 260, damping: 24 } as const

/** Press the button an editor would press, and see what it does for the client. */
export function UnlockDemo() {
  const [paid, setPaid] = useState(false)
  return (
    <div className="mx-auto grid w-full max-w-[26rem] gap-5 rounded-[1.75rem] bg-raised p-5 text-center shadow-float tablet:p-7">
      <div className="grid h-44 place-items-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={String(paid)}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15 } }}
            transition={SOFT}
            className="grid justify-items-center gap-3"
          >
            {paid ? (
              <PaidCheck />
            ) : (
              <span className="grid size-28 place-items-center rounded-full bg-fill">
                <IconLock size={40} stroke={1.5} aria-hidden="true" />
              </span>
            )}
            <span className="text-3xl font-medium tracking-tight tabular-nums">₱12,000.00</span>
          </motion.div>
        </AnimatePresence>
      </div>
      <p role="status" className="text-pretty text-muted">
        {paid ? 'Confirmed. Your client can download the final file now.' : 'Your client sent a receipt. Is the money in your account?'}
      </p>
      <div className={cx('flex h-14 items-center gap-3 rounded-[1rem] px-4 text-left font-medium transition-colors duration-500', paid ? 'bg-paid-fill text-paid' : 'bg-fill text-muted')}>
        <IconFileZip size={22} stroke={1.75} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">opening-poster-final.zip</span>
        {paid ? <IconDownload size={20} stroke={1.75} role="img" aria-label="Unlocked" /> : <IconLock size={20} stroke={1.75} role="img" aria-label="Locked" />}
      </div>
      <Button variant={paid ? 'secondary' : 'primary'} icon={paid ? IconRefresh : undefined} onClick={() => setPaid(!paid)} className="justify-self-center">
        {paid ? 'Try it again' : 'Confirm payment'}
      </Button>
    </div>
  )
}
