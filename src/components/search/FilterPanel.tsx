'use client'
import { useState } from 'react'
import {
  Bath, Building2, Car, Compass, Landmark, Layers, Leaf, Map, ShieldCheck,
  Sofa, Sparkles, Store, Timer, Tv, Package, User, Users, Home,
} from 'lucide-react'
import ChipRow from '@/components/ui/Chip'
import ExpandRow from '@/components/ui/ExpandRow'
import NumberedSection from '@/components/ui/NumberedSection'
import OptionTileGroup, { type TileOption } from '@/components/ui/OptionTile'
import Toggle from '@/components/ui/Toggle'
import { toggleIn, type SearchFilters } from '@/lib/searchFilters'
import type {
  Amenity, ApprovalAuthority, Facing, FurnishingStatus, ListedBy, ListingType,
  Locality, PossessionStatus, PropertyType,
} from '@/types'

/**
 * The full facet set, ported from `realestate-mobile/app/filters.tsx`.
 *
 * Controlled: the page owns the filter object and decides when it reaches the
 * server — the desktop sidebar applies live, the mobile sheet applies on its
 * footer button. Nothing here knows which.
 */

// A tile can stand for more than one backend enum value — "Villa / House" and
// "Commercial" each cover two.
const TYPE_TILES: (TileOption<string> & { types: PropertyType[] })[] = [
  { value: 'apartment',  label: 'Apartment',    icon: Building2, types: ['APARTMENT', 'BUILDER_FLOOR'] },
  { value: 'villa',      label: 'Villa / House', icon: Home,     types: ['VILLA', 'INDEPENDENT_HOUSE'] },
  { value: 'plot',       label: 'Plot / Land',  icon: Map,       types: ['PLOT'] },
  { value: 'farm',       label: 'Farm Land',    icon: Leaf,      types: ['AGRICULTURAL_LAND'] },
  { value: 'commercial', label: 'Commercial',   icon: Store,     types: ['COMMERCIAL_OFFICE', 'COMMERCIAL_SHOP'] },
  { value: 'warehouse',  label: 'Warehouse',    icon: Package,   types: ['WAREHOUSE'] },
]

const FURNISHING_TILES: TileOption<FurnishingStatus>[] = [
  { value: 'FULLY_FURNISHED', label: 'Furnished',      icon: Sofa },
  { value: 'SEMI_FURNISHED',  label: 'Semi Furnished', icon: Tv },
  { value: 'UNFURNISHED',     label: 'Unfurnished',    icon: Package },
]

// "Builder" is the user-facing word for the PROMOTER enum value.
const POSTED_BY_TILES: TileOption<ListedBy>[] = [
  { value: 'OWNER',    label: 'Owner',   icon: User },
  { value: 'AGENT',    label: 'Agent',   icon: Users },
  { value: 'PROMOTER', label: 'Builder', icon: Landmark },
]

const SALE_BUDGETS = [
  { label: '< ₹20 L',     min: undefined, max: 2_000_000 },
  { label: '₹20L – ₹50L', min: 2_000_000, max: 5_000_000 },
  { label: '₹50L – ₹1Cr', min: 5_000_000, max: 10_000_000 },
  { label: '> ₹1 Cr',     min: 10_000_000, max: undefined },
]
const RENT_BUDGETS = [
  { label: '< ₹10k',      min: undefined, max: 10_000 },
  { label: '₹10k – ₹20k', min: 10_000, max: 20_000 },
  { label: '₹20k – ₹40k', min: 20_000, max: 40_000 },
  { label: '> ₹40k',      min: 40_000, max: undefined },
]
const AREA_PRESETS = [
  { label: '< 500',       min: undefined, max: 500 },
  { label: '500 – 1000',  min: 500,  max: 1000 },
  { label: '1000 – 2000', min: 1000, max: 2000 },
  { label: '> 2000',      min: 2000, max: undefined },
]

const FACINGS: Facing[] = ['NORTH', 'SOUTH', 'EAST', 'WEST', 'NORTH_EAST', 'NORTH_WEST', 'SOUTH_EAST', 'SOUTH_WEST']
const APPROVALS: ApprovalAuthority[] = ['DTCP', 'CMDA', 'TNHB', 'CMA', 'RERA', 'LOCAL', 'OTHER']
const POSSESSIONS: PossessionStatus[] = ['READY_TO_MOVE', 'UNDER_CONSTRUCTION', 'NEW_LAUNCH']

