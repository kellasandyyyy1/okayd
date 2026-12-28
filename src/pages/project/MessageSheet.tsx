import { IconAlertCircle, IconCircleCheck, IconCopy, IconLink, IconMail, IconMessage, IconShare2 } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { Sheet } from '../../components/Sheet'
import { useToast } from '../../components/toast'
import { useAutoGrow } from '../../components/useAutoGrow'
import { cx } from '../../lib/cx'
import { formatDateTime } from '../../lib/dates'
import { clientMessage } from '../../lib/messages'
import type { Project } from '../../lib/types'
import { useDraft } from '../../lib/useDraft'
import { useLayout } from '../../lib/viewport'
import { useEmailClient } from './useEmailClient'

type Props = { project: Project; link: string | null; open: boolean; onClose: () => void; onChanged: () => Promise<void> }

const ways = [
  { id: 'chat', label: 'Chat', icon: IconMessage },
  { id: 'email', label: 'Email', icon: IconMail },
] as const
type Way = (typeof ways)[number]['id']

/** Nothing goes out by itself: the editor shares it in a chat they already use, or presses Send email. */
export function MessageSheet({ project, link, open, onClose, onChanged }: Props) {
  const toast = useToast()
  const canShare = useLayout() !== 'desktop' && 'share' in navigator
  const { kind, label, text: ready } = clientMessage(project)
  // Kept only while it fits the project's status. The private link is never stored with it.
  const { value: edit, setValue: setEdit } = useDraft<{ ready: string; text: string } | null>(`message:${project.id}`, null)
  const text = edit?.ready === ready ? edit.text : ready
  const message = `${text.trim()}\n${link}`.trim()
  const [picked, setWay] = useState<Way>('chat')
  const way = kind ? picked : 'chat' // a plain reminder isn't emailed
  const email = useEmailClient(project, kind, onChanged)
  const form = useId()

  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
    } catch {
      return toast({ status: 'issue', message: 'Copying didn’t work. Select the text and copy it instead.' })
    }
    toast({ message: 'Message copied. Paste it in your chat.' })
    onClose()
  }

  async function share() {
    try {
      await navigator.share({ text: message })
      onClose()
    } catch (error) {
      if ((error as Error).name === 'AbortError') return // they closed it
      toast({ status: 'issue', message: 'Sharing didn’t work. Copy the message instead.' })
    }
  }

  return (
    <Sheet
      open={open && link !== null}
      onClose={onClose}
      title="Message for your client"
      footer={
        <div className="flex gap-3">
          {way === 'email' ? (
            <Button key="email" variant="primary" type="submit" form={form} icon={IconMail} loading={email.busy} className="flex-1">
              {email.last?.state === 'sent' ? 'Send again' : 'Send email'}
            </Button>
          ) : (
            <>
              {canShare && (
                <Button variant="primary" icon={IconShare2} onClick={share} className="flex-1">
                  Share
                </Button>
              )}
              <Button variant={canShare ? 'secondary' : 'primary'} icon={IconCopy} onClick={copy} className="flex-1">
                Copy message
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        {kind && <Ways way={way} onChange={setWay} />}
        {/* Both take the same room, so switching never moves the buttons. */}
        <div className="grid grid-cols-1">
          <Pane shown={way === 'chat'}>
            <p className="text-pretty text-muted">Send this in the chat you already use with {project.client_name}. Tap the text to change it.</p>
            <MessageBox
              label={label}
              link={link}
              text={text}
              onChange={(next) => setEdit(next === ready ? null : { ready, text: next })}
              aside={
                text !== ready && (
                  <button type="button" onClick={() => setEdit(null)} className="-my-3 -mr-2 h-11 rounded-control px-2 text-xs font-medium underline underline-offset-4">
                    Use the original text
                  </button>
                )
              }
            />
          </Pane>
          {kind && (
            <Pane shown={way === 'email'}>
              <form
                id={form}
                noValidate
                className="grid gap-5"
                onSubmit={(event) => {
                  event.preventDefault()
                  void email.send()
                }}
              >
                <Input
                  kind="email"
                  label="Client’s email"
                  placeholder="client@example.com"
                  autoComplete="off"
                  enterKeyHint="send"
                  maxLength={254}
                  value={email.to}
                  onChange={(event) => email.setTo(event.target.value)}
                  onBlur={email.check}
                  error={email.error}
                  disabled={email.busy}
                />
                <MessageBox label="What it says" link={link} text={ready} />
                <p className="text-pretty text-muted">
                  It goes out with your name on it, and replies come to your own email.
                  {text !== ready && ' Your edits stay in the chat message.'}
                </p>
                {email.last && (
                  <p role="status" className={cx('flex items-center gap-2 font-medium', email.last.state === 'failed' && 'text-issue')}>
                    {email.last.state === 'failed' ? <IconAlertCircle size={18} stroke={1.75} aria-hidden="true" /> : <IconCircleCheck size={18} stroke={1.75} aria-hidden="true" />}
                    {email.last.state === 'failed' ? 'The last try didn’t go through.' : `Sent ${formatDateTime(email.last.created_at)}`}
                  </p>
                )}
              </form>
            </Pane>
          )}
        </div>
      </div>
    </Sheet>
  )
}

/** Two ways to send it, with a marker that slides to the chosen one. */
function Ways({ way, onChange }: { way: Way; onChange: (way: Way) => void }) {
  return (
    <fieldset className="relative grid grid-cols-2 rounded-full bg-fill p-1">
      <legend className="sr-only">Send it by</legend>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ x: way === 'chat' ? '0%' : '100%' }}
        transition={{ type: 'spring', stiffness: 460, damping: 38 }}
        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-tab shadow-tab"
      />
      {ways.map(({ id, label, icon: Glyph }) => (
        <label
          key={id}
          className="relative flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full font-medium text-muted transition-colors has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-ink desktop:hover:text-ink"
        >
          <input type="radio" name="way" checked={way === id} onChange={() => onChange(id)} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0" />
          <Glyph size={18} stroke={1.75} aria-hidden="true" />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

function Pane({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <motion.div
      inert={!shown}
      initial={false}
      animate={shown ? { opacity: 1, y: 0, visibility: 'visible' } : { opacity: 0, y: 10, transitionEnd: { visibility: 'hidden' } }}
      transition={{ type: 'spring', stiffness: 380, damping: 32, opacity: { duration: shown ? 0.25 : 0.1 }, visibility: { duration: 0 } }}
      className="col-start-1 row-start-1 grid min-w-0 grid-cols-1 content-start gap-4"
    >
      {children}
    </motion.div>
  )
}

type BoxProps = { label: string; text: string; link: string | null; aside?: ReactNode; /** Leave out to only show it. */ onChange?: (text: string) => void }

/** The message as the client gets it: the words, then the private link, in one box. */
function MessageBox({ label, text, link, aside, onChange }: BoxProps) {
  const id = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(area, text)
  return (
    <div className="grid grid-cols-1 gap-2">
      <div className="flex min-h-5 items-center justify-between gap-3">
        {onChange ? (
          <label htmlFor={id} className="font-medium">
            {label}
          </label>
        ) : (
          <p className="font-medium">{label}</p>
        )}
        {aside}
      </div>
      <div className={cx('overflow-hidden rounded-[1.25rem]', onChange ? 'field' : 'border')}>
        {onChange ? (
          <textarea
            ref={area}
            id={id}
            rows={2}
            maxLength={1000}
            value={text}
            onChange={(event) => onChange(event.target.value)}
            className="block max-h-72 min-h-11 w-full resize-none bg-transparent px-4 pt-3.5 pb-3 text-base leading-relaxed outline-none desktop:text-sm desktop:leading-relaxed"
          />
        ) : (
          <p className="px-4 pt-3.5 pb-3 leading-relaxed break-words whitespace-pre-line">{text}</p>
        )}
        <p className="flex items-center gap-2 border-t border-(--field-line) px-4 py-3 text-xs text-muted">
          <IconLink size={16} stroke={1.75} aria-hidden="true" className="shrink-0" />
          <span className="sr-only">Private link, added at the end:</span>
          <span className="min-w-0 truncate select-all">{link}</span>
        </p>
      </div>
    </div>
  )
}
