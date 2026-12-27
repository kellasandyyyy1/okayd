import { CommentList } from '../../components/preview/CommentList'
import { Composer } from '../../components/preview/Composer'
import { addComment } from '../../lib/api'
import type { Comment, Project, Version } from '../../lib/types'
import { useTask } from '../../lib/useTask'

type Props = { project: Project; picked?: string; onPick: (comment: Comment) => void; onResolve: (comment: Comment, resolved: boolean) => Promise<void> }

export function EditorComments({ project, picked, onPick, onResolve }: Props) {
  const { run } = useTask()
  return (
    <CommentList
      comments={project.comments}
      versions={project.versions}
      me="editor"
      other={project.client_name}
      empty="No comments yet. Your client’s feedback will show up here."
      picked={picked}
      onPick={onPick}
      onResolve={(comment, resolved) => void run(() => onResolve(comment, resolved))}
    />
  )
}

export function ReplyForm({ project, version, onChanged }: { project: Project; version?: Version; onChanged: () => Promise<void> }) {
  return (
    <Composer
      draftKey={`reply:${project.id}`}
      label={version ? `Reply on version ${version.number}` : 'Reply on the brief'}
      placeholder="Write a reply"
      sendLabel="Send reply"
      onSend={async (body) => {
        await addComment(project.id, version?.id ?? null, body)
        await onChanged()
      }}
    />
  )
}
