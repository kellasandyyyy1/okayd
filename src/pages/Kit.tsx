// Temporary component gallery at /kit. All names, amounts and comments are sample data.
import {
  IconCreditCard,
  IconEye,
  IconFileText,
  IconFolder,
  IconLockOpen,
  IconMessage,
  IconPencil,
  IconPlus,
  IconShieldCheck,
  IconThumbUp,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Badge, type Status } from '../components/Badge'
import { Button, IconButton } from '../components/Button'
import { DataList, type Column } from '../components/DataList'
import { EmptyState } from '../components/EmptyState'
import { Icon, type IconName } from '../components/Icon'
import { Input, TextArea } from '../components/Input'
import { Logo, Mark } from '../components/Logo'
import { Sheet } from '../components/Sheet'
import { DataListSkeleton } from '../components/Skeleton'
import { Stepper, type Step } from '../components/Stepper'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/toast'
import { formatPeso } from '../lib/money'
import { AppShell } from '../shell/AppShell'

type Project = { id: string; name: string; client: string; amount: number; status: Status; statusLabel: string }

const projects: Project[] = [
  { id: 'a', name: 'Wedding highlight film', client: 'Sample client A', amount: 18500, status: 'paid', statusLabel: 'Paid' },
  { id: 'b', name: 'Café menu redesign', client: 'Sample client B', amount: 6200, status: 'waiting', statusLabel: 'Waiting for payment' },
  { id: 'c', name: 'Product launch reel, 30 and 60 second cuts', client: 'Sample client C', amount: 24750.5, status: 'issue', statusLabel: 'Payment not found' },
  { id: 'd', name: 'Podcast cover art', client: 'Sample client D', amount: 3000, status: 'neutral', statusLabel: 'In review' },
]

const columns: Column<Project>[] = [
  { header: 'Project', cell: (row) => row.name },
  { header: 'Client', cell: (row) => row.client, list: 'meta' },
  { header: 'Status', cell: (row) => <Badge status={row.status}>{row.statusLabel}</Badge>, list: 'status' },
  { header: 'Amount', cell: (row) => formatPeso(row.amount), numeric: true, list: 'value' },
]

const steps: Step[] = [
  { label: 'Brief', icon: IconFileText },
  { label: 'Preview', icon: IconEye },
  { label: 'Comment', icon: IconMessage },
  { label: 'Approve', icon: IconThumbUp },
  { label: 'Pay', icon: IconCreditCard },
  { label: 'Confirm', icon: IconShieldCheck },
  { label: 'Unlock', icon: IconLockOpen },
]

const swatches = [
  ['Canvas', 'bg-canvas'],
  ['Surface', 'bg-surface'],
  ['Fill', 'bg-fill'],
  ['Control', 'bg-control'],
  ['Muted', 'bg-muted'],
  ['Ink', 'bg-ink'],
  ['Paid', 'bg-paid'],
  ['Waiting', 'bg-waiting'],
  ['Issue', 'bg-issue'],
]

// Every name must be here: leaving one out is a type error.
const iconNames = Object.keys({
  brief: 0, upload: 0, preview: 0, comment: 0, revise: 0, approve: 0, pay: 0, receipt: 0,
  lock: 0, unlock: 0, bell: 0, link: 0, home: 0, search: 0, settings: 0, user: 0,
  clock: 0, edit: 0, download: 0, copy: 0, trash: 0, plus: 0, close: 0, back: 0,
} satisfies Record<IconName, 0>) as IconName[]

const iconSizes = [16, 20, 24, 48]

// The theme's own colors from index.css, set here so both show at once whichever theme is on.
const iconThemes = [
  { name: 'Light', colors: { '--surface': '#ffffff', '--ink': '#141414', '--muted': '#5e5e5e', '--line': '#e9e9e9' } },
  { name: 'Dark', colors: { '--surface': '#131313', '--ink': '#f5f5f5', '--muted': '#a3a3a3', '--line': '#292929' } },
]

const comments = [
  { who: 'Client', when: 'Version 2, 0:14', text: 'Can the title stay on screen a little longer here?' },
  { who: 'Editor', when: 'Version 2, 0:14', text: 'Yes. I held it for one more second in version 3.' },
  { who: 'Client', when: 'Version 3, 0:42', text: 'The music dips nicely now. Happy with this part.' },
]

