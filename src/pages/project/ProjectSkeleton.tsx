import { IconMessage } from '@tabler/icons-react'
import { CommentsSkeleton, Loading, Skeleton, StepperSkeleton } from '../../components/Skeleton'
import type { ProjectSummary } from '../../lib/types'
import { AppShell, type SheetState } from '../../shell/AppShell'

/** Uses what the project list already knows, so the page opens in its final shape. */
export function ProjectSkeleton({ known, back, sheet }: { known?: ProjectSummary; back: { to: string; label: string }; sheet: SheetState }) {
  const draft = known?.status === 'draft'
  const versions = known?.versions.length ?? 1
  return (
    <AppShell title={known?.title ?? 'Project'} back={back} pending intro={<Skeleton className="h-6 w-64 max-w-full" />} panel={draft ? undefined : { title: 'Comments', icon: IconMessage, content: <CommentsSkeleton />, sheet }}>
      <Loading />
      <div className="grid grid-cols-1 gap-8 tablet:gap-10">
        {known?.status === 'paid' && <Skeleton className="h-96 rounded-card tablet:h-80" />}
        <StepperSkeleton now />
        {known?.status === 'payment_sent' && <Skeleton className="h-64 rounded-card" />}
        {known?.status === 'brief_approved' && versions === 0 && <Skeleton className="aspect-video max-h-[44dvh] min-h-56 rounded-[1.5rem]" />}
        {versions > 0 && !draft && (
          <div className="grid grid-cols-1 gap-3">
            <Skeleton className="my-3 h-5 w-24" />
            <div className="grid grid-cols-1 gap-3">
              {versions > 1 && <Skeleton className="my-1 h-11 w-48" />}
              <Skeleton className="aspect-video max-h-[60dvh] w-full rounded-card" />
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3">
          <Skeleton className="my-3 h-5 w-24" />
          <Skeleton className="h-32" />
        </div>
      </div>
    </AppShell>
  )
}
