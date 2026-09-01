'use client'
import {
  ChipField, CounterField, Row2, SectionLabel, StepHeading, UnitField, WizardStepper, WizardToggle,
} from './fields'
import {
  AREA_UNIT_LABELS, DESCRIPTION_MAX, TITLE_MAX, areaUnitsFor, isAgri, isBuilding,
  isPlotOrLand, isRental, isResidentialBuilding, pricePerUnitLabel,
  type AreaUnit, type WizardState,
} from '@/lib/postWizard'

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

const FACINGS = ['East', 'West', 'North', 'South', 'North East', 'North West', 'South East', 'South West']
  .map(f => ({ value: f, label: f }))

/** Step 3 — everything about the property itself. Location is Step 4. */
export default function StepPropertyDetails({ state, set }: { state: WizardState; set: Setter }) {
  const building = isBuilding(state)
  const land = isPlotOrLand(state)
  const homes = isResidentialBuilding(state)
  const rental = isRental(state)
  const perUnit = pricePerUnitLabel(state)
  const priceLabel = rental ? 'Monthly rent' : 'Total price'

  /**
   * Single-select that clears on a second click. Every chip group below is
   * optional, and without this there is no way back to "not specified" once a
   * seller picks the wrong one.
   */
  const pickOrClear = <K extends keyof WizardState>(key: K) => (v: string) =>
    set(key, (state[key] === v ? null : v) as WizardState[K])

  return (
    <div>
      <StepHeading title="Property details" subtitle="Tell us more about your property." />

      <CounterField label="Listing title" name="title" required max={TITLE_MAX}
        placeholder={land ? 'e.g. 2-acre coconut farm near Pollachi' : 'e.g. 3BHK in RS Puram with park view'}
        value={state.title} onChange={v => set('title', v)} />
      <CounterField label="Description" max={DESCRIPTION_MAX} multiline rows={4}
        placeholder="What makes this property worth seeing? Mention the neighbourhood, water, approach road…"
        value={state.description} onChange={v => set('description', v)} />

      <SectionLabel>Price</SectionLabel>
      <CounterField label={`${priceLabel} (₹)`} name="price" required numeric maxLength={12} placeholder="0"
        value={state.price} onChange={v => set('price', v)} hint={perUnit ?? undefined} />
      <WizardToggle label="Price is negotiable" value={state.priceNegotiable}
        onChange={v => set('priceNegotiable', v)} />
      {rental && (
        <CounterField label="Security deposit (₹)" numeric maxLength={12} placeholder="0"
          value={state.securityDeposit} onChange={v => set('securityDeposit', v)} />
      )}

      <SectionLabel>Size</SectionLabel>
      <UnitField
        label={land ? 'Land area' : 'Built-up area'}
        name="areaValue"
        value={state.areaValue}
        onChange={v => set('areaValue', v)}
        unit={state.areaUnit}
        unitOptions={areaUnitsFor(state).map(u => ({ value: u, label: AREA_UNIT_LABELS[u] }))}
        onUnitChange={u => set('areaUnit', u as AreaUnit)}
        hint={land ? 'Cents and acres are converted for you — buyers see both.' : undefined}
      />

      {building && (
        <>
          <CounterField label="Carpet area (sq.ft)" numeric maxLength={7} placeholder="0"
            hint="The usable area inside the walls. Buyers trust listings that state it."
            value={state.carpetAreaSqft} onChange={v => set('carpetAreaSqft', v)} />
          {homes && state.listingType !== 'PG' && (
            <ChipField label="Bedrooms" name="bedrooms" required
              options={['1', '2', '3', '4', '5', '6'].map(n => ({ value: n, label: n === '6' ? '6+ BHK' : `${n} BHK` }))}
              value={state.bedrooms || null} onChange={v => set('bedrooms', v)} />
          )}
          <Row2>
            <CounterField label="Bathrooms" numeric maxLength={2} placeholder="0"
              value={state.bathrooms} onChange={v => set('bathrooms', v)} />
            {homes ? (
              <CounterField label="Balconies" numeric maxLength={2} placeholder="0"
                value={state.balconies} onChange={v => set('balconies', v)} />
            ) : <div />}
          </Row2>
          <Row2>
            <CounterField label="Floor number" numeric maxLength={3} placeholder="0"
              value={state.floorNumber} onChange={v => set('floorNumber', v)} />
            <CounterField label="Total floors" numeric maxLength={3} placeholder="0"
              value={state.totalFloors} onChange={v => set('totalFloors', v)} />
          </Row2>
          <ChipField label="Furnishing"
            options={[
              { value: 'UNFURNISHED',     label: 'Unfurnished' },
              { value: 'SEMI_FURNISHED',  label: 'Semi furnished' },
              { value: 'FULLY_FURNISHED', label: 'Fully furnished' },
            ]}
            value={state.furnishing}
            onChange={v => set('furnishing', v as WizardState['furnishing'])} />
          <ChipField label="Possession"
            options={[
              { value: 'READY_TO_MOVE',      label: 'Ready to move' },
              { value: 'UNDER_CONSTRUCTION', label: 'Under construction' },
              { value: 'NEW_LAUNCH',         label: 'New launch' },
            ]}
            value={state.possessionStatus} onChange={pickOrClear('possessionStatus')} />
          <CounterField label="Age of property (years)" numeric maxLength={3} placeholder="0"
            value={state.ageOfProperty} onChange={v => set('ageOfProperty', v)} />
          <WizardToggle label="Parking available" value={state.parkingAvailable}
            onChange={v => {
              set('parkingAvailable', v)
              // Turning the toggle on seeds one slot — the common case — and
              // turning it off clears the count so the two can never disagree.
              set('parkingCount', v ? Math.max(state.parkingCount, 1) : 0)
            }} />
          {state.parkingAvailable && (
            <WizardStepper label="Parking slots" value={state.parkingCount} min={1} max={20}
              onChange={n => set('parkingCount', n)} />
          )}
          {rental && (
            <ChipField label="Preferred tenant"
              options={[
                { value: 'FAMILY',         label: 'Family' },
                { value: 'BACHELOR_MEN',   label: 'Bachelors (Men)' },
                { value: 'BACHELOR_WOMEN', label: 'Bachelors (Women)' },
                { value: 'ANYONE',         label: 'Anyone' },
              ]}
              value={state.preferredTenant} onChange={pickOrClear('preferredTenant')} />
          )}
        </>
      )}

      {land && (
        <>
          <Row2>
            <CounterField label="Length (ft)" numeric maxLength={5} placeholder="0"
              value={state.plotLengthFt} onChange={v => set('plotLengthFt', v)} />
            <CounterField label="Breadth (ft)" numeric maxLength={5} placeholder="0"
              value={state.plotBreadthFt} onChange={v => set('plotBreadthFt', v)} />
          </Row2>
          <CounterField label="Road width (ft)" numeric maxLength={4} placeholder="e.g. 30"
            hint="The approach road. It is the first thing a plot buyer asks about."
            value={state.roadWidthFt} onChange={v => set('roadWidthFt', v)} />
          <ChipField label="Approval authority"
            options={[
              { value: 'DTCP', label: 'DTCP' }, { value: 'CMDA', label: 'CMDA' },
              { value: 'TNHB', label: 'TNHB' }, { value: 'CMA', label: 'CMA' },
              { value: 'RERA', label: 'RERA' }, { value: 'LOCAL', label: 'Panchayat / Local' },
              { value: 'OTHER', label: 'Other' }, { value: 'NONE', label: 'Unapproved' },
            ]}
            value={state.approvalAuthority} onChange={pickOrClear('approvalAuthority')} />
        </>
      )}

      {isAgri(state) && (
        <ChipField label="Soil type"
          options={[
            { value: 'RED', label: 'Red' }, { value: 'BLACK', label: 'Black' },
            { value: 'ALLUVIAL', label: 'Alluvial' }, { value: 'LATERITE', label: 'Laterite' },
            { value: 'SANDY', label: 'Sandy' }, { value: 'CLAY', label: 'Clay' },
            { value: 'LOAM', label: 'Loam' }, { value: 'OTHER', label: 'Other' },
          ]}
          value={state.soilType} onChange={pickOrClear('soilType')} />
      )}

      <SectionLabel>Ownership</SectionLabel>
      <ChipField label="Facing" options={FACINGS} value={state.facing || null}
        onChange={v => set('facing', state.facing === v ? '' : v)} />
      <ChipField label="Ownership type"
        options={[
          { value: 'SINGLE',    label: 'Single owner' },
          { value: 'JOINT',     label: 'Joint' },
          { value: 'INHERITED', label: 'Inherited' },
          { value: 'GIFT',      label: 'Gift' },
          { value: 'COMPANY',   label: 'Company' },
          { value: 'TRUST',     label: 'Trust' },
        ]}
        value={state.ownershipType} onChange={pickOrClear('ownershipType')}
        hint="Click a selected chip again to clear it." />
    </div>
  )
}