const prettyEnum = (v: string) => v.split('_').map(w => w[0] + w.slice(1).toLowerCase()).join(' ')

export default function FilterPanel({
  value, onChange, localities, amenities, cityName,
}: {
  value: SearchFilters
  onChange: (next: SearchFilters) => void
  localities: Locality[]
  amenities: Amenity[]
  cityName?: string
}) {
  const [open, setOpen] = useState<string | null>(null)
  const f = value
  const patch = (p: Partial<SearchFilters>) => {
    const next = { ...f, ...p }
    // Undefined means "no filter" — drop the key so it never reaches the query.
    for (const k of Object.keys(p) as (keyof SearchFilters)[]) if (next[k] === undefined) delete next[k]
    onChange(next)
  }

  const isRent = f.listingType === 'RENT' || f.listingType === 'PG'
  const budgets = isRent ? RENT_BUDGETS : SALE_BUDGETS

  const typeKeys = TYPE_TILES.filter(t => t.types.some(x => f.propertyTypes?.includes(x))).map(t => t.value)
  const toggleTypeTile = (key: string) => {
    const tile = TYPE_TILES.find(t => t.value === key)
    if (!tile) return
    const on = typeKeys.includes(key)
    const next = on
      ? (f.propertyTypes ?? []).filter(x => !tile.types.includes(x))
      : [...(f.propertyTypes ?? []), ...tile.types]
    patch({ propertyTypes: next.length ? next : undefined })
  }

  const numOrUndef = (s: string) => {
    const n = Number(s)
    return s !== '' && Number.isFinite(n) ? n : undefined
  }

  return (
    <div>
      <NumberedSection n={1} title="Looking For">
        <ChipRow
          options={[
            { label: 'Buy', value: 'SALE' },
            { label: 'Rent', value: 'RENT' },
            { label: 'PG', value: 'PG' },
          ]}
          value={f.listingType ?? null}
          onChange={v => patch({
            listingType: v === f.listingType ? undefined : (v as ListingType),
            // Sale and rent budgets are different scales — a carried-over band
            // would silently mean something else.
            minPrice: undefined, maxPrice: undefined,
          })}
        />
      </NumberedSection>

      <NumberedSection n={2} title="Property Type" hint="Select one or more">
        <OptionTileGroup options={TYPE_TILES} values={typeKeys} onToggle={toggleTypeTile} />
      </NumberedSection>

      <NumberedSection n={3} title="Budget Range">
        <RangeInputs
          minLabel="Min Price" maxLabel="Max Price"
          minValue={f.minPrice != null ? String(f.minPrice) : ''}
          maxValue={f.maxPrice != null ? String(f.maxPrice) : ''}
          onMin={v => patch({ minPrice: numOrUndef(v) })}
          onMax={v => patch({ maxPrice: numOrUndef(v) })}
          placeholderMin="₹ Min" placeholderMax="₹ Max"
        />
        <ChipRow
          size="sm"
          options={budgets.map(b => ({ label: b.label, value: b.label }))}
          value={budgets.find(b => b.min === f.minPrice && b.max === f.maxPrice)?.label ?? null}
          onChange={label => {
            const b = budgets.find(x => x.label === label)
            if (!b) return
            const same = b.min === f.minPrice && b.max === f.maxPrice
            patch({ minPrice: same ? undefined : b.min, maxPrice: same ? undefined : b.max })
          }}
        />
      </NumberedSection>

      <NumberedSection n={4} title="BHK / Configuration">
        <ChipRow
          size="sm"
          options={[1, 2, 3, 4, 5].map(n => ({ label: n === 5 ? '5+ BHK' : `${n} BHK`, value: String(n) }))}
          value={f.minBedrooms != null ? String(f.minBedrooms) : null}
          onChange={v => patch({ minBedrooms: Number(v) === f.minBedrooms ? undefined : Number(v) })}
        />
      </NumberedSection>

      <NumberedSection n={5} title="Area (sq.ft)">
        <RangeInputs
          minLabel="Min Area" maxLabel="Max Area"
          minValue={f.minArea != null ? String(f.minArea) : ''}
          maxValue={f.maxArea != null ? String(f.maxArea) : ''}
          onMin={v => patch({ minArea: numOrUndef(v) })}
          onMax={v => patch({ maxArea: numOrUndef(v) })}
          placeholderMin="Min sq.ft" placeholderMax="Max sq.ft"
        />
        <ChipRow
          size="sm"
          options={AREA_PRESETS.map(a => ({ label: a.label, value: a.label }))}
          value={AREA_PRESETS.find(a => a.min === f.minArea && a.max === f.maxArea)?.label ?? null}
          onChange={label => {
            const a = AREA_PRESETS.find(x => x.label === label)
            if (!a) return
            const same = a.min === f.minArea && a.max === f.maxArea
            patch({ minArea: same ? undefined : a.min, maxArea: same ? undefined : a.max })
          }}
        />
      </NumberedSection>

      <NumberedSection n={6} title="Location" hint={cityName}>
        {localities.length ? (
          <ChipRow
            size="sm"
            options={localities.map(l => ({ label: l.name, value: l.id }))}
            values={f.localityIds ?? []}
            onToggle={v => patch({ localityIds: toggleIn(f.localityIds, v) })}
          />
        ) : (
          <p className="text-[13px] text-slate-500">
            {cityName ? `No localities available for ${cityName}.` : 'Pick a city to filter by locality.'}
          </p>
        )}
      </NumberedSection>

      <NumberedSection n={7} title="Possession Status">
        <ChipRow
          size="sm"
          options={POSSESSIONS.map(v => ({ label: prettyEnum(v), value: v }))}
          values={f.possessionStatuses ?? []}
          onToggle={v => patch({ possessionStatuses: toggleIn(f.possessionStatuses, v as PossessionStatus) })}
        />
      </NumberedSection>

      <NumberedSection n={8} title="Furnishing">
        <OptionTileGroup
          options={FURNISHING_TILES}
          values={f.furnishings ?? []}
          onToggle={v => patch({ furnishings: toggleIn(f.furnishings, v) })}
        />
      </NumberedSection>

      <NumberedSection n={9} title="Posted By">
        <OptionTileGroup
          options={POSTED_BY_TILES}
          values={f.listedBys ?? []}
          onToggle={v => patch({ listedBys: toggleIn(f.listedBys, v) })}
        />
      </NumberedSection>

      <NumberedSection n={10} title="Verified Properties Only">
        <Toggle
          label="Show only verified properties"
          checked={!!f.verifiedOnly}
          onChange={v => patch({ verifiedOnly: v || undefined })}
        />
      </NumberedSection>

      <NumberedSection n={11} title="Additional Filters" hint="These change with property type">
        <ExpandRow label="Bathrooms" icon={Bath}
          summary={f.minBathrooms != null ? `${f.minBathrooms}+` : 'Any'}
          expanded={open === 'bath'} onToggle={() => setOpen(open === 'bath' ? null : 'bath')}>
          <ChipRow size="sm"
            options={[1, 2, 3, 4].map(n => ({ label: `${n}+`, value: String(n) }))}
            value={f.minBathrooms != null ? String(f.minBathrooms) : null}
            onChange={v => patch({ minBathrooms: Number(v) === f.minBathrooms ? undefined : Number(v) })}
          />
        </ExpandRow>

        <ExpandRow label="Floor" icon={Layers}
          summary={f.maxFloor != null ? `Up to ${f.maxFloor}` : 'Any'}
          expanded={open === 'floor'} onToggle={() => setOpen(open === 'floor' ? null : 'floor')}>
          <ChipRow size="sm"
            options={[0, 3, 5, 10].map(n => ({ label: n === 0 ? 'Ground' : `Up to ${n}`, value: String(n) }))}
            value={f.maxFloor != null ? String(f.maxFloor) : null}
            onChange={v => patch({ maxFloor: Number(v) === f.maxFloor ? undefined : Number(v) })}
          />
        </ExpandRow>

        <ExpandRow label="Facing" icon={Compass}
          summary={f.facings?.length ? `${f.facings.length} selected` : 'Any'}
          expanded={open === 'facing'} onToggle={() => setOpen(open === 'facing' ? null : 'facing')}>
          <ChipRow size="sm"
            options={FACINGS.map(v => ({ label: prettyEnum(v), value: v }))}
            values={f.facings ?? []}
            onToggle={v => patch({ facings: toggleIn(f.facings, v as Facing) })}
          />
        </ExpandRow>

        <ExpandRow label="Parking" icon={Car}
          summary={f.parkingRequired ? 'Required' : 'Any'}
          expanded={open === 'parking'} onToggle={() => setOpen(open === 'parking' ? null : 'parking')}>
          <Toggle label="Must have parking" checked={!!f.parkingRequired}
            onChange={v => patch({ parkingRequired: v || undefined })} />
        </ExpandRow>

        <ExpandRow label="Age of Property" icon={Timer}
          summary={f.maxAge != null ? `Under ${f.maxAge} yrs` : 'Any'}
          expanded={open === 'age'} onToggle={() => setOpen(open === 'age' ? null : 'age')}>
          <ChipRow size="sm"
            options={[0, 1, 5, 10].map(n => ({ label: n === 0 ? 'New' : `Under ${n} yrs`, value: String(n) }))}
            value={f.maxAge != null ? String(f.maxAge) : null}
            onChange={v => patch({ maxAge: Number(v) === f.maxAge ? undefined : Number(v) })}
          />
        </ExpandRow>

        <ExpandRow label="Amenities" icon={Sparkles}
          summary={f.amenityIds?.length ? `${f.amenityIds.length} selected` : 'Select'}
          expanded={open === 'amen'} onToggle={() => setOpen(open === 'amen' ? null : 'amen')}>
          {amenities.length ? (
            <>
              <p className="text-xs text-slate-500 mb-2.5">Listings must have all the amenities you pick.</p>
              <ChipRow size="sm"
                options={amenities.map(a => ({ label: a.name, value: a.id }))}
                values={f.amenityIds ?? []}
                onToggle={v => patch({ amenityIds: toggleIn(f.amenityIds, v) })}
              />
            </>
          ) : <p className="text-[13px] text-slate-500">Couldn&apos;t load amenities.</p>}
        </ExpandRow>

        <ExpandRow label="Approved By" icon={ShieldCheck} last
          summary={f.approvalAuthorities?.length ? `${f.approvalAuthorities.length} selected` : 'Any'}
          expanded={open === 'appr'} onToggle={() => setOpen(open === 'appr' ? null : 'appr')}>
          <ChipRow size="sm"
            options={APPROVALS.map(a => ({ label: a, value: a }))}
            values={f.approvalAuthorities ?? []}
            onToggle={v => patch({ approvalAuthorities: toggleIn(f.approvalAuthorities, v as ApprovalAuthority) })}
          />
        </ExpandRow>
      </NumberedSection>
    </div>
  )
}

function RangeInputs({
  minLabel, maxLabel, minValue, maxValue, onMin, onMax, placeholderMin, placeholderMax,
}: {
  minLabel: string; maxLabel: string
  minValue: string; maxValue: string
  onMin: (v: string) => void; onMax: (v: string) => void
  placeholderMin: string; placeholderMax: string
}) {
  const cls = 'w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl outline-none ' +
    'text-slate-700 placeholder-slate-400 transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-50'
  const digits = (v: string) => v.replace(/[^0-9]/g, '')

  return (
    <div className="flex items-end gap-2.5 mb-3.5">
      <div className="flex-1">
        <label className="block text-xs font-medium text-slate-500 mb-1.5">{minLabel}</label>
        <input inputMode="numeric" value={minValue} placeholder={placeholderMin} className={cls}
          onChange={e => onMin(digits(e.target.value))} />
      </div>
      <span className="text-[13px] text-slate-500 pb-3">to</span>
      <div className="flex-1">
        <label className="block text-xs font-medium text-slate-500 mb-1.5">{maxLabel}</label>
        <input inputMode="numeric" value={maxValue} placeholder={placeholderMax} className={cls}
          onChange={e => onMax(digits(e.target.value))} />
      </div>
    </div>
  )
}
