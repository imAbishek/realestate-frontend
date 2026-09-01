'use client'
import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import LocationPicker from '@/components/map/LocationPicker'
import { CounterField, FieldError, SectionLabel, SelectField, StepHeading, fieldAttr, useFieldError } from './fields'
import { cn } from '@/lib/utils'
import { ADDRESS_MAX, type WizardState } from '@/lib/postWizard'
import type { City, Locality } from '@/types'

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

/**
 * Step 4 — where the property is.
 *
 * The city comes from /search/cities like everywhere else in the app, and the
 * locality list reloads with it.
 */
export default function StepLocation({
  state, set, cities, localities, localitiesLoading,
}: {
  state: WizardState
  set: Setter
  cities: City[]
  localities: Locality[]
  localitiesLoading: boolean
}) {
  const [query, setQuery] = useState('')
  const localityError = useFieldError('localityId')
  const hasPin = state.latitude != null && state.longitude != null

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? localities.filter(l => l.name.toLowerCase().includes(q)) : localities
    return list.slice(0, 12)
  }, [localities, query])

  const selected = localities.find(l => l.id === state.localityId) ?? null

  return (
    <div>
      <StepHeading title="Location" subtitle="Add the location of your property." />

      <SelectField
        label="City" name="cityId" required placeholder="Choose a city"
        value={state.cityId}
        options={cities.map(c => ({ value: c.id, label: `${c.name}, ${c.state}` }))}
        onSelect={id => {
          if (id === state.cityId) return
          const city = cities.find(c => c.id === id)
          set('cityId', id)
          set('cityName', city?.name ?? '')
          // Localities belong to a city — keeping the old one would attach the
          // listing to a locality in a different city.
          set('localityId', null)
          setQuery('')
        }}
      />

      <div className="mb-4" {...fieldAttr('localityId')}>
        <label className={cn('block text-[13px] font-semibold mb-2', localityError ? 'text-red-600' : 'text-slate-900')}>
          Locality *
        </label>
        <div className={cn(
          'flex items-center gap-2 rounded-xl border px-3 bg-white',
          localityError ? 'border-red-400 bg-red-50' : 'border-slate-200 focus-within:border-brand-400',
        )}>
          <Search size={17} className="text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search locality"
            disabled={!state.cityId}
            className="flex-1 py-3 text-sm bg-transparent outline-none text-slate-800 placeholder-slate-400 disabled:opacity-60"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear locality search">
              <X size={16} className="text-slate-400" />
            </button>
          )}
        </div>

        {!state.cityId ? (
          <p className="text-xs text-slate-400 mt-2.5">Choose a city first.</p>
        ) : localitiesLoading ? (
          <p className="text-xs text-slate-400 mt-2.5">Loading localities…</p>
        ) : matches.length === 0 ? (
          <p className="text-xs text-slate-400 mt-2.5">
            {localities.length === 0
              ? 'No localities listed for this city yet.'
              : `No locality matches “${query.trim()}”.`}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 mt-2.5">
            {matches.map(loc => {
              const on = state.localityId === loc.id
              return (
                <button key={loc.id} type="button" onClick={() => set('localityId', loc.id)} aria-pressed={on}
                  className={cn(
                    'rounded-full border px-3.5 py-2 text-[13px] transition-colors',
                    on ? 'border-brand-600 bg-brand-50 text-brand-600 font-bold'
                       : 'border-slate-200 bg-white text-slate-500 font-medium hover:border-brand-200',
                  )}>
                  {loc.name}
                </button>
              )
            })}
          </div>
        )}
        {selected && <p className="text-xs font-medium text-green-600 mt-2">Selected: {selected.name}</p>}
        <FieldError message={localityError} />
      </div>

      <CounterField label="Full address" name="addressLine" required max={ADDRESS_MAX} multiline rows={3}
        placeholder="Door number, street, landmark"
        value={state.addressLine} onChange={v => set('addressLine', v)} />

      <CounterField label="Pincode" name="pincode" numeric maxLength={6} placeholder="641012"
        value={state.pincode} onChange={v => set('pincode', v)} />

      <SectionLabel hint="A pinned listing shows up in map search and gets noticeably more calls.">
        Exact location
      </SectionLabel>

      <LocationPicker
        lat={state.latitude}
        lng={state.longitude}
        onChange={(lat, lng, address) => {
          set('latitude', lat)
          set('longitude', lng)
          // Autocomplete selections carry a clean formatted address — use it.
          // Map clicks/drags pass no address, so they never clobber what's typed.
          if (address) set('addressLine', address.slice(0, ADDRESS_MAX))
        }}
      />

      {hasPin && (
        <button type="button" onClick={() => { set('latitude', null); set('longitude', null) }}
          className="mt-2.5 text-xs font-semibold text-red-600 hover:underline">
          Remove pin
        </button>
      )}
    </div>
  )
}
