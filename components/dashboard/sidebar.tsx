'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Palette,
  FileText,
  FileSearch,
  Settings,
  BarChart3,
  Users,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  Shield,
  Code,
  Globe,
  Target,
  Crown,
  SlidersHorizontal,
  History,
  Key,
  Gauge,
  CreditCard
} from 'lucide-react'
import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { WorkspaceSwitcher } from '@/components/dashboard/workspace-switcher'
import { shouldShowUpgradeCta } from '@/lib/just-paid'
import { hasProFeatures } from '@/lib/plan-restrictions'
import { PLAN_SETTINGS, formatUsd, newPricingOn } from '@/lib/plan-settings'

interface NavItem {
  title: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  children?: NavItem[]
}

const navigationItems: NavItem[] = [
  {
    title: 'Cookie Banner',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Analytics',
    href: '/dashboard/analytics',
    icon: BarChart3
  },
  {
    title: 'Integrations',
    href: '/dashboard/integrations',
    icon: Target
  },
  {
    title: 'Team Settings',
    href: '/dashboard/team',
    icon: Users
  },
  ...(newPricingOn() ? [
    { title: 'Usage', href: '/dashboard/usage', icon: Gauge },
    { title: 'Billing', href: '/dashboard/billing', icon: CreditCard },
  ] : [])
]

const getSupportItems = (isPro: boolean): NavItem[] => [
  {
    title: 'Documentation',
    href: '/docs',
    icon: FileText,
  },
  {
    title: 'Roadmap',
    href: '/roadmap',
    icon: BarChart3,
  },
  {
    title: isPro ? 'Priority Support' : 'Support',
    href: '/support',
    icon: isPro ? Crown : HelpCircle,
  }
]

interface SidebarProps {
  className?: string
}

export function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [expandedItems, setExpandedItems] = useState<string[]>([])
  const userPlan = (session?.user?.planTier || 'free') as string
  const isPro = hasProFeatures(userPlan)
  const showUpgradeCta = shouldShowUpgradeCta(userPlan)
  const upgradeCta = newPricingOn()
    ? { title: 'See plans', price: `Paid plans from ${formatUsd(PLAN_SETTINGS.starter.yearlyUsd)} a year` }
    : { title: 'Upgrade to Pro', price: '$99 USD/year, all features' }
  const hasBanner = (session?.user as any)?.hasConsentBanner ?? true
  const hasPrivacy = (session?.user as any)?.hasPrivacyConsumer ?? false

  const toggleExpanded = (title: string) => {
    setExpandedItems(prev => 
      prev.includes(title) 
        ? prev.filter(item => item !== title)
        : [...prev, title]
    )
  }

  const renderNavItem = (item: NavItem, level = 0) => {
    const isActive = item.href === pathname
    const isExpanded = expandedItems.includes(item.title)
    const hasChildren = item.children && item.children.length > 0

    return (
      <div key={item.title}>
        <div
          className={cn(
            'group flex items-center justify-between rounded-md text-sm transition-colors',
            level > 0 && 'ml-4',
            isActive
              ? 'bg-background font-medium text-foreground ring-1 ring-border'
              : 'text-muted-foreground hover:bg-background/70 hover:text-foreground'
          )}
        >
          {item.href ? (
            <Link
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className="flex h-9 flex-1 items-center gap-3 rounded-md px-3"
            >
              <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-registry' : 'text-muted-foreground group-hover:text-foreground')} />
              <span className="truncate">{item.title}</span>
            </Link>
          ) : (
            <div className="flex h-9 flex-1 items-center gap-3 px-3">
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.title}</span>
            </div>
          )}

          {hasChildren && (
            <button
              type="button"
              onClick={() => toggleExpanded(item.title)}
              aria-expanded={isExpanded}
              aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.title}`}
              className="mr-1 rounded p-1 hover:bg-muted"
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-1 space-y-1">
            {item.children?.map(child => renderNavItem(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  const groupLabel = 'mb-1.5 px-3 text-xs font-medium text-muted-foreground'

  return (
    <aside className={cn('flex h-full w-full flex-col border-r border-border bg-muted/60', className)}>
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 px-5">
        <Link href="/" className="flex items-center rounded-md" aria-label="Cookie Banner Generator home">
          <Image src="/logos/logo.svg" alt="" width={120} height={32} className="h-7 w-auto dark:hidden" />
          <Image src="/logos/logo-dark.svg" alt="" width={120} height={32} className="hidden h-7 w-auto dark:block" />
        </Link>
        {isPro && (
          <span className="rounded-sm border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-foreground">
            Pro
          </span>
        )}
      </div>

      {/* Workspace Switcher */}
      <div className="px-3 pb-3">
        <WorkspaceSwitcher />
      </div>

      {/* Navigation */}
      <nav aria-label="Dashboard" className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {hasBanner && (
          <div className="space-y-0.5">
            <p className={groupLabel}>{hasPrivacy ? 'Banner tools' : 'Main menu'}</p>
            {navigationItems.map(item => renderNavItem(item))}
          </div>
        )}

        {hasBanner && (
          <div className="space-y-0.5">
            <p className={groupLabel}>Compliance</p>
            {[
              { title: 'Privacy Policy', href: '/dashboard/privacy-policy', icon: FileText },
              ...(isPro ? [
                { title: 'Data Requests', href: '/dashboard/data-requests', icon: FileSearch },
                { title: 'Consent Logs', href: '/dashboard/consent-logs', icon: FileText },
              ] : []),
            ].map(item => renderNavItem(item))}
          </div>
        )}

        {hasPrivacy && (
          <div className="space-y-0.5">
            <p className={groupLabel}>My privacy</p>
            {[
              { title: 'Overview', href: '/dashboard/privacy', icon: Shield },
              { title: 'Preferences', href: '/dashboard/privacy/preferences', icon: SlidersHorizontal },
              { title: 'History', href: '/dashboard/privacy/history', icon: History },
              { title: 'Extension', href: '/dashboard/privacy/settings', icon: Key },
            ].map(item => renderNavItem(item))}
          </div>
        )}

        <div className="space-y-0.5">
          <p className={groupLabel}>Support</p>
          {getSupportItems(isPro).map(item => renderNavItem(item))}
        </div>
      </nav>

      {/* Footer */}
      <div className="space-y-2 border-t border-border p-3">
        {showUpgradeCta && (
          <Link
            href="/upgrade"
            className="block rounded-md border border-border bg-background p-3 transition-colors hover:border-registry"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Crown className="h-4 w-4 text-registry" aria-hidden="true" />
              {upgradeCta.title}
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">{upgradeCta.price}</span>
          </Link>
        )}
        <Link
          href="/roadmap"
          className="flex h-9 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          What&apos;s new
        </Link>
      </div>
    </aside>
  )
}