export default function Kit() {
  const toast = useToast()
  const [selected, setSelected] = useState<string>()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [step, setStep] = useState(3)
  const [saving, setSaving] = useState(false)

  return (
    <AppShell
      title="Component kit"
      action={{ label: 'New project', icon: IconPlus, shortcut: 'n', onClick: () => toast({ message: 'Sample action. Nothing was created.' }) }}
      panel={{
        title: 'Comments',
        icon: IconMessage,
        content: (
          <ul className="grid gap-6">
            {comments.map((comment) => (
              <li key={comment.text} className="grid gap-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{comment.who}</span>
                  <span className="text-xs text-muted tabular-nums">{comment.when}</span>
                </p>
                <p className="text-pretty">{comment.text}</p>
              </li>
            ))}
          </ul>
        ),
        footer: <Input label="Add a comment" placeholder="What should change?" enterKeyHint="send" />,
      }}
    >
      <div className="divide-y">
        <Section title="Logo">
          <div className="flex flex-wrap items-center gap-8">
            <Mark size={96} />
            <Logo />
            <div className="flex items-center gap-4">
              <Mark size={32} />
              <Mark size={20} />
              <Mark size={16} />
            </div>
          </div>
        </Section>

        <Section title="Icons">
          <div className="grid gap-4 tablet:grid-cols-2">
            {iconThemes.map((theme) => (
              <IconTable key={theme.name} {...theme} />
            ))}
          </div>
        </Section>

        <Section title="Color">
          <ul className="grid grid-cols-3 gap-4 tablet:grid-cols-5">
            {swatches.map(([name, color]) => (
              <li key={name} className="grid gap-2 text-xs">
                <span className={`h-12 rounded-control border ${color}`} />
                {name}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Type">
          <div className="grid gap-3">
            <p className="text-2xl font-semibold tracking-tight">Approved, paid, unlocked.</p>
            <p className="text-base font-semibold">Panel and section titles</p>
            <p>Body text for lists, comments and forms.</p>
            <p className="text-xs text-muted">Hints, times and table headings</p>
            <p className="grid w-fit text-right text-base tabular-nums">
              <span>{formatPeso(18500)}</span>
              <span>{formatPeso(1111.11)}</span>
            </p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary">Primary</Button>
            <Button icon={IconUpload}>Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button
              loading={saving}
              onClick={() => {
                setSaving(true)
                setTimeout(() => setSaving(false), 2000)
              }}
            >
              Try loading
            </Button>
            <Button disabled>Disabled</Button>
            <IconButton icon={IconPencil} label="Edit" />
            <IconButton icon={IconTrash} label="Delete" />
          </div>
        </Section>

        <Section title="Inputs">
          <div className="grid gap-6 tablet:max-w-[30rem]">
            <Input label="Project name" placeholder="Wedding highlight film" />
            <Input kind="email" label="Client email" placeholder="client@example.com" hint="We’ll send the private link here." />
            <Input kind="money" label="Price" placeholder="0.00" defaultValue="18,500.00" />
            <Input kind="phone" label="GCash number" defaultValue="0917 000" error="Enter all 11 digits of the number." />
            <Input label="Payment reference" defaultValue="Locked after approval" disabled />
            <TextArea label="Brief" placeholder="Goal, length, format and references" />
          </div>
        </Section>

        <Section title="Badges">
          <div className="flex flex-wrap gap-2">
            <Badge>Draft</Badge>
            <Badge status="paid">Paid</Badge>
            <Badge status="waiting">Waiting for payment</Badge>
            <Badge status="issue">Payment not found</Badge>
          </div>
        </Section>

        <Section title="Stepper">
          <div className="grid gap-6">
            <Stepper label="Project progress" steps={steps} current={step} />
            <div className="flex gap-3">
              <Button disabled={step === 0} onClick={() => setStep(step - 1)}>
                Back
              </Button>
              <Button disabled={step === steps.length} onClick={() => setStep(step + 1)}>
                Next step
              </Button>
            </div>
          </div>
        </Section>

        <Section title="List and table">
          <DataList label="Sample projects" rows={projects} columns={columns} rowKey={(row) => row.id} selected={selected} onSelect={(row) => setSelected(row.id)} />
        </Section>

        <Section title="Tabs">
          <Tabs
            label="Sample tabs"
            tabs={[
              { id: 'preview', label: 'Preview', content: <p>The latest version goes here.</p> },
              { id: 'versions', label: 'Versions', count: 3, content: <p>Earlier versions go here.</p> },
              { id: 'brief', label: 'Brief', content: <p>What the client asked for goes here.</p> },
            ]}
          />
        </Section>

        <Section title="Sheet and toasts">
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setSheetOpen(true)}>Open sheet</Button>
            <Button onClick={() => toast({ status: 'paid', message: 'Payment confirmed. Files unlocked.' })}>Paid toast</Button>
            <Button onClick={() => toast({ status: 'waiting', message: 'Waiting for the editor to confirm.' })}>Waiting toast</Button>
            <Button onClick={() => toast({ status: 'issue', message: 'Upload stopped. Check your connection and try again.' })}>Issue toast</Button>
          </div>
        </Section>

        <Section title="Empty state">
          <EmptyState icon={IconFolder} title="No projects yet" action={<Button icon={IconPlus}>New project</Button>}>
            Create one, then send your client a private link to the first preview.
          </EmptyState>
        </Section>

        <Section title="Loading">
          <DataListSkeleton />
        </Section>
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Payment details"
        footer={
          <Button className="w-full tablet:w-auto" onClick={() => setSheetOpen(false)}>
            Done
          </Button>
        }
      >
        <div className="grid gap-6">
          <Input kind="money" label="Amount sent" placeholder="0.00" />
          <Input kind="number" label="Reference number" hint="It’s on your GCash, Maya or bank receipt." />
        </div>
      </Sheet>
    </AppShell>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-8 first:pt-0">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function IconTable({ name, colors }: { name: string; colors: Record<string, string> }) {
  return (
    <div style={colors as CSSProperties} className="min-w-0 rounded-card border border-line bg-surface px-4 pb-2 text-ink">
      <table className="w-full table-fixed">
        <caption className="py-3 text-left font-semibold">{name}</caption>
        <thead>
          <tr className="h-8 text-xs text-muted tabular-nums">
            <th scope="col" className="w-[30%] text-left font-medium">
              Name
            </th>
            {iconSizes.map((size) => (
              <th key={size} scope="col" className="font-medium">
                {size}px
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {iconNames.map((icon) => (
            <tr key={icon} className="h-16 border-t border-line">
              <th scope="row" className="text-left text-xs font-medium">
                {icon}
              </th>
              {iconSizes.map((size) => (
                <td key={size}>
                  <Icon name={icon} size={size} className="mx-auto block" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
