import { IconBell, IconFileText, IconHelpCircle, IconLogout, IconMail, IconMoon, IconQrcode, IconRoute, IconShieldLock, IconUser, IconWallet } from '@tabler/icons-react'
import { motion, useTransform } from 'motion/react'
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { FileInput } from '../components/FileInput'
import { Group, Row } from '../components/Group'
import { Input } from '../components/Input'
import { LoadError } from '../components/LoadError'
import { Loading, Skeleton } from '../components/Skeleton'
import { useToast } from '../components/toast'
import { UploadError, UploadFooter } from '../components/UploadFooter'
import { contact } from '../legal/details'
import { fileUrl, getProfile, replaceQr, saveProfile } from '../lib/api'
import { cx } from '../lib/cx'
import { IMAGE_TYPES, MAX_QR_BYTES } from '../lib/files'
import { cropToQr, type QrPicture } from '../lib/qr'
import { usePush } from '../lib/push'
import { useSession } from '../lib/session'
import { useTheme } from '../lib/theme'
import type { Profile } from '../lib/types'
import { useUpload } from '../lib/upload'
import { useDraft } from '../lib/useDraft'
import { useFields } from '../lib/useFields'
import { useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'
import { useGlide } from '../shell/glide'
import { useMarker } from '../shell/marker'
import { SignOutSheet } from '../shell/SignOutSheet'
import { NotificationSettings } from './NotificationSettings'
import { PasswordSettings } from './PasswordSettings'
import { ThemeSettings } from './ThemeSettings'

const blank: Profile = { id: '', display_name: '', account_name: null, gcash_number: null, maya_number: null, bank_name: null, bank_account_number: null, qr_path: null, muted: [] }

const sections = [
  { id: 'account', label: 'Account', icon: IconUser, hint: 'Who clients see, and how you sign in.' },
  { id: 'payments', label: 'Getting paid', icon: IconWallet, hint: 'Clients pay you directly. They see this only after they approve the work.' },
  { id: 'notifications', label: 'Notifications', icon: IconBell, hint: 'Changes here save by themselves.' },
  { id: 'appearance', label: 'Appearance', icon: IconMoon, hint: 'Light or dark, on this device.' },
  { id: 'help', label: 'Help and privacy', icon: IconHelpCircle, hint: 'How okayd works, and what it keeps.' },
] as const
type Section = (typeof sections)[number]

/** Phone: a list that opens page by page. Wider: the list stays beside the open page. */
export default function Settings() {
  const { section } = useParams()
  const { data, error, reload } = useQuery('profile', getProfile, { fresh: true })
  const phone = useLayout() === 'phone'
  const [leaving, setLeaving] = useState(false)
  // What the open page has to save. On phone the button is the shell's, in thumb reach.
  const [pending, setPending] = useState<{ busy: boolean }>()
  const open: Section | undefined = sections.find(({ id }) => id === section) ?? (phone ? undefined : sections[0])

  useLayoutEffect(() => {
    document.getElementById('main')?.scrollTo(0, 0)
  }, [section])
  const saving = phone && Boolean(pending)
  // The button takes some room as it appears: keep what they're typing in in sight.
  useEffect(() => {
    if (saving) document.querySelector(`#${FORM} :focus`)?.scrollIntoView({ block: 'center' })
  }, [saving])

  if (section && !sections.some(({ id }) => id === section)) return <Navigate to="/settings" replace />

  const loading = !data
  const profile = data ?? blank
  const page = open && <Page open={open} profile={profile} loading={loading} onPending={setPending} onSaved={reload} />
  const signOut = (
    <Group>
      <Row plain danger icon={IconLogout} label="Sign out" onClick={() => setLeaving(true)} />
    </Group>
  )

  return (
    <AppShell
      title={phone && open ? open.label : 'Settings'}
      back={phone && open ? { to: '/settings', label: 'Back to settings' } : undefined}
      kay={error ? null : 'idle'}
      intro={phone && !error && (open ? undefined : <Owner profile={data} />)}
      action={saving ? { label: 'Save changes', loading: pending!.busy, onClick: () => (document.getElementById(FORM) as HTMLFormElement).requestSubmit() } : undefined}
    >
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : phone ? (
        (page ?? (
          <div className="grid gap-5">
            <Index profile={data} />
            {signOut}
          </div>
        ))
      ) : (
        <div className="grid grid-cols-[13.5rem_minmax(0,1fr)] items-start gap-6 desktop:grid-cols-[15rem_minmax(0,45rem)] desktop:gap-12">
          <SideList open={open!} onSignOut={() => setLeaving(true)} />
          <Beside open={open!}>{page}</Beside>
        </div>
      )}
      <SignOutSheet open={leaving} onClose={() => setLeaving(false)} />
    </AppShell>
  )
}

