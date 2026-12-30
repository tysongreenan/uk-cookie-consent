import {
  Accessibility, BadgeCheck, Banknote, BarChart3, CalendarDays, FileDown, Infinity as Unlimited, Languages, LifeBuoy, Mail, MapPin, PanelBottom, PieChart, ScrollText, ShieldCheck, Tag,
  type LucideIcon,
} from 'lucide-react'
import type { PointIconName } from '@/lib/plan-copy'

const ICONS: Record<PointIconName, LucideIcon> = {
  banner: PanelBottom, languages: Languages, google: Tag, accessibility: Accessibility,
  totals: PieChart, noLink: BadgeCheck, staysOn: ShieldCheck, email: Mail,
  unlimited: Unlimited, location: MapPin, records: ScrollText, statistics: BarChart3,
  download: FileDown, report: CalendarDays, cheaper: Banknote, person: LifeBuoy,
}

/** The small picture in front of a feature. The words say it all, so screen readers skip it. */
export function PointIcon({ name }: { name: PointIconName }) {
  const Icon = ICONS[name]
  return <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
}
