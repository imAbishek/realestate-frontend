'use client'
import { useState, useEffect, useCallback, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { X, SlidersHorizontal } from 'lucide-react'
import { propertyApi, searchApi } from '@/lib/api'
import PropertyCard from '@/components/property/PropertyCard'
import SearchBar from '@/components/search/SearchBar'
import FilterPanel from '@/components/search/FilterPanel'
import Select from '@/components/ui/Select'
import {
  activeFilterCount, filtersFromSearchParams, type SearchFilters,
} from '@/lib/searchFilters'
import type {
  Amenity, City, Locality, PropertyCard as PropertyCardType, ListingType, Page,
} from '@/types'

const LISTING_TYPE_LABEL: Record<ListingType, string> = { SALE: 'Buy', RENT: 'Rent', PG: 'PG / Co-living' }
const LISTING_NOUN: Record<ListingType, string> = { SALE: 'sale', RENT: 'rental', PG: 'PG' }

const prettyEnum = (v: string) => v.replace(/_/g, ' ').toLowerCase()

// ── Main page content — separated so Suspense can wrap useSearchParams() ──
function PropertiesContent() {
  const searchParams = useSearchParams()

  // Applied filters — the ones the results reflect. Seeded from the URL and
  // re-seeded whenever it changes (Navbar Buy/Rent/PG links while already here).
  const [filters, setFilters] = useState<SearchFilters>(() => filtersFromSearchParams(searchParams))
  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '')
  const [sort,    setSort]    = useState('createdAt,desc')
  const [page,    setPage]    = useState(0)
  const [results, setResults] = useState<Page<PropertyCardType> | null>(null)
  const [loading, setLoading] = useState(false)

  // Reference data for the Location + Amenities facets.
  const [cities,      setCities]      = useState<City[]>([])
  const [localities,  setLocalities]  = useState<Locality[]>([])
  const [amenities,   setAmenities]   = useState<Amenity[]>([])

  // Mobile sheet edits a draft; desktop sidebar applies live.
  const [sheetOpen, setSheetOpen] = useState(false)
  const [draft,     setDraft]     = useState<SearchFilters>(filters)
  const [draftCount,   setDraftCount]   = useState<number | null>(null)
  const [draftCounting, setDraftCounting] = useState(false)

  // Sync filter state when the URL search params change. Done during render via
  // the "store previous value" pattern rather than in an effect — React applies
  // it before paint with no extra commit.
  const paramsKey = searchParams.toString()
  const [prevParamsKey, setPrevParamsKey] = useState(paramsKey)
  if (paramsKey !== prevParamsKey) {
    setPrevParamsKey(paramsKey)
    setFilters(filtersFromSearchParams(searchParams))
    setKeyword(searchParams.get('keyword') || '')
    setPage(0)
  }

  // The result-count noun uses a single "primary" listing type.
  const primaryListing: ListingType = filters.listingType ?? 'SALE'

  useEffect(() => {
    searchApi.cities().then(r => setCities(r.data)).catch(() => setCities([]))
    searchApi.amenities().then(r => setAmenities(r.data)).catch(() => setAmenities([]))
  }, [])

  // Localities need a city id, which the URL carries only as a slug.
  const cityId   = cities.find(c => c.slug === filters.citySlug)?.id
  const cityName = cities.find(c => c.slug === filters.citySlug)?.name
  useEffect(() => {
    if (!cityId) return
    let alive = true
    searchApi.localities(cityId)
      .then(r => { if (alive) setLocalities(r.data) })
      .catch(() => { if (alive) setLocalities([]) })
    return () => { alive = false }
  }, [cityId])
  // Stale localities from a previous city must not show while the fetch is in
  // flight — derive rather than clearing state from the effect body.
  const localityOptions = cityId ? localities : []

  const fetchResults = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await propertyApi.search({
        ...filters,
        ...(keyword ? { keyword } : {}),
        sort, page, size: 12,
      })
      setResults(data)
    } catch {
      // Search errors are non-fatal; the empty state UI handles it
    } finally {
      setLoading(false)
    }
  }, [filters, keyword, sort, page])

  // Data-fetch effect: synchronizes results with the current filters.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchResults() }, [fetchResults])

  // Live count behind the sheet's Apply button — debounced, size:1, we only
  // read totalElements. Mirrors the mobile filter screen.
  useEffect(() => {
    if (!sheetOpen) return
    let alive = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraftCounting(true)
    const t = setTimeout(async () => {
      try {
        const { data } = await propertyApi.search({ ...draft, page: 0, size: 1 })
        if (alive) setDraftCount(data.totalElements)
      } catch {
        if (alive) setDraftCount(null)   // button falls back to a generic label
      } finally {
        if (alive) setDraftCounting(false)
      }
    }, 350)
    return () => { alive = false; clearTimeout(t) }
  }, [draft, sheetOpen])

  function applyLive(next: SearchFilters) { setFilters(next); setPage(0) }

  function openSheet() { setDraft(filters); setDraftCount(null); setSheetOpen(true) }
  function applySheet() { setFilters(draft); setPage(0); setSheetOpen(false) }

  const clearAll: SearchFilters = useMemo(
    () => (filters.citySlug ? { citySlug: filters.citySlug } : {}),
    [filters.citySlug],
  )

  const facetCount = activeFilterCount(filters)

  // Removable chips for the facets whose values read well as a word.
  const activeChips = [
    ...(cityName ? [{ label: cityName, clear: () => applyLive({ ...filters, citySlug: undefined }) }] : []),
    ...(keyword  ? [{ label: keyword,  clear: () => { setKeyword(''); setPage(0) } }] : []),
    ...(filters.listingType ? [{ label: LISTING_TYPE_LABEL[filters.listingType], clear: () => applyLive({ ...filters, listingType: undefined }) }] : []),
    ...(filters.propertyTypes ?? []).map(t => ({
      label: prettyEnum(t),
      clear: () => applyLive({ ...filters, propertyTypes: filters.propertyTypes!.filter(v => v !== t) }),
    })),
    ...(filters.furnishings ?? []).map(v => ({
      label: prettyEnum(v),
      clear: () => applyLive({ ...filters, furnishings: filters.furnishings!.filter(x => x !== v) }),
    })),
    ...(filters.listedBys ?? []).map(v => ({
      label: prettyEnum(v),
      clear: () => applyLive({ ...filters, listedBys: filters.listedBys!.filter(x => x !== v) }),
    })),
    ...(filters.minBedrooms != null ? [{ label: `${filters.minBedrooms}+ BHK`, clear: () => applyLive({ ...filters, minBedrooms: undefined }) }] : []),
    ...(filters.verifiedOnly ? [{ label: 'Verified only', clear: () => applyLive({ ...filters, verifiedOnly: undefined }) }] : []),
  ]

  const panel = (value: SearchFilters, onChange: (n: SearchFilters) => void) => (
    <FilterPanel
      value={value}
      onChange={onChange}
      localities={localityOptions}
      amenities={amenities}
      cityName={cityName}
    />
  )

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top search bar — sticky below the main navbar (h-16 = 4rem) */}
      <div className="bg-white border-b border-slate-100 sticky top-16 z-40 overflow-x-hidden">
        {/* Listing type tabs — mobile only (quick single-select) */}
        <div className="md:hidden flex border-b border-slate-100">
          {(['SALE', 'RENT', 'PG'] as ListingType[]).map(t => (
            <button key={t} onClick={() => applyLive({ ...filters, listingType: t })}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors
                ${filters.listingType === t ? 'text-brand-600 border-b-2 border-brand-600' : 'text-slate-400'}`}>
              {LISTING_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="px-4 py-3 flex gap-2 items-center">
          <div className="flex-1 min-w-0"><SearchBar compact currentListingType={primaryListing} /></div>
          {/* Mobile filter button */}
          <button
            onClick={openSheet}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 bg-white shrink-0 hover:border-brand-400 transition-colors">
            <SlidersHorizontal size={15} />
            Filters
            {facetCount > 0 && (
              <span className="ml-0.5 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-brand-600 text-white text-[10px] font-bold">
                {facetCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile full-screen filter sheet — mirrors app/filters.tsx */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col bg-slate-50">
          <div className="flex items-center gap-3 bg-brand-600 px-4 py-3.5 shrink-0">
            <button onClick={() => setSheetOpen(false)} aria-label="Close filters" className="text-white">
              <X size={24} />
            </button>
            <div className="flex-1">
              <p className="text-base font-bold text-white leading-5">Filters</p>
              <p className="text-xs text-white/80">Find your perfect property</p>
            </div>
            <button onClick={() => setDraft(clearAll)} className="text-sm font-bold text-accent-400">Reset</button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {panel(draft, setDraft)}
          </div>

          <div className="flex gap-3 p-4 bg-white border-t border-slate-100 shadow-card shrink-0">
            <button onClick={() => setDraft(clearAll)}
              className="flex-1 py-3.5 rounded-xl border border-brand-600 text-sm font-bold text-brand-600">
              Reset
            </button>
            <button onClick={applySheet}
              className="flex-[2] py-3.5 rounded-xl bg-accent-400 text-sm font-bold text-brand-600">
              {draftCounting || draftCount == null
                ? 'Show Properties'
                : `Show ${draftCount} ${draftCount === 1 ? 'Property' : 'Properties'}`}
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        {/* Result count + chips + sort */}
        <div className="px-4 pt-3 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-slate-500">
              {results
                ? `${results.totalElements.toLocaleString()} ${filters.listingType ? LISTING_NOUN[primaryListing] + ' ' : ''}${results.totalElements === 1 ? 'property' : 'properties'}`
                : 'Searching...'}
            </span>
            <div className="shrink-0 w-36">
              <Select value={sort} onChange={v => { setSort(v); setPage(0) }} size="sm" required aria-label="Sort properties"
                options={[
                  { value: 'createdAt,desc', label: 'Newest first' },
                  { value: 'price,asc',      label: 'Price ↑' },
                  { value: 'price,desc',     label: 'Price ↓' },
                  { value: 'viewsCount,desc', label: 'Popular' },
                ]} />
            </div>
          </div>
          {activeChips.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeChips.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 bg-brand-50 text-brand-800 border border-brand-200 rounded-full px-3 py-0.5 text-xs font-medium capitalize">
                  {f.label}<button onClick={f.clear} aria-label={`Remove ${f.label}`}><X size={10} /></button>
                </span>
              ))}
              <button onClick={() => applyLive(clearAll)} className="text-xs text-slate-400 hover:text-brand-600 underline px-1">
                Clear all
              </button>
            </div>
          )}
        </div>

        <div className="flex">
          {/* Sidebar — applies live, no Apply button needed on a wide screen */}
          <aside className="hidden md:block w-72 shrink-0 bg-white border-r border-slate-100 min-h-screen">
            <div className="sticky top-[7.5rem] max-h-[calc(100vh-7.5rem)] overflow-y-auto p-5">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-bold text-slate-900">Filters</h2>
                {facetCount > 0 && (
                  <button onClick={() => applyLive(clearAll)} className="text-xs font-semibold text-brand-600 hover:underline">
                    Reset all
                  </button>
                )}
              </div>
              {panel(filters, applyLive)}
            </div>
          </aside>

          {/* Grid */}
          <main className="flex-1 p-4 min-w-0">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-soft h-64 animate-pulse" />
                ))}
              </div>
            ) : results?.content.length === 0 ? (
              <div className="text-center py-24">
                <p className="text-slate-500 text-lg mb-2">No properties found</p>
                <p className="text-slate-400 text-sm">Try adjusting your filters or switching to Buy / Rent / PG</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {results?.content.map(p => <PropertyCard key={p.id} property={p} />)}
              </div>
            )}

            {/* Pagination */}
            {results && results.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <button disabled={results.first} onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
                  ← Prev
                </button>
                {(() => {
                  const windowSize = 7
                  const half = Math.floor(windowSize / 2)
                  const start = Math.max(0, Math.min(page - half, results.totalPages - windowSize))
                  const end   = Math.min(results.totalPages, start + windowSize)
                  return Array.from({ length: end - start }, (_, i) => start + i).map(i => (
                    <button key={i} onClick={() => setPage(i)}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${page === i ? 'bg-brand-600 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                      {i + 1}
                    </button>
                  ))
                })()}
                <button disabled={results.last} onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50">
                  Next →
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}

// ── Exported page — wraps content in Suspense required by useSearchParams() ─
export default function PropertiesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 py-8 animate-pulse">
          <div className="h-12 bg-white rounded-2xl border border-slate-100 mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-soft h-64" />
            ))}
          </div>
        </div>
      </div>
    }>
      <PropertiesContent />
    </Suspense>
  )
}
