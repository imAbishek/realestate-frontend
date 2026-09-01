'use client'
import { useMemo } from 'react'
import { ChipField, ChipMultiField, SectionLabel, StepHeading } from './fields'
import { isAgri, isPlotOrLand, type WizardState } from '@/lib/postWizard'
import type { Amenity } from '@/types'

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

/** Amenities seeded with this category describe land, not a building (V18). */
const LAND_CATEGORY = 'land'

const CROPS = ['Coconut', 'Banana', 'Mango', 'Arecanut', 'Sugarcane', 'Paddy', 'Turmeric', 'Other']

/** Boolean land features, presented as one multi-select row. */
type LandFeature = 'FENCED' | 'BOUNDARY_WALL' | 'CORNER' | 'WELL'
/** Only the boolean keys — so toggling one can never write `true` into a string field. */
type BooleanKey = Extract<{
  [K in keyof WizardState]: WizardState[K] extends boolean ? K : never
}[keyof WizardState], string>
const LAND_FEATURES: { value: LandFeature; label: string; key: BooleanKey }[] = [
  { value: 'FENCED',        label: 'Fencing',       key: 'fenced' },
  { value: 'BOUNDARY_WALL', label: 'Compound wall', key: 'boundaryWall' },
  { value: 'CORNER',        label: 'Corner plot',   key: 'cornerPlot' },
  { value: 'WELL',          label: 'Well on land',  key: 'hasWell' },
]

/**
 * Step 5 — what the property has.
 *
 * Two different screens behind one step: a building gets the amenity master
 * list, land gets the things a land buyer actually asks about (water, power,
 * fencing, what is growing on it). Both are optional.
 */
export default function StepFeatures({
  state, set, amenities, loading,
}: {
  state: WizardState
  set: Setter
  amenities: Amenity[]
  loading: boolean
}) {
  const land = isPlotOrLand(state)
  const agri = isAgri(state)

  const relevant = useMemo(
    () => amenities.filter(a => (land ? a.category === LAND_CATEGORY : a.category !== LAND_CATEGORY)),
    [amenities, land],
  )

  const byCategory = useMemo(() => {
    const map: Record<string, Amenity[]> = {}
    relevant.forEach(a => {
      const k = a.category || 'other'
      if (!map[k]) map[k] = []
      map[k].push(a)
    })
    return map
  }, [relevant])

  const toggleAmenity = (id: string) => {
    const next = new Set(state.amenityIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    set('amenityIds', Array.from(next))
  }

  const toggleCrop = (crop: string) => {
    set('crops', state.crops.includes(crop) ? state.crops.filter(c => c !== crop) : [...state.crops, crop])
  }

  const activeLandFeatures = LAND_FEATURES.filter(f => state[f.key]).map(f => f.value)

  const toggleLandFeature = (v: LandFeature) => {
    const feature = LAND_FEATURES.find(f => f.value === v)
    if (!feature) return
    set(feature.key, !state[feature.key])
  }

  return (
    <div>
      <StepHeading title="Amenities & features" subtitle="Select what this property has. All optional." />

      {land && (
        <>
          <ChipField label="Water source"
            options={[
              { value: 'BOREWELL',  label: 'Borewell' },
              { value: 'OPEN_WELL', label: 'Open well' },
              { value: 'CANAL',     label: 'Canal' },
              { value: 'RIVER',     label: 'River' },
              { value: 'RAIN_FED',  label: 'Rain-fed' },
              { value: 'NONE',      label: 'None' },
            ]}
            value={state.waterSource}
            onChange={v => set('waterSource', state.waterSource === v ? null : (v as WizardState['waterSource']))} />

          <ChipField label="Electricity"
            options={[
              { value: 'AVAILABLE_3PHASE', label: '3-phase power' },
              { value: 'AVAILABLE_1PHASE', label: '1-phase power' },
              { value: 'AGRI_CONNECTION',  label: 'Agri connection' },
              { value: 'NONE',             label: 'No connection' },
            ]}
            value={state.electricService}
            onChange={v => set('electricService', state.electricService === v ? null : (v as WizardState['electricService']))} />

          <ChipMultiField label="Land features"
            options={LAND_FEATURES.map(f => ({ value: f.value, label: f.label }))}
            values={activeLandFeatures} onToggle={toggleLandFeature} />

          {agri && (
            <ChipMultiField label="Crops" hint="What is growing on the land right now."
              options={CROPS.map(c => ({ value: c, label: c }))}
              values={state.crops} onToggle={toggleCrop} />
          )}
        </>
      )}

      <SectionLabel>{land ? 'On the property' : 'Amenities'}</SectionLabel>
      {loading ? (
        <p className="text-xs text-slate-400">Loading amenities…</p>
      ) : relevant.length === 0 ? (
        <p className="text-xs text-slate-400">No amenities to pick for this property type.</p>
      ) : (
        Object.entries(byCategory).map(([cat, list]) => (
          <div key={cat} className="mb-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">{cat}</p>
            <ChipMultiField
              options={list.map(a => ({ value: a.id, label: a.name }))}
              values={state.amenityIds.filter(id => list.some(a => a.id === id))}
              onToggle={toggleAmenity} />
          </div>
        ))
      )}
    </div>
  )
}
