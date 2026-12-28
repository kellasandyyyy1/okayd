import { IconDownload, IconUpload } from '@tabler/icons-react'
import { Button } from '../../components/Button'
import { DriveLink } from '../../components/preview/DrivePlayer'
import { MediaStage, type Picked } from '../../components/preview/MediaStage'
import { VersionCarousel } from '../../components/preview/VersionCarousel'
import { fileUrl, versionUrl } from '../../lib/api'
import { formatDate } from '../../lib/dates'
import type { Comment, Version } from '../../lib/types'
import { useTask } from '../../lib/useTask'

type Props = {
  versions: Version[]
  comments: Comment[]
  approved: string | null
  shown: Version
  onShow: (id: string) => void
  picked?: Picked
  onPick: (id: string) => void
  onAddFinal: (version: Version) => void
}

export function VersionViewer({ versions, comments, approved, shown, onShow, picked, onPick, onAddFinal }: Props) {
  const { busy, run } = useTask()
  return (
    <div className="grid grid-cols-1 gap-4">
      <VersionCarousel versions={versions} shown={shown} approved={approved} onShow={onShow}>
        {(version, active) => (
          <MediaStage
            number={version.number}
            type={version.preview_type}
            loadUrl={() => versionUrl(version)}
            active={active}
            comments={comments.filter((comment) => comment.version_id === version.id)}
            picked={picked}
            onPick={onPick}
          />
        )}
      </VersionCarousel>
      {shown.preview_link && <DriveLink url={shown.preview_link} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-muted">
          <span className="font-medium text-ink">Version {shown.number}</span>, {formatDate(shown.created_at)}
          {shown.id === approved && ', approved and locked'}
          {shown.note && <span className="block break-words whitespace-pre-line text-ink">{shown.note}</span>}
        </p>
        {shown.final_path ? (
          <Button icon={IconDownload} loading={busy} onClick={() => run(async () => location.assign(await fileUrl('finals', shown.final_path!, shown.final_name!)))}>
            Final file
          </Button>
        ) : (
          (!approved || shown.id === approved) && (
            <Button icon={IconUpload} onClick={() => onAddFinal(shown)}>
              Add final file
            </Button>
          )
        )}
      </div>
    </div>
  )
}
