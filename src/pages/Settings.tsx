import { IconQrcode } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../components/Button'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { FileInput } from '../components/FileInput'
import { FormSection } from '../components/FormSection'
import { Input } from '../components/Input'
import { LoadError } from '../components/LoadError'
import { Loading } from '../components/Skeleton'
import { useToast } from '../components/toast'
import { UploadError, UploadFooter } from '../components/UploadFooter'
import { fileUrl, getProfile, replaceQr, saveProfile } from '../lib/api'
import { IMAGE_TYPES, MAX_QR_BYTES } from '../lib/files'
import { contact } from '../legal/details'
import { LegalLinks } from '../legal/LegalLinks'
import { useSession } from '../lib/session'
import type { Profile } from '../lib/types'
import { useUpload } from '../lib/upload'
import { useDraft } from '../lib/useDraft'
import { useFields } from '../lib/useFields'
import { useQuery } from '../lib/useQuery'
import { useTask } from '../lib/useTask'
import { useLayout } from '../lib/viewport'
import { AppShell } from '../shell/AppShell'
import { SignOutSheet } from '../shell/SignOutSheet'
import { NotificationSettings } from './NotificationSettings'
import { PasswordSettings } from './PasswordSettings'
import { ThemeSettings } from './ThemeSettings'

const blank: Profile = { id: '', display_name: '', account_name: null, gcash_number: null, maya_number: null, bank_name: null, bank_account_number: null, qr_path: null, muted: [] }

const FORM = 'settings-form'

export default function Settings() {
  const { data, error, reload } = useQuery('profile', getProfile, { fresh: true })
  const email = useSession()?.user.email
  const { busy, run } = useTask()
  const [leaving, setLeaving] = useState(false)
  const phone = useLayout() === 'phone'
  if (error) {
    return (
      <AppShell title="Settings" kay={null}>
        <LoadError message={error} onRetry={reload} />
      </AppShell>
    )
  }
  const loading = !data
  const profile = data ?? blank

  return (
    <AppShell title="Settings" intro={phone && <p className="text-pretty text-muted">What clients see, and how they pay you.</p>} action={{ label: 'Save changes', loading: busy, disabled: loading, onClick: () => (document.getElementById(FORM) as HTMLFormElement).requestSubmit() }}>
      {loading && <Loading />}
      {/* Only the form starts over once the profile is here, so a sheet opened early stays open. */}
      <DetailsForm key={data ? 'ready' : 'loading'} profile={profile} loading={loading} run={run} onSaved={reload} />
      <div className="border-t pt-6 tablet:pt-8">
        <FormSection title="QR code" hint="Optional. Clients can scan it with their payment app. It saves as soon as you choose it.">
          <QrCode profile={profile} loading={loading} onSaved={reload} />
        </FormSection>
        <FormSection title="Notifications" hint="Changes here save by themselves.">
          <NotificationSettings />
        </FormSection>
        <FormSection title="Appearance" hint="Light or dark, on this device.">
          <ThemeSettings />
        </FormSection>
        <FormSection title="Password" hint="We email you a code first, to check it’s you.">
          <PasswordSettings />
        </FormSection>
        <FormSection title="Help" hint="The whole flow, step by step.">
          <Link to="/how-it-works" className="inline-flex h-11 items-center justify-self-start font-medium underline underline-offset-4">
            How okayd works
          </Link>
        </FormSection>
        <FormSection title="Privacy and terms" hint="What okayd keeps, and the rules for using it.">
          <p className="text-pretty">
            To get a copy of your data or delete your account, write to <span className="font-medium break-words">{contact}</span>.
          </p>
          <LegalLinks />
        </FormSection>
        <FormSection title="Account">
          <p>
            Signed in as <span className="font-medium break-all">{email}</span>
          </p>
          <Button className="justify-self-start" onClick={() => setLeaving(true)}>
            Sign out
          </Button>
        </FormSection>
      </div>
      <SignOutSheet open={leaving} onClose={() => setLeaving(false)} />
    </AppShell>
  )
}

type Values = Record<'display_name' | 'account_name' | 'gcash_number' | 'maya_number' | 'bank_name' | 'bank_account_number', string>

const mobileError = (value: string) => (!value || /^09\d{9}$/.test(value) ? undefined : 'Enter 11 digits, starting with 09.')

/** What gets saved: no stray spaces, and phone numbers as plain digits. */
const clean = (values: Values): Values => ({
  display_name: values.display_name.trim(),
  account_name: values.account_name.trim(),
  gcash_number: values.gcash_number.replace(/[\s-]/g, ''),
  maya_number: values.maya_number.replace(/[\s-]/g, ''),
  bank_name: values.bank_name.trim(),
  bank_account_number: values.bank_account_number.trim(),
})

