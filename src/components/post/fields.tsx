'use client'
// Shared field primitives for the post-property wizard.
//
// The web twin of `realestate-mobile/src/components/post/fields.tsx`. These live
// here rather than in components/ui because they encode wizard conventions (the
// heading pair every step opens with, the counter under a capped text field)
// that no other page wants.

import { createContext, useContext, type ReactNode } from 'react'
import { AlertCircle, type LucideIcon } from 'lucide-react'
import Select from '@/components/ui/Select'
import { cn } from '@/lib/utils'
import type { FieldErrors } from '@/lib/postWizard'

// ── Error plumbing ──────────────────────────────────────────

const PostFormContext = createContext<FieldErrors>({})

export function PostFormProvider({ errors, children }: { errors: FieldErrors; children: ReactNode }) {
  return <PostFormContext.Provider value={errors}>{children}</PostFormContext.Provider>
}

/**
 * Wires a control to its validation error. `name` is the WizardState key, which
 * is also what validateStep keys its messages by, so a field never has to be
 * told about its own error — it looks it up.
 */
export function useFieldError(name?: string) {
  const errors = useContext(PostFormContext)
  return name ? errors[name] : undefined
}

/**
 * Marks the field's DOM node so the shell can scroll to the first error.
 * The web equivalent of the mobile onLayout y-reporting.
 */
export const fieldAttr = (name?: string) => (name ? { 'data-field': name } : {})

/** The red line under a field. Rendered by every control, so it looks the same everywhere. */
export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className="flex items-start gap-1.5 mt-1.5 text-xs font-medium text-red-600">
      <AlertCircle size={13} className="mt-px shrink-0" />
      <span>{message}</span>
    </p>
  )
}

/** The title + one-line explanation every step opens with. */
export function StepHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-extrabold text-slate-900 leading-7">{title}</h2>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
  )
}

/** Small caps label that opens a group of related controls. */
export function SectionLabel({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="mt-2 mb-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{children}</p>
      {hint && <p className="text-xs text-slate-400 mt-0.5">{hint}</p>}
    </div>
  )
}

/** Visual break between groups of fields on a long step. */
export function Divider() {
  return <div className="h-px bg-slate-100 mt-1 mb-3" />
}

const INPUT =
  'w-full px-3.5 py-3 text-sm bg-white border rounded-xl outline-none text-slate-800 ' +
  'placeholder-slate-400 transition-colors focus:ring-2 focus:ring-brand-50'
const INPUT_OK = 'border-slate-200 focus:border-brand-400'
const INPUT_BAD = 'border-red-400 bg-red-50 focus:border-red-500'

/**
 * Text field with the character counter from the mock. The counter is the whole
 * point: it tells a seller their title is too thin *before* they submit, which a
 * validation toast after the fact never does.
 */
export function CounterField({
  label, max, hint, required, name, value, onChange, placeholder,
  multiline, rows = 4, numeric, maxLength, uppercase,
}: {
  label: string
  /** Shows "35/60" in the label row and hard-caps input. */
  max?: number
  hint?: string
  required?: boolean
  /** WizardState key — makes the field find its own validation error. */
  name?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  multiline?: boolean
  rows?: number
  /** Strips everything but digits as the seller types. */
  numeric?: boolean
  maxLength?: number
  uppercase?: boolean
}) {
  const error = useFieldError(name)
  const cap = max ?? maxLength
  const near = max != null && value.length > max * 0.9
  const cls = cn(INPUT, error ? INPUT_BAD : INPUT_OK, multiline && 'resize-none')
  const handle = (v: string) => onChange(numeric ? v.replace(/[^0-9]/g, '') : v)

  return (
    <div className="mb-4" {...fieldAttr(name)}>
      <div className="flex items-center justify-between mb-2">
        <label className={cn('text-[13px] font-semibold', error ? 'text-red-600' : 'text-slate-900')}>
          {label}{required ? ' *' : ''}
        </label>
        {max != null && (
          <span className={cn('text-[11px] font-medium', near ? 'text-amber-700' : 'text-slate-400')}>
            {value.length}/{max}
          </span>
        )}
      </div>
      {multiline ? (
        <textarea className={cls} rows={rows} value={value} maxLength={cap}
          placeholder={placeholder} onChange={e => handle(e.target.value)} />
      ) : (
        <input className={cn(cls, uppercase && 'uppercase')} value={value} maxLength={cap}
          inputMode={numeric ? 'numeric' : undefined}
          placeholder={placeholder} onChange={e => handle(e.target.value)} />
      )}
      {error ? <FieldError message={error} /> : hint ? <p className="text-xs text-slate-400 mt-1.5">{hint}</p> : null}
    </div>
  )
}