function Owner({ profile }: { profile?: Profile }) {
  const email = useSession()?.user.email
  return (
    <div className="min-w-0">
      {profile ? <p className="truncate text-xl font-semibold tracking-tight">{profile.display_name}</p> : <Skeleton className="my-1 h-5 w-36" />}
      <p className="truncate text-muted">{email}</p>
    </div>
  )
}

/** Phone: every page, with where it stands now. */
function Index({ profile }: { profile?: Profile }) {
  const user = useSession()?.user.id ?? ''
  const { theme } = useTheme()
  const { state } = usePush(user)
  const ways = profile && [profile.gcash_number && 'GCash', profile.maya_number && 'Maya', profile.bank_account_number && 'Bank', profile.qr_path && 'QR'].filter(Boolean)
  const values: Partial<Record<Section['id'], string>> = {
    payments: ways && (ways.length > 2 ? `${ways.length} ways` : ways.join(', ') || 'Not set up'),
    notifications: state === 'on' ? 'On' : 'Off',
    appearance: theme === 'dark' ? 'Dark' : 'Light',
  }
  const rows = (from: number, to: number) => sections.slice(from, to).map(({ id, label, icon }) => <Row key={id} icon={icon} label={label} value={values[id]} to={`/settings/${id}`} />)
  return (
    <nav aria-label="Settings" className="grid gap-5">
      <Group>{rows(0, 2)}</Group>
      <Group>{rows(2, 4)}</Group>
      <Group>{rows(4, 5)}</Group>
    </nav>
  )
}

const STEP = 3 // rem: a row and the gap under it

