import { IconBuildingBank } from '@tabler/icons-react'
import { cx } from '../lib/cx'
import gcash from './pay/gcash.webp'
import maya from './pay/maya.webp'

const logos = { gcash, maya }

/** A way to pay, on a white disc so the logo keeps its own colors in dark mode. The name goes beside it. */
export function PayLogo({ way, className }: { way: 'gcash' | 'maya' | 'bank'; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center rounded-full', way === 'bank' ? 'bg-ink text-on-ink' : 'bg-[#fff]', className)}>
      {way === 'bank' ? <IconBuildingBank stroke={1.75} className="size-1/2" /> : <img src={logos[way]} width={128} height={128} alt="" className="size-[62%]" />}
    </span>
  )
}
