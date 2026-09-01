import type { SearchParams } from '@/types'

/**
 * The filter model shared by the results page and its filter panel.
 *
 * Ported from `realestate-mobile/src/lib/searchFilters.ts` so both clients
 * describe a search the same way. Derived from SearchParams rather than
 * redeclared, so adding a backend filter is a one-line change in
 * `types/index.ts` instead of four. The omitted keys are the ones the *page*
 * owns: keyword comes from the search box, paging/sort from the results list.
 */
export type SearchFilters = Omit<SearchParams, 'page' | 'size' | 'sort' | 'keyword'>

const asArray = (v: string[]): string[] | undefined => (v.length ? v : undefined)

const asNum = (s: string | null): number | undefined => {
  const n = Number(s)
  return s != null && s !== '' && Number.isFinite(n) ? n : undefined
}

const asBool = (s: string | null): true | undefined => (s === 'true' ? true : undefined)

const asStr = <T extends string>(s: string | null): T | undefined => (s ? (s as T) : undefined)

/**
 * Rebuild filters from the URL. Undefined keys are dropped entirely rather than
 * set to undefined, so spreading the result never clobbers a value.
 */
export function filtersFromSearchParams(p: URLSearchParams): SearchFilters {
  const f: SearchFilters = {}
  const set = <K extends keyof SearchFilters>(k: K, v: SearchFilters[K]) => {
    if (v !== undefined) f[k] = v
  }

  set('citySlug',      asStr(p.get('citySlug')))
  set('listingType',   asStr(p.get('listingType')))
  set('propertyType',  asStr(p.get('propertyType')))
  set('propertyTypes', asArray(p.getAll('propertyTypes')) as SearchFilters['propertyTypes'])
  set('listingTypes',  asArray(p.getAll('listingTypes')) as SearchFilters['listingTypes'])
  set('furnishings',   asArray(p.getAll('furnishings')) as SearchFilters['furnishings'])
  set('localityIds',   asArray(p.getAll('localityIds')))
  set('amenityIds',    asArray(p.getAll('amenityIds')))
  set('possessionStatuses',  asArray(p.getAll('possessionStatuses')) as SearchFilters['possessionStatuses'])
  set('listedBys',           asArray(p.getAll('listedBys')) as SearchFilters['listedBys'])
  set('facings',             asArray(p.getAll('facings')) as SearchFilters['facings'])
  set('approvalAuthorities', asArray(p.getAll('approvalAuthorities')) as SearchFilters['approvalAuthorities'])
  set('minPrice',     asNum(p.get('minPrice')))
  set('maxPrice',     asNum(p.get('maxPrice')))
  set('minBedrooms',  asNum(p.get('minBedrooms')))
  set('maxBedrooms',  asNum(p.get('maxBedrooms')))
  set('minArea',      asNum(p.get('minArea')))
  set('maxArea',      asNum(p.get('maxArea')))
  set('minBathrooms', asNum(p.get('minBathrooms')))
  set('maxFloor',     asNum(p.get('maxFloor')))
  set('maxAge',       asNum(p.get('maxAge')))
  set('parkingRequired', asBool(p.get('parkingRequired')))
  set('verifiedOnly',    asBool(p.get('verifiedOnly')))
  set('negotiableOnly',  asBool(p.get('negotiableOnly')))
  set('featuredOnly',    asBool(p.get('featuredOnly')))
  return f
}

/**
 * Serialize filters into a query string. Arrays stay repeated keys — which is
 * what Spring binds to List<T>, and what axios emits with `indexes: null`.
 * Flattening them to a comma string would bind as a single malformed enum.
 */
export function filtersToQuery(f: SearchFilters, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null) continue
    if (Array.isArray(v)) v.forEach(x => q.append(k, String(x)))
    else q.set(k, String(v))
  }
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v)
  return q.toString()
}

/**
 * Badge count on the Filters button — counts filter *groups*, not values, so
 * picking three amenities reads as one active filter rather than three.
 * Price and area each collapse to one group for the same reason.
 */
export function activeFilterCount(f: SearchFilters): number {
  const groups: unknown[] = [
    f.listingType ?? f.listingTypes,
    f.propertyType ?? f.propertyTypes,
    f.minPrice ?? f.maxPrice,
    f.minArea ?? f.maxArea,
    f.minBedrooms ?? f.maxBedrooms,
    f.localityIds,
    f.possessionStatuses,
    f.furnishings,
    f.listedBys,
    f.facings,
    f.approvalAuthorities,
    f.amenityIds,
    f.minBathrooms,
    f.maxFloor,
    f.maxAge,
    f.parkingRequired,
    f.verifiedOnly,
    f.negotiableOnly,
    f.featuredOnly,
  ]
  return groups.filter(v => v !== undefined && !(Array.isArray(v) && v.length === 0)).length
}

/** Toggle a value in/out of an optional list, collapsing empty to undefined. */
export function toggleIn<T>(list: T[] | undefined, v: T): T[] | undefined {
  const next = list?.includes(v) ? list.filter(x => x !== v) : [...(list ?? []), v]
  return next.length ? next : undefined
}
