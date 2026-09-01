import Link from 'next/link'
import Image from 'next/image'
import { Bed, Bath, ImageIcon, MapPin, Maximize2, ShieldCheck, Star, Tag } from 'lucide-react'
import type { PropertyCard } from '@/types'
import Badge from '@/components/ui/Badge'
import ImagePlaceholder from '@/components/property/ImagePlaceholder'
import HeartButton from '@/components/property/HeartButton'
import {
  formatPrice, LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS, bedroomLabel, IMAGE_BLUR,
} from '@/lib/utils'

/**
 * The listing card used by the results grid and every other list on the site.
 *
 * Carries the mobile `PropertyResultCard` treatment — brass Featured badge,
 * extra-bold brand price, Verified + property-type chips in brand tint, and a
 * spec strip split by hairline dividers — on the web's vertical card, which a
 * three-column grid needs and the app's side-by-side split does not give.
 *
 * `variant="classic"` is the pre-2026-09 look, kept for the home page's Browse
 * carousel: the home layout was deliberately left untouched in the app-parity
 * pass, and the card is the one component the two pages share.
 */
export default function PropertyCard({
  property, variant = 'app',
}: {
  property: PropertyCard
  variant?: 'app' | 'classic'
}) {
  const { id, title, propertyType, price, priceUnit, bedrooms, bathrooms, areaSqft,
          localityName, cityName, primaryImageUrl, imageCount, isFeatured, isVerified,
          listingType } = property

  const specs: { icon: typeof Bed; label: string }[] = []
  if (bedrooms) specs.push({ icon: Bed, label: bedroomLabel(bedrooms) })
  specs.push({ icon: Maximize2, label: `${areaSqft.toLocaleString()} sq.ft` })
  if (bathrooms) specs.push({ icon: Bath, label: `${bathrooms} Bath` })

  if (variant === 'classic') {
    return (
      <Link href={`/properties/${id}`}
        className="group bg-white rounded-2xl border border-slate-100 shadow-soft overflow-hidden hover:border-brand-200 hover:shadow-card transition-all duration-200 block">
        <div className="relative h-44 bg-slate-100 overflow-hidden">
          {primaryImageUrl ? (
            <Image src={primaryImageUrl} alt={title} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              placeholder="blur" blurDataURL={IMAGE_BLUR}
              className="object-cover group-hover:scale-105 transition-transform duration-300" />
          ) : (
            <ImagePlaceholder label={false} />
          )}
          <div className="absolute top-3 left-3 flex gap-1.5">
            <Badge tone="slate" className="bg-white text-slate-700 border-transparent shadow-sm">{LISTING_TYPE_LABELS[listingType]}</Badge>
            {isFeatured && <Badge tone="accent" className="border-transparent shadow-sm">Featured</Badge>}
          </div>
          <HeartButton propertyId={id} className="absolute top-3 right-3 w-8 h-8" />
        </div>
        <div className="p-4">
          <p className="text-lg font-semibold text-brand-600 mb-1">{formatPrice(price, priceUnit)}</p>
          <h3 className="text-sm font-medium text-slate-800 mb-1 line-clamp-1">{title}</h3>
          <p className="flex items-center gap-1 text-xs text-slate-500 mb-3"><MapPin size={12} />{localityName}, {cityName}</p>
          <div className="flex items-center gap-3 pt-3 border-t border-slate-50">
            {bedrooms !== null && <span className="flex items-center gap-1 text-xs text-slate-500"><Bed size={13} />{bedroomLabel(bedrooms)}</span>}
            {bathrooms !== null && <span className="flex items-center gap-1 text-xs text-slate-500"><Bath size={13} />{bathrooms} Bath</span>}
            <span className="flex items-center gap-1 text-xs text-slate-500 ml-auto"><Maximize2 size={13} />{areaSqft.toLocaleString()} sqft</span>
          </div>
        </div>
      </Link>
    )
  }

  return (
    <Link href={`/properties/${id}`}
      className="group bg-white rounded-2xl border border-slate-100 shadow-soft overflow-hidden hover:border-brand-200 hover:shadow-card transition-all duration-200 block">
      <div className="relative h-44 bg-slate-100 overflow-hidden">
        {primaryImageUrl ? (
          <Image src={primaryImageUrl} alt={title} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            placeholder="blur" blurDataURL={IMAGE_BLUR}
            className="object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <ImagePlaceholder label={false} />
        )}
        {isFeatured && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-accent-400 text-white text-[10px] font-semibold px-2 py-1 rounded-lg shadow-sm">
            <Star size={10} fill="currentColor" />Featured
          </span>
        )}
        {imageCount > 1 && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 bg-slate-900/65 text-white text-[10px] font-semibold px-2 py-0.5 rounded">
            <ImageIcon size={10} />{imageCount}
          </span>
        )}
        <HeartButton propertyId={id} className="absolute top-2.5 right-2.5 w-8 h-8" />
      </div>

      <div className="p-4">
        <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-5">{title}</h3>
        <p className="flex items-center gap-1 text-[11px] text-slate-500 mt-1.5">
          <MapPin size={12} className="shrink-0" /><span className="truncate">{localityName}, {cityName}</span>
        </p>
        <p className="text-lg font-extrabold text-brand-600 mt-1.5">{formatPrice(price, priceUnit)}</p>

        <div className="flex flex-wrap gap-1.5 mt-2">
          {isVerified && (
            <span className="inline-flex items-center gap-1 bg-brand-50 text-brand-600 text-[10px] font-medium px-2 py-1 rounded-md">
              <ShieldCheck size={12} />Verified
            </span>
          )}
          <span className="inline-flex items-center gap-1 bg-brand-50 text-brand-600 text-[10px] font-medium px-2 py-1 rounded-md">
            <Tag size={12} />{PROPERTY_TYPE_LABELS[propertyType]}
          </span>
        </div>

        <div className="flex items-center mt-3 pt-3 border-t border-slate-50">
          {specs.map((s, i) => {
            const Icon = s.icon
            return (
              <span key={s.label} className="flex items-center min-w-0">
                {i > 0 && <span className="w-px h-3.5 bg-slate-200 mx-2" />}
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-700 truncate">
                  <Icon size={13} className="text-slate-400 shrink-0" />{s.label}
                </span>
              </span>
            )
          })}
        </div>
      </div>
    </Link>
  )
}