/** Tablet and desktop: stays in place while the page beside it changes. */
function SideList({ open, onSignOut }: { open: Section; onSignOut: () => void }) {
  const index = sections.indexOf(open)
  const { value, go } = useMarker('settings', index)
  const y = useTransform(value, (at) => `${at * STEP}rem`)
  const row = 'relative flex h-11 w-full items-center gap-3 rounded-full px-4 text-left font-medium transition-colors'
  return (
    <div className="sticky top-0 grid gap-3">
      <nav aria-label="Settings" className="relative grid gap-1">
        <motion.span aria-hidden="true" data-marker style={{ y }} className="absolute inset-x-0 top-0 h-11 rounded-full bg-tab shadow-tab" />
        {sections.map(({ id, label, icon: Glyph }, at) => (
          <Link key={id} to={`/settings/${id}`} aria-current={at === index ? 'page' : undefined} onClick={() => go(at)} className={cx(row, at === index ? 'text-ink' : 'text-muted desktop:hover:text-ink')}>
            <Glyph size={20} stroke={1.75} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="border-t pt-3">
        <button type="button" onClick={onSignOut} className={cx(row, 'text-issue active:bg-issue-fill desktop:hover:bg-issue-fill')}>
          <IconLogout size={20} stroke={1.75} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  )
}

function Beside({ open, children }: { open: Section; children: ReactNode }) {
  const glide = useGlide('settings', open.id, sections.indexOf(open))
  return (
    <motion.div style={glide} className="grid min-w-0 grid-cols-1 gap-5">
      <div className="grid gap-1 px-1">
        <h2 className="text-xl font-semibold tracking-tight">{open.label}</h2>
        <p className="text-pretty text-muted">{open.hint}</p>
      </div>
      {children}
    </motion.div>
  )
}

type PageProps = { profile: Profile; loading: boolean; onPending: (pending: { busy: boolean } | undefined) => void; onSaved: () => Promise<void> }

function Page({ open, ...rest }: PageProps & { open: Section }) {
  const { profile, loading, onSaved } = rest
  const email = useSession()?.user.email
  const key = loading ? 'loading' : 'ready' // only the form starts over, so a sheet opened early stays open
  return (
    <div className="grid grid-cols-1 gap-6">
      {loading && (open.id === 'account' || open.id === 'payments') && <Loading />}
      {open.id === 'account' && (
        <>
          <NameForm key={key} {...rest} />
          <Group title="Signing in" note="To change your password, we email you a code first to check it’s you.">
            <Row icon={IconMail} label="Email" value={email} wrap />
            <PasswordSettings />
          </Group>
        </>
      )}
      {open.id === 'payments' && (
        <>
          <PayForm key={key} {...rest} />
          <Group title="QR code" note="Optional. Clients can scan it with their payment app. It saves as soon as you choose it.">
            <div className="@container grid grid-cols-1 gap-4 p-4 tablet:p-6">
              <QrCode profile={profile} loading={loading} onSaved={onSaved} />
            </div>
          </Group>
        </>
      )}
      {open.id === 'notifications' && <NotificationSettings />}
      {open.id === 'appearance' && <ThemeSettings />}
      {open.id === 'help' && (
        <Group
          note={
            <>
              To get a copy of your data or delete your account, write to <span className="font-medium break-words text-ink">{contact}</span>.
            </>
          }
        >
          <Row icon={IconRoute} label="How okayd works" to="/how-it-works" />
          <Row icon={IconShieldLock} label="Privacy Policy" href="/privacy" />
          <Row icon={IconFileText} label="Terms of Service" href="/terms" />
        </Group>
      )}
    </div>
  )
}

const FORM = 'settings-form'

/**
 * One page's fields. Starts from the saved profile and isn't overwritten by later
 * reloads. Nothing typed here is left on the device once the tab closes.
 */
function useDetails<K extends string>(name: string, { profile, onPending, onSaved }: PageProps, start: Record<K, string>, clean: (values: Record<K, string>) => Record<K, string>, validate: (values: Record<K, string>) => Partial<Record<K, string>>, save: (values: Record<K, string>) => Parameters<typeof saveProfile>[1]) {
  const toast = useToast()
  const { busy, run } = useTask()
  const draft = useDraft(`settings-${name}:${profile.id}`, start, { private: true })
  const { form, field, check } = useFields(draft.value, draft.setValue, validate)
  const { changed } = draft

  useEffect(() => {
    onPending(changed ? { busy } : undefined)
  }, [onPending, changed, busy])
  useEffect(() => () => onPending(undefined), [onPending])

  async function submit() {
    if (!changed || !check()) return
    const values = clean(draft.value)
    const saved = await run(async () => {
      await saveProfile(profile.id, save(values))
      draft.settle(values)
      await onSaved()
    })
    if (saved) toast({ message: 'Settings saved.' })
  }
  return { form, field, changed, busy, submit }
}

function DetailsCard({ title, details, loading, children }: { title: string; details: Pick<ReturnType<typeof useDetails>, 'form' | 'changed' | 'busy' | 'submit'>; loading: boolean; children: ReactNode }) {
  const { form, changed, busy, submit } = details
  const phone = useLayout() === 'phone'
  return (
    <form
      id={FORM}
      ref={form}
      noValidate
      inert={loading}
      className={cx(loading && 'form-loading')}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <Group title={title}>
        <div className="steady-notes @container grid grid-cols-1 gap-4 p-4 tablet:p-6">{children}</div>
        {phone ? (
          <button type="submit" hidden />
        ) : (
          <div className="flex items-center justify-end gap-4 border-t px-6 py-3">
            {changed && <p className="text-xs text-muted">Not saved yet</p>}
            <Button variant="primary" type="submit" loading={busy} disabled={!changed}>
              Save changes
            </Button>
          </div>
        )}
      </Group>
    </form>
  )
}

function NameForm(props: PageProps) {
  const details = useDetails(
    'name',
    props,
    { display_name: props.profile.display_name },
    ({ display_name }) => ({ display_name: display_name.trim() }),
    ({ display_name }) => ({ display_name: display_name.trim() ? undefined : 'Enter the name your clients know you by.' }),
    (values) => values,
  )
  return (
    <DetailsCard title="Profile" details={details} loading={props.loading}>
      <Input label="Your name or studio" autoComplete="name" maxLength={80} hint="Clients see this on their project page." {...details.field('display_name')} />
    </DetailsCard>
  )
}

type Values = Record<'account_name' | 'gcash_number' | 'maya_number' | 'bank_name' | 'bank_account_number', string>

const mobileError = (value: string) => (!value || /^09\d{9}$/.test(value) ? undefined : 'Enter 11 digits, starting with 09.')

/** What gets saved: no stray spaces, and phone numbers as plain digits. */
const clean = (values: Values): Values => ({
  account_name: values.account_name.trim(),
  gcash_number: values.gcash_number.replace(/[\s-]/g, ''),
  maya_number: values.maya_number.replace(/[\s-]/g, ''),
  bank_name: values.bank_name.trim(),
  bank_account_number: values.bank_account_number.trim(),
})

function validate(values: Values) {
  const { account_name, gcash_number: gcash, maya_number: maya, bank_name: bank, bank_account_number: account } = clean(values)
  return {
    account_name: account_name || !(gcash || maya || account) ? undefined : 'Enter the name on your accounts, so clients can check it.',
    gcash_number: mobileError(gcash),
    maya_number: mobileError(maya),
    bank_name: account && !bank ? 'Enter the bank for this account.' : undefined,
    bank_account_number:
      (account && !/^[0-9 -]{4,34}$/.test(account)) || (bank && !account) ? 'Enter the account number: digits, spaces or dashes.' : undefined,
  }
}

function PayForm(props: PageProps) {
  const { profile } = props
  const details = useDetails<keyof Values>(
    'pay',
    props,
    {
      account_name: profile.account_name ?? '',
      gcash_number: profile.gcash_number ?? '',
      maya_number: profile.maya_number ?? '',
      bank_name: profile.bank_name ?? '',
      bank_account_number: profile.bank_account_number ?? '',
    },
    clean,
    validate,
    (values) => ({
      account_name: values.account_name || null,
      gcash_number: values.gcash_number || null,
      maya_number: values.maya_number || null,
      bank_name: values.bank_name || null,
      bank_account_number: values.bank_account_number || null,
    }),
  )
  const { field } = details
  return (
    <DetailsCard title="Your accounts" details={details} loading={props.loading}>
      <Input label="Account name" autoComplete="off" maxLength={120} hint="As shown on your accounts." {...field('account_name')} />
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 @md:grid-cols-2">
        <Input kind="phone" label="GCash number" autoComplete="off" placeholder="0917 000 0000" {...field('gcash_number')} />
        <Input kind="phone" label="Maya number" autoComplete="off" placeholder="0917 000 0000" {...field('maya_number')} />
        <Input label="Bank" autoComplete="off" maxLength={80} {...field('bank_name')} />
        <Input kind="number" label="Bank account number" maxLength={34} {...field('bank_account_number')} />
      </div>
    </DetailsCard>
  )
}

const savedQr = {
  cropped: { message: 'QR code saved. We cropped the picture to just the code.' },
  kept: { message: 'QR code saved.' },
  none: { status: 'waiting', message: 'Saved, but we couldn’t find a QR code in this picture. Check that it scans.' },
} as const

function QrCode({ profile, loading, onSaved }: { profile: Profile; loading: boolean; onSaved: () => Promise<void> }) {
  const { busy, run } = useTask()
  const upload = useUpload()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [removing, setRemoving] = useState(false)
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!profile.qr_path) return
    let current = true
    fileUrl('payment-qr', profile.qr_path).then(
      (next) => current && setUrl(next),
      () => {}, // the picker below still works
    )
    return () => {
      current = false
    }
  }, [profile.qr_path])

  async function save(next: File | null) {
    setFile(next)
    if (!next) return upload.reset()
    let result: QrPicture['result'] = 'kept'
    const saved = await upload.start(async (options) => {
      const picture = await cropToQr(next)
      result = picture.result
      await replaceQr(profile, picture.file, options)
      await onSaved()
    })
    if (!saved) return // kept, to try again
    setFile(null)
    toast(savedQr[result])
  }

  async function remove() {
    const removed = await run(async () => {
      await replaceQr(profile, null)
      await onSaved()
    })
    if (!removed) return
    setRemoving(false)
    toast({ message: 'QR code removed.' })
  }

  return (
    <>
      <div className="grid grid-cols-1 items-center gap-4 @md:grid-cols-[auto_minmax(0,1fr)] @md:gap-6">
        <div className="flex items-end gap-3">
          <span className="relative grid size-36 shrink-0 place-items-center overflow-hidden rounded-[1.125rem] bg-fill text-muted">
            {profile.qr_path ? url && <img src={url} alt="Your payment QR code" className="absolute inset-0 size-full object-contain" /> : !loading && <IconQrcode size={36} stroke={1.5} role="img" aria-label="No QR code yet" />}
          </span>
          {profile.qr_path && (
            <Button disabled={upload.busy} onClick={() => setRemoving(true)} className="@md:hidden">
              Remove
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3">
          <FileInput
            label={profile.qr_path ? 'Replace QR code' : 'QR code image'}
            hint="A screenshot is fine, we crop it to the code. JPG, PNG or WebP, up to 5 MB."
            types={IMAGE_TYPES}
            maxBytes={MAX_QR_BYTES}
            file={file}
            disabled={loading || upload.busy}
            onChange={save}
          />
          {profile.qr_path && (
            <Button disabled={upload.busy} onClick={() => setRemoving(true)} className="hidden justify-self-start @md:inline-flex">
              Remove
            </Button>
          )}
        </div>
      </div>
      {file && <UploadFooter upload={upload} label="Upload" onSubmit={() => save(file)} />}
      <UploadError>{upload.error}</UploadError>
      <ConfirmSheet open={removing} onClose={() => !busy && setRemoving(false)} title="Remove QR code" confirmLabel="Remove QR code" busy={busy} onConfirm={remove}>
        <p>Clients won’t be able to scan it anymore. They’ll still see your account numbers.</p>
      </ConfirmSheet>
    </>
  )
}