/** A text field with a unit selector welded to its right edge (Area · Acre). */
export function UnitField<T extends string>({
  label, value, onChange, placeholder, unit, unitOptions, onUnitChange, hint, name,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  unit: T
  unitOptions: { value: T; label: string }[]
  onUnitChange: (v: T) => void
  hint?: string
  name?: string
}) {
  const error = useFieldError(name)
  return (
    <div className="mb-4" {...fieldAttr(name)}>
      <label className={cn('block text-[13px] font-semibold mb-2', error ? 'text-red-600' : 'text-slate-900')}>
        {label} *
      </label>
      <div className="flex gap-2.5">
        <input
          className={cn(INPUT, error ? INPUT_BAD : INPUT_OK, 'flex-1')}
          value={value}
          inputMode="decimal"
          placeholder={placeholder ?? '0'}
          onChange={e => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
        />
        <div className="w-32 shrink-0">
          <Select required value={unit} onChange={v => onUnitChange(v as T)}
            options={unitOptions} aria-label="Area unit" />
        </div>
      </div>
      {error ? <FieldError message={error} /> : hint ? <p className="text-xs text-slate-400 mt-1.5">{hint}</p> : null}
    </div>
  )
}

/** Labelled dropdown — the City control on Step 4. */
export function SelectField<T extends string>({
  label, placeholder, value, options, onSelect, required, loading, name,
}: {
  label: string
  placeholder: string
  value: T | null
  options: { value: T; label: string }[]
  onSelect: (v: T) => void
  required?: boolean
  loading?: boolean
  name?: string
}) {
  const error = useFieldError(name)
  return (
    <div className="mb-4" {...fieldAttr(name)}>
      <label className={cn('block text-[13px] font-semibold mb-2', error ? 'text-red-600' : 'text-slate-900')}>
        {label}{required ? ' *' : ''}
      </label>
      <Select
        value={value ?? ''}
        onChange={v => onSelect(v as T)}
        options={options}
        placeholder={loading ? 'Loading…' : placeholder}
        disabled={loading}
        aria-label={label}
        className={error ? 'border-red-400 bg-red-50' : undefined}
      />
      <FieldError message={error} />
    </div>
  )
}

/** Sell / Rent / PG — a filled segmented control, not chips. */
export function Segmented<T extends string>({
  label, options, value, onChange, name,
}: {
  label?: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (v: T) => void
  name?: string
}) {
  const error = useFieldError(name)
  return (
    <div className="mb-4" {...fieldAttr(name)}>
      {label && (
        <p className={cn('text-[13px] font-semibold mb-2', error ? 'text-red-600' : 'text-slate-900')}>{label}</p>
      )}
      <div className="flex gap-2">
        {options.map(o => {
          const on = o.value === value
          return (
            <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
              className={cn(
                'flex-1 py-3 rounded-xl border text-[13px] transition-colors',
                on ? 'bg-brand-600 border-brand-600 text-white font-bold'
                   : 'bg-white border-slate-200 text-slate-500 font-semibold hover:border-brand-300',
              )}>
              {o.label}
            </button>
          )
        })}
      </div>
      <FieldError message={error} />
    </div>
  )
}

/** Single-select icon tiles — the Property Category row on Step 2. */
export function TileRow<T extends string>({
  options, value, onChange, name,
}: {
  options: { value: T; label: string; icon: LucideIcon }[]
  value: T | null
  onChange: (v: T) => void
  name?: string
}) {
  const error = useFieldError(name)
  return (
    <div className="mb-4" {...fieldAttr(name)}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {options.map(o => {
          const on = o.value === value
          const Icon = o.icon
          return (
            <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
              className={cn(
                'flex flex-col items-center justify-center gap-2 py-4 px-1 min-h-[82px] rounded-2xl border transition-colors',
                on ? 'bg-brand-600 border-brand-600' : 'bg-white border-slate-200 hover:border-brand-300',
              )}>
              <Icon size={22} className={on ? 'text-white' : 'text-slate-500'} />
              <span className={cn('text-[11px] leading-4 text-center', on ? 'font-bold text-white' : 'font-medium text-slate-500')}>
                {o.label}
              </span>
            </button>
          )
        })}
      </div>
      <FieldError message={error} />
    </div>
  )
}

const chipCls = (on: boolean) => cn(
  'rounded-full border px-4 py-2 text-[13px] transition-colors',
  on ? 'border-brand-600 bg-brand-50 text-brand-600 font-bold'
     : 'border-slate-200 bg-white text-slate-500 font-medium hover:border-brand-200',
)

/**
 * Single-select chips with a label and an error slot — the wizard's own wrapper
 * around the chip look, which the filters panel has no error state for.
 */
export function ChipField<T extends string>({
  label, options, value, onChange, required, name, hint,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (v: T) => void
  required?: boolean
  name?: string
  hint?: string
}) {
  const error = useFieldError(name)
  return (
    <div className="mb-4" {...fieldAttr(name)}>
      <label className={cn('block text-[13px] font-semibold mb-2', error ? 'text-red-600' : 'text-slate-900')}>
        {label}{required ? ' *' : ''}
      </label>
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <button key={o.value} type="button" onClick={() => onChange(o.value)}
            aria-pressed={o.value === value} className={chipCls(o.value === value)}>
            {o.label}
          </button>
        ))}
      </div>
      {error ? <FieldError message={error} /> : hint ? <p className="text-xs text-slate-400 mt-1.5">{hint}</p> : null}
    </div>
  )
}

