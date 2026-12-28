import { IconChevronRight } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  /** Right-aligned with tabular figures. */
  numeric?: boolean
  /** Where the value sits in the narrow list layout. The first column is always the title. */
  list?: 'meta' | 'value' | 'status'
}

type Props<T> = {
  label: string
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  selected?: string
  onSelect?: (row: T) => void
}

/** A table when its container is 576px or wider, a list when narrower. */
export function DataList<T>({ label, rows, columns, rowKey, selected, onSelect }: Props<T>) {
  const slot = (row: T, name: Column<T>['list']) => columns.find((column) => column.list === name)?.cell(row)

  // The title is the only control; its hit area stretches over the whole row.
  const title = (row: T) =>
    onSelect ? (
      <button
        type="button"
        onClick={() => onSelect(row)}
        aria-current={selected === rowKey(row) || undefined}
        className="max-w-full truncate text-left @xl:whitespace-normal font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-control focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ink"
      >
        {columns[0].cell(row)}
      </button>
    ) : (
      <span className="font-medium">{columns[0].cell(row)}</span>
    )

  const rowClass = (row: T) =>
    cx(
      'relative transition-colors',
      selected === rowKey(row) && 'bg-fill',
      onSelect && selected !== rowKey(row) && 'desktop:hover:bg-canvas active:bg-fill',
    )

  return (
    <div className="@container overflow-hidden card">
      <ul aria-label={label} className="divide-y @xl:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className={cx(rowClass(row), 'flex min-h-16 items-center gap-3 px-4 py-3')}>
            <div className="min-w-0 flex-1">
              <div className="flex">{title(row)}</div>
              <div className="truncate text-xs text-muted">{slot(row, 'meta')}</div>
            </div>
            <div className="grid shrink-0 justify-items-end gap-1">
              <span className="tabular-nums">{slot(row, 'value')}</span>
              {slot(row, 'status')}
            </div>
            {onSelect && <IconChevronRight size={18} stroke={1.75} aria-hidden="true" className="shrink-0 text-muted" />}
          </li>
        ))}
      </ul>
      <table aria-label={label} className="hidden w-full border-collapse text-left @xl:table">
        <thead>
          <tr className="border-b">
            {columns.map((column) => (
              <th key={column.header} scope="col" className={cx('h-10 px-4 text-xs font-medium text-muted', column.numeric && 'text-right')}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={rowKey(row)} className={rowClass(row)}>
              {columns.map((column, index) => (
                <td key={column.header} className={cx('h-14 px-4', column.numeric && 'text-right tabular-nums', index > 0 && !column.numeric && 'text-muted')}>
                  {index === 0 ? title(row) : column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
