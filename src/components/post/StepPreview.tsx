'use client'
import {
  ChevronRight, FileText, ImageIcon, Images, MapPin, Play, ShieldCheck, Sparkles, type LucideIcon,
} from 'lucide-react'
import { FieldError, StepHeading, fieldAttr, useFieldError } from './fields'
import { cn, formatPrice } from '@/lib/utils'
import {
  AREA_UNIT_LABELS, isBuilding, isPlotOrLand, isResidentialBuilding, isRental,
  propertyTypeLabel, toSqft, type WizardState,
} from '@/lib/postWizard'
import type { Locality } from '@/types'

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

/**
 * Step 8 — what the listing will look like, before it is real.
 *
 * The stat strip is built from whatever the listing type actually has, not a
 * fixed three columns: a plot has no bedrooms and a flat has no road width, and
 * printing "—" three times is worse than printing two honest facts.
 */
export default function StepPreview({
  state, set, locality, onJumpToStep, saved,
}: {
  state: WizardState
  set: Setter
  locality: Locality | null
  onJumpToStep: (step: number) => void
  /** Media already on the server — the edit flow's photos, video and documents. */
  saved?: { coverUrl: string | null; imageCount: number; hasVideo: boolean; documentCount: number }
}) {
  const error = useFieldError('acceptedTerms')
  const coverUrl = state.images[0]?.previewUrl ?? saved?.coverUrl ?? null
  const imageCount = state.images.length + (saved?.imageCount ?? 0)
  const hasVideo = !!state.video || !!saved?.hasVideo
  const documentCount = state.documents.length + (saved?.documentCount ?? 0)
  const priceUnit = isRental(state) ? 'PER_MONTH' : 'TOTAL'
  const areaLabel = `${state.areaValue || '—'} ${AREA_UNIT_LABELS[state.areaUnit]}`
  const where = [locality?.name, state.cityName].filter(Boolean).join(', ')

  const stats: { label: string; value: string }[] = [{ label: 'Area', value: areaLabel }]
  if (isResidentialBuilding(state) && state.bedrooms) stats.push({ label: 'Bedrooms', value: `${state.bedrooms} BHK` })
  if (isBuilding(state) && state.bathrooms) stats.push({ label: 'Bathrooms', value: state.bathrooms })
  if (isPlotOrLand(state) && state.roadWidthFt) stats.push({ label: 'Road width', value: `${state.roadWidthFt} ft` })
  const typeLabel = propertyTypeLabel(state)
  if (typeLabel) stats.push({ label: 'Type', value: typeLabel })

  const summary: { step: number; icon: LucideIcon; label: string; value: string }[] = [
    { step: 3, icon: FileText, label: 'Details',  value: `${toSqft(state.areaValue, state.areaUnit).toLocaleString('en-IN')} sq.ft` },
    { step: 4, icon: MapPin,   label: 'Location', value: where || 'Not set' },
    { step: 5, icon: Sparkles, label: 'Features', value: featureCount(state) },
    {
      step: 6, icon: Images, label: 'Photos & video',
      value: `${imageCount} photo${imageCount === 1 ? '' : 's'}${hasVideo ? ' + video' : ''}`,
    },
    { step: 7, icon: ShieldCheck, label: 'Documents', value: `${documentCount} uploaded` },
  ]

  return (
    <div>
      <StepHeading title="Preview your listing" subtitle="This is what buyers will see. Click any row to go back and edit." />

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-soft">
        <div className="relative h-44 bg-slate-100">
          {coverUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center">
              <ImageIcon size={26} className="text-slate-300" />
            </div>
          )}
          <span className="absolute left-2.5 bottom-2.5 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
            Cover photo
          </span>
          {imageCount > 1 && (
            <span className="absolute right-2.5 bottom-2.5 flex items-center gap-1 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
              <Images size={11} />{imageCount}
            </span>
          )}
          {hasVideo && (
            <span className="absolute right-2.5 top-2.5 flex items-center gap-1 bg-brand-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">
              <Play size={11} />Video
            </span>
          )}
        </div>

        <div className="p-4">
          <h3 className="text-base font-bold text-slate-900 line-clamp-2">{state.title || 'Untitled listing'}</h3>
          {where && (
            <p className="flex items-center gap-1 text-xs text-slate-500 mt-1.5">
              <MapPin size={13} />{where}
            </p>
          )}

          <div className="flex items-center justify-between gap-2.5 mt-3">
            <p className="text-xl font-extrabold text-brand-600">
              {state.price ? formatPrice(Number(state.price), priceUnit) : '—'}
            </p>
            {state.priceNegotiable && <span className="text-[11px] font-semibold text-accent-600">Negotiable</span>}
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-3.5 pt-3 border-t border-slate-100">
            {stats.slice(0, 3).map(s => (
              <div key={s.label}>
                <p className="text-[13px] font-bold text-slate-900 truncate">{s.value}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {summary.map((row, i) => {
          const Icon = row.icon
          return (
            <button key={row.label} type="button" onClick={() => onJumpToStep(row.step)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3.5 py-3 text-left hover:bg-slate-50 transition-colors',
                i < summary.length - 1 && 'border-b border-slate-100',
              )}>
              <Icon size={18} className="text-brand-600 shrink-0" />
              <span className="text-[13px] font-semibold text-slate-900">{row.label}</span>
              <span className="flex-1 text-right text-xs text-slate-500 truncate">{row.value}</span>
              <ChevronRight size={16} className="text-slate-400" />
            </button>
          )
        })}
      </div>

      <div className="mt-5" {...fieldAttr('acceptedTerms')}>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={state.acceptedTerms}
            onChange={e => set('acceptedTerms', e.target.checked)}
            className={cn('mt-0.5 w-5 h-5 rounded accent-brand-600 shrink-0',
              error && !state.acceptedTerms && 'outline outline-2 outline-red-400')} />
          <span className="text-xs leading-5 text-slate-700">
            I confirm all the information provided is accurate and I agree to PropFind&apos;s listing terms.
          </span>
        </label>
        <FieldError message={error} />
      </div>

      <p className="text-xs text-slate-400 mt-3.5">
        Your listing goes to our review team first. You&apos;ll be notified the moment it is live.
      </p>
    </div>
  )
}

function featureCount(s: WizardState): string {
  const extras =
    (s.waterSource ? 1 : 0) + (s.electricService ? 1 : 0) +
    (s.fenced ? 1 : 0) + (s.boundaryWall ? 1 : 0) + (s.cornerPlot ? 1 : 0) + (s.hasWell ? 1 : 0) +
    s.crops.length
  const total = s.amenityIds.length + extras
  return total === 0 ? 'None selected' : `${total} selected`
}