function validate(values: Values) {
  const { display_name, account_name, gcash_number: gcash, maya_number: maya, bank_name: bank, bank_account_number: account } = clean(values)
  return {
    display_name: display_name ? undefined : 'Enter the name your clients know you by.',
    account_name: account_name || !(gcash || maya || account) ? undefined : 'Enter the name on your accounts, so clients can check it.',
    gcash_number: mobileError(gcash),
    maya_number: mobileError(maya),
    bank_name: account && !bank ? 'Enter the bank for this account.' : undefined,
    bank_account_number:
      (account && !/^[0-9 -]{4,34}$/.test(account)) || (bank && !account) ? 'Enter the account number: digits, spaces or dashes.' : undefined,
  }
}

type FormProps = { profile: Profile; loading: boolean; run: (task: () => Promise<unknown>) => Promise<boolean>; onSaved: () => Promise<void> }

function DetailsForm({ profile, loading, run, onSaved }: FormProps) {
  const toast = useToast()
  // Starts from the saved profile and isn't overwritten by later reloads. Account
  // numbers aren't left on the device once the tab closes.
  const draft = useDraft<Values>(
    `settings:${profile.id}`,
    {
      display_name: profile.display_name,
      account_name: profile.account_name ?? '',
      gcash_number: profile.gcash_number ?? '',
      maya_number: profile.maya_number ?? '',
      bank_name: profile.bank_name ?? '',
      bank_account_number: profile.bank_account_number ?? '',
    },
    { private: true },
  )
  const { form, field, check } = useFields(draft.value, draft.setValue, validate)

  async function save() {
    if (!check()) return
    const values = clean(draft.value)
    const saved = await run(async () => {
      await saveProfile(profile.id, {
        display_name: values.display_name,
        account_name: values.account_name || null,
        gcash_number: values.gcash_number || null,
        maya_number: values.maya_number || null,
        bank_name: values.bank_name || null,
        bank_account_number: values.bank_account_number || null,
      })
      draft.settle(values)
      await onSaved()
    })
    if (saved) toast({ message: 'Settings saved.' })
  }

  return (
    <form
      id={FORM}
      ref={form}
      noValidate
      inert={loading}
      className={loading ? 'form-loading' : undefined}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <FormSection title="Profile">
        <Input label="Your name or studio" autoComplete="name" maxLength={80} hint="Clients see this on their project page." {...field('display_name')} />
      </FormSection>
      <FormSection title="How clients pay you" hint="Clients pay you directly. They see these details only after they approve the work.">
        <Input label="Account name" autoComplete="off" maxLength={120} hint="As it appears on your GCash, Maya or bank account." {...field('account_name')} />
        <div className="grid gap-x-6 gap-y-4 tablet:grid-cols-2">
          <Input kind="phone" label="GCash number" autoComplete="off" placeholder="0917 000 0000" {...field('gcash_number')} />
          <Input kind="phone" label="Maya number" autoComplete="off" placeholder="0917 000 0000" {...field('maya_number')} />
        </div>
        <div className="grid gap-x-6 gap-y-4 tablet:grid-cols-2">
          <Input label="Bank" autoComplete="off" maxLength={80} {...field('bank_name')} />
          <Input kind="number" label="Bank account number" maxLength={34} {...field('bank_account_number')} />
        </div>
      </FormSection>
      <button type="submit" hidden />
    </form>
  )
}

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
    const saved = await upload.start(async (options) => {
      await replaceQr(profile, next, options)
      await onSaved()
    })
    if (!saved) return // kept, to try again
    setFile(null)
    toast({ message: 'QR code saved.' })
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
      <div className="flex flex-wrap items-end gap-4">
        <span className="grid size-40 place-items-center overflow-hidden card text-muted">
          {profile.qr_path ? url && <img src={url} alt="Your payment QR code" className="size-full object-contain" /> : !loading && <IconQrcode size={32} stroke={1.5} role="img" aria-label="No QR code yet" />}
        </span>
        {profile.qr_path && (
          <Button disabled={upload.busy} onClick={() => setRemoving(true)}>
            Remove
          </Button>
        )}
      </div>
      <FileInput
        label={profile.qr_path ? 'Replace QR code' : 'QR code image'}
        hint="JPG, PNG or WebP, up to 5 MB"
        types={IMAGE_TYPES}
        maxBytes={MAX_QR_BYTES}
        file={file}
        disabled={loading || upload.busy}
        onChange={save}
      />
      {file && <UploadFooter upload={upload} label="Upload" onSubmit={() => save(file)} />}
      <UploadError>{upload.error}</UploadError>
      <ConfirmSheet open={removing} onClose={() => !busy && setRemoving(false)} title="Remove QR code" confirmLabel="Remove QR code" busy={busy} onConfirm={remove}>
        <p>Clients won’t be able to scan it anymore. They’ll still see your account numbers.</p>
      </ConfirmSheet>
    </>
  )
}
