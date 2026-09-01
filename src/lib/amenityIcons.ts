import {
  ArrowUpDown, Baby, Beaker, Bike, Building2, CarFront, Cctv, CheckCircle2,
  CloudRain, Compass, Droplet, Droplets, Dumbbell, Flame, Footprints, Home, Leaf,
  Package, PawPrint, Phone, Route, ShieldCheck, Sun, TrafficCone, User, Waves,
  Wifi, Zap, type LucideIcon,
} from 'lucide-react'

/**
 * One distinct icon per amenity, keyed on the backend's `icon_key` column —
 * the web twin of `realestate-mobile/src/lib/amenityIcons.ts`.
 *
 * Without this the detail page draws the same checkmark next to all 23
 * amenities, which makes the grid a list of words — nothing is scannable. Keys
 * come from the amenities table (V2 seed + V14 + V18), so a new amenity row
 * that lands here without a mapping falls through to FALLBACK rather than
 * rendering blank.
 */
const AMENITY_ICONS: Record<string, LucideIcon> = {
  // utilities
  water:          Droplet,
  parking:        CarFront,
  drainage:       Waves,
  elevator:       ArrowUpDown,
  gas:            Flame,
  'power-backup': Zap,
  rainwater:      CloudRain,
  solar:          Sun,
  vastu:          Compass,
  wifi:           Wifi,
  // security & safety
  cctv:      Cctv,
  gate:      ShieldCheck,
  guard:     User,
  fire:      Flame,
  intercom:  Phone,
  // recreation
  basketball:      Bike,
  'play-area':     Baby,
  'club-house':    Building2,
  garden:          Leaf,
  gym:             Dumbbell,
  jogging:         Footprints,
  'swimming-pool': Droplets,
  tennis:          TrafficCone,
  // land & farm (V18) — shown only on plot / agricultural listings
  'farm-house':      Home,
  'storage-shed':    Package,
  'drip-irrigation': CloudRain,
  'farm-road':       Route,
  'cattle-shed':     PawPrint,
  'water-tank':      Beaker,
}

const FALLBACK: LucideIcon = CheckCircle2

export function amenityIcon(iconKey: string | null | undefined): LucideIcon {
  if (!iconKey) return FALLBACK
  return AMENITY_ICONS[iconKey] ?? FALLBACK
}