/** Multi-select variant of ChipField. */
export function ChipMultiField<T extends string>({
  label, options, values, onToggle, hint,
}: {
  label?: string
  options: { value: T; label: string }[]
  values: T[]
  onToggle: (v: T) => void
  hint?: string
}) {
  return (
    <div className="mb-4">
      {label && <p className="text-[13px] font-semibold text-slate-900 mb-2">{label}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <button key={o.value} type="button" onClick={() => onToggle(o.value)}
            aria-pressed={values.includes(o.value)} className={chipCls(values.includes(o.value))}>
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="text-xs text-slate-400 mt-1.5">{hint}</p>}
    </div>
  )
}

/** Plain switch row — the switch itself is the control, no surrounding box. */
export function WizardToggle({ label, hint, value, onChange }: {
  label: string; hint?: string; value: boolean; onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3 mb-4 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-slate-900">{label}</span>
        {hint && <span className="block text-xs text-slate-400 mt-0.5">{hint}</span>}
      </span>
      <input type="checkbox" className="sr-only peer" checked={value} onChange={e => onChange(e.target.checked)} />
      <span aria-hidden className={cn(
        'relative shrink-0 w-11 h-6 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-200',
        value ? 'bg-brand-600' : 'bg-slate-200',
      )}>
        <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', value && 'translate-x-5')} />
      </span>
    </label>
  )
}

/**
 * Numeric stepper. Parking is a small count a seller knows exactly, so buttons
 * beat a keyboard here — and the min/max clamp keeps it inside the backend's
 * 0..20 check constraint (V12) without a validation round trip.
 */
export function WizardStepper({ label, value, onChange, min = 0, max = 99 }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number
}) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <span className="text-[13px] font-medium text-slate-900">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-8 h-8 grid place-items-center rounded-xl border border-slate-200 bg-white text-brand-600 disabled:opacity-40">−</button>
        <span className="min-w-[30px] text-center text-[15px] font-bold text-slate-900 tabular-nums">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-8 h-8 grid place-items-center rounded-xl border border-slate-200 bg-white text-brand-600 disabled:opacity-40">+</button>
      </div>
    </div>
  )
}

/** Two fields sharing a row (Length × Breadth, Bathrooms / Balconies). */
export function Row2({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2.5">{children}</div>
}
