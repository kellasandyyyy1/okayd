import { CommentsSkeleton, Loading, Skeleton, StepperSkeleton } from '../../components/Skeleton'
import { useSidePanel } from '../../shell/usePanel'
import { ClientShell } from './ClientShell'

export function ClientSkeleton() {
  return (
    <ClientShell
      side={useSidePanel()}
      title="Your project"
      subtitle="Opening"
      tab="project"
      onTab={() => {}}
      actions={<Skeleton className="h-11 tablet:w-32" />}
      rail={<Skeleton className="mx-3 h-4 w-16" />}
      comments={<CommentsSkeleton />}
      brief={<Skeleton className="h-32" />}
      project={
        <div className="grid grid-cols-1 gap-6">
          <Loading />
          <div className="grid gap-2">
            {/* As tall as Kay, who stands next to these. */}
            <div className="grid h-[80px] content-center gap-2 tablet:h-[116px] desktop:h-[128px]">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-7 w-56" />
            </div>
            <Skeleton className="h-[2.625rem] max-w-[68ch] tablet:h-[1.3125rem]" />
          </div>
          <StepperSkeleton />
          <div className="grid grid-cols-1 gap-3">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="aspect-video max-h-[60dvh] w-full rounded-card" />
          </div>
        </div>
      }
    />
  )
}
