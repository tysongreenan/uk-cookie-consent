'use client'

import { useState, useEffect, useRef, useDeferredValue, memo, type KeyboardEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Building, Fingerprint, Globe, Check, Gift, ArrowRight, Eye, Code, Download, Plus, Trash2, Shield, Settings, BarChart3, Target, Palette, Type, Info, Loader2, Search } from 'lucide-react'
import Link from 'next/link'
import { BannerPreview } from '@/components/banner/banner-preview'
import { CodeBlock } from '@/components/ui/code-block'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'react-hot-toast'
import { BannerConfig, TrackingScript, ComplianceFramework, BrandDiscoveryResult, BrandLogoSuggestion } from '@/types'
import { applyTranslations } from '@/lib/translations'
import { scriptTemplates, getTemplatesByCategory } from '@/lib/script-templates'
import { getBannerTemplate } from '@/lib/banner-templates'
import { UpgradePrompt } from '@/components/dashboard/upgrade-prompt'
import { canAccessFeature, getStandardLayouts, getProLayouts, canUseLayout } from '@/lib/plan-restrictions'
import { detectFrameworkFromUrl } from '@/lib/compliance-detection'
import { captureEvent } from '@/lib/analytics'
import { getFloatingButtonCssProperties, getFloatingButtonStyle } from '@/lib/floating-button-style'

// Helper function to generate inline footer link HTML
function generateInlineFooterLinkHTML(footerLink: any): string {
  const text = footerLink.text || 'Cookie Settings'
  const linkType = footerLink.inlineStyle?.linkType || 'plain'
  const includeIcon = footerLink.inlineStyle?.includeIcon || false
  const includeLogo = footerLink.inlineStyle?.includeLogo || false
  const customClass = footerLink.inlineStyle?.customClass || ''
  
  let html = ''
  
  switch (linkType) {
    case 'plain':
      html = `<a href="#" onclick="window.showCookiePreferences?.(); return false;" class="cookie-settings-link${customClass ? ' ' + customClass : ''}">${text}</a>`
      break
    case 'button':
      html = `<button onclick="window.showCookiePreferences?.(); return false;" class="cookie-settings-btn${customClass ? ' ' + customClass : ''}" style="background: #3b82f6; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">${text}</button>`
      break
    case 'icon-text':
      const icon = includeIcon ? '🍪 ' : ''
      html = `<a href="#" onclick="window.showCookiePreferences?.(); return false;" class="cookie-settings-link${customClass ? ' ' + customClass : ''}">${icon}${text}</a>`
      break
    case 'custom':
      const customIcon = includeIcon ? '🍪 ' : ''
      const customLogo = includeLogo ? '<img src="YOUR_LOGO_URL" alt="Logo" style="height: 16px; margin-right: 4px;" />' : ''
      html = `<a href="#" onclick="window.showCookiePreferences?.(); return false;" class="cookie-settings-link${customClass ? ' ' + customClass : ''}">${customLogo}${customIcon}${text}</a>`
      break
    default:
      html = `<a href="#" onclick="window.showCookiePreferences?.(); return false;" class="cookie-settings-link">${text}</a>`
  }
  
  return html
}

// Helper functions for live preview
function generateFloatingButtonPreviewStyles(config: any): React.CSSProperties {
  return getFloatingButtonCssProperties(config) as React.CSSProperties
}

function generateFloatingButtonPreviewContent(config: any): React.ReactNode {
  const floatingStyle = config.branding?.footerLink?.floatingStyle || {}
  const showText = floatingStyle.showText ?? true
  const text = config.branding?.footerLink?.text || 'Cookie Settings'
  
  // Check consent state for icon
  const consentState = typeof window !== 'undefined' 
    ? localStorage.getItem('cookie-consent-preview-state') || 'accepted'
    : 'accepted'
  
  const hasAcceptedNonEssential = consentState === 'accepted'
  
  // Cookie icons (matching the code generator)
  const cookieAcceptedIcon = (
    <svg width="16" height="16" viewBox="0 -960 960 960" fill="currentColor">
      <path d="M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-75 29-147t81-128.5q52-56.5 125-91T475-881q21 0 43 2t45 7q-9 45 6 85t45 66.5q30 26.5 71.5 36.5t85.5-5q-26 59 7.5 113t99.5 56q1 11 1.5 20.5t.5 20.5q0 82-31.5 154.5t-85.5 127q-54 54.5-127 86T480-80Zm-60-480q25 0 42.5-17.5T480-620q0-25-17.5-42.5T420-680q-25 0-42.5 17.5T360-620q0 25 17.5 42.5T420-560Zm-80 200q25 0 42.5-17.5T400-420q0-25-17.5-42.5T340-480q-25 0-42.5 17.5T280-420q0 25-17.5 42.5T340-360Zm260 40q17 0 28.5-11.5T640-360q0-17-11.5-28.5T600-400q-17 0-28.5 11.5T560-360q0 17 11.5 28.5T600-320ZM480-160q122 0 216.5-84T800-458q-50-22-78.5-60T683-603q-77-11-132-66t-68-132q-80-2-140.5 29t-101 79.5Q201-644 180.5-587T160-480q0 133 93.5 226.5T480-160Zm0-324Z"/>
    </svg>
  )
  
  const cookieRejectedIcon = (
    <svg width="16" height="16" viewBox="0 -960 960 960" fill="currentColor">
      <path d="m815-260-58-58q18-31 29-66.5t14-73.5q-50-22-78.5-60T683-603q-77-11-132-66t-68-132q-49-2-90 10t-76 33l-57-57q61-42 137.5-58.5T563-872q-9 45 6 84.5t45 66.5q30 27 71 37t86-5q-31 69 11 118t96 51q8 72-9.5 138T815-260ZM340-360q-25 0-42.5-17.5T280-420q0-25-17.5-42.5T340-480q25 0 42.5 17.5T400-420q0 25-17.5 42.5T340-360ZM819-28 701-146q-48 32-103.5 49T480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-62 17-117.5T146-701L27-820l57-57L876-85l-57 57ZM480-160q45 0 85.5-12t76.5-33L205-642q-21 36-33 76.5T160-480q0 133 93.5 226.5T480-160Zm-56-264Zm135-137Z"/>
    </svg>
  )
  
  return (
    <>
      <span id="cookie-icon">
        {hasAcceptedNonEssential ? cookieAcceptedIcon : cookieRejectedIcon}
      </span>
      {showText && <span>{text}</span>}
    </>
  )
}

const defaultConfig: BannerConfig = {
  version: '2.1.0',
  lastUpdated: new Date().toISOString(),
  compliance: {
    framework: 'pipeda',
    requiresExplicitConsent: false,
    requiresOptIn: false,
    requiresGranularConsent: false,
    requiresPrivacyPolicy: true,
    requiresDataRetentionPolicy: false,
    maxPenalty: 'Reputation damage and Privacy Commissioner findings',
    consentExpiry: 24,
  },
  integrations: {
    googleAnalytics: {
      enabled: false,
      measurementId: '',
      trackConsentEvents: true,
      trackImpressions: true,
      anonymizeIp: true
    }
  },
  name: 'My Cookie Banner',
  position: 'bottom',
  theme: 'dark',
  language: 'auto',
  colors: {
    background: '#1f2937',
    text: '#ffffff',
    button: '#3b82f6',
    buttonText: '#ffffff',
    link: '#60a5fa'
  },
  text: {
    title: 'We use cookies',
    message: 'This website uses cookies to enhance your browsing experience and provide personalized content.',
    acceptButton: 'Accept All',
    rejectButton: 'Reject',
    preferencesButton: 'Preferences'
  },
  behavior: {
    autoShow: true,
    dismissOnScroll: false,
    showPreferences: true,
    cookieExpiry: 182,
    buttonLayout: 'standard',
    showRejectButton: true
  },
  branding: {
    logo: {
      enabled: false,
      url: '',
      position: 'left',
      maxWidth: 120,
      maxHeight: 40
    },
    privacyPolicy: {
      url: '',
      text: 'Privacy Policy',
      openInNewTab: true,
      required: false
    },
    footerLink: {
      enabled: true,
      text: 'Cookie Settings',
      position: 'floating',
      floatingPosition: 'bottom-left',
      style: 'floating',
      floatingStyle: {
        shape: 'pill',
        size: 'small',
        showText: true,
        useCustomColors: false
      },
      inlineStyle: {
        linkType: 'plain',
        includeIcon: false,
        includeLogo: false
      }
    }
  },
  layout: {
    width: 'full',
    customWidth: 400,
    maxWidth: 1200,
    borderRadius: 8,
    padding: 20,
    margin: 20,
    shadow: 'medium',
    animation: 'fade'
  },
  scripts: {
    strictlyNecessary: [
      {
        id: 'session-management',
        name: 'Session Management',
        category: 'strictly-necessary',
        scriptCode: `// Essential session management
if (!sessionStorage.getItem('sessionId')) {
  sessionStorage.setItem('sessionId', Date.now().toString());
}`,
        enabled: true
      }
    ],
    functionality: [],
    trackingPerformance: [],
    targetingAdvertising: []
  },
  advanced: {
    googleConsentMode: true,
    customCSS: '',
    customJS: '',
    performance: {
      deferNonCriticalScripts: true,
      useRequestIdleCallback: true,
      lazyLoadAnalytics: true,
      inlineCriticalCSS: true
    }
  }
}

// Common script database for autocomplete
const COMMON_SCRIPTS = {
  'strictly-necessary': [
    'Session Management',
    'Security Headers',
    'CSRF Protection',
    'Authentication',
    'Load Balancing',
    'Cookie Consent',
    'GDPR Compliance',
    'SSL Certificate',
    'Firewall Protection',
    'Rate Limiting'
  ],
  'functionality': [
    'User Preferences',
    'Language Selection',
    'Theme Settings',
    'Form Validation',
    'Local Storage',
    'Shopping Cart',
    'User Authentication',
    'Search Functionality',
    'Notifications',
    'Accessibility Tools'
  ],
  'tracking-performance': [
    'Google Analytics',
    'Google Analytics 4',
    'Microsoft Clarity',
    'Hotjar',
    'Mixpanel',
    'Amplitude',
    'Segment',
    'PostHog',
    'Plausible',
    'Fathom Analytics',
    'Adobe Analytics',
    'Piwik Pro',
    'Matomo',
    'Snowplow',
    'Heap Analytics',
    'Kissmetrics',
    'Crazy Egg',
    'FullStory',
    'LogRocket',
    'Sentry',
    'New Relic',
    'DataDog',
    'Cloudflare Analytics',
    'Vercel Analytics',
    'Netlify Analytics'
  ],
  'targeting-advertising': [
    'Facebook Pixel',
    'Google Ads',
    'Google Tag Manager',
    'LinkedIn Insight Tag',
    'Twitter Pixel',
    'Pinterest Tag',
    'TikTok Pixel',
    'Snapchat Pixel',
    'Pinterest Conversion',
    'Bing Ads',
    'YouTube Analytics',
    'Instagram Pixel',
    'Reddit Pixel',
    'Quora Pixel',
    'Outbrain Pixel',
    'Taboola Pixel',
    'Criteo Pixel',
    'The Trade Desk',
    'Amazon DSP',
    'Google Marketing Platform',
    'Adobe Experience Platform',
    'Salesforce Marketing Cloud',
    'HubSpot Tracking',
    'Mailchimp Tracking',
    'Klaviyo Tracking',
    'Intercom',
    'Zendesk Chat',
    'Drift',
    'Crisp',
    'Tidio',
    'LiveChat',
    'Olark',
    'Freshchat'
  ]
}

// Smart input component with autocomplete
const SmartScriptInput = ({ 
  value, 
  onChange, 
  category, 
  placeholder = "Script name" 
}: { 
  value: string
  onChange: (value: string) => void
  category: keyof typeof COMMON_SCRIPTS
  placeholder?: string
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [filteredScripts, setFilteredScripts] = useState<string[]>([])
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Only show suggestions after user stops typing for 300ms
    if (value.trim() && value.length >= 2) {
      typingTimeoutRef.current = setTimeout(() => {
        const suggestions = COMMON_SCRIPTS[category].filter(script =>
          script.toLowerCase().includes(value.toLowerCase()) && 
          script.toLowerCase() !== value.toLowerCase()
        )
        console.log(`Autocomplete for ${category}:`, { value, suggestions })
        setFilteredScripts(suggestions)
        setShowSuggestions(suggestions.length > 0)
      }, 300)
    } else {
      setShowSuggestions(false)
      setFilteredScripts([])
    }

    // Cleanup timeout on unmount
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [value, category])

  return (
    <div className="relative">
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          // Only show suggestions on focus if we already have filtered results
          if (value.trim() && value.length >= 2 && filteredScripts.length > 0) {
            setShowSuggestions(true)
          }
        }}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
        placeholder={placeholder}
        className="font-medium border-0 p-0 h-auto"
      />
      {showSuggestions && filteredScripts.length > 0 && value.trim() && (
        <div className="absolute top-full left-0 right-0 z-50 bg-white border rounded-md shadow-lg mt-1 max-h-32 overflow-y-auto">
          {filteredScripts.map((script, index) => (
            <button
              key={index}
              className="w-full text-left px-3 py-2 hover:bg-muted text-sm"
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(script)
                setShowSuggestions(false)
              }}
            >
              {script}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- Builder chrome helpers (ToDesktop system: one teal accent, sentence case) ----

function NewPill() {
  return (
    <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">
      New
    </span>
  )
}

const FRAMEWORK_META: Record<ComplianceFramework, { Icon: typeof Shield; label: string; region: string }> = {
  pipeda: { Icon: Building, label: 'PIPEDA', region: 'Canada' },
  gdpr: { Icon: Shield, label: 'GDPR', region: 'European Union' },
  ccpa: { Icon: Globe, label: 'CCPA', region: 'California, USA' },
  tcf: { Icon: Fingerprint, label: 'TCF', region: 'IAB TCF v2.2' },
  custom: { Icon: Info, label: 'CUSTOM', region: 'Custom Requirements' },
}

function FrameworkPicker({
  selected,
  onChange,
}: {
  selected: ComplianceFramework
  onChange: (framework: ComplianceFramework) => void
}) {
  const frameworks: ComplianceFramework[] = ['pipeda', 'gdpr', 'ccpa', 'tcf', 'custom']
  return (
    <div role="group" aria-label="Compliance framework" className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {frameworks.map((framework) => {
        const { Icon, label, region } = FRAMEWORK_META[framework]
        const isSelected = selected === framework
        return (
          <button
            key={framework}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(framework)}
            className={cn(
              'relative flex flex-col items-center rounded-lg border bg-card p-4 text-center shadow-sm',
              'transition-[border-color,background-color,box-shadow,transform] duration-150 motion-reduce:transition-none',
              'hover:shadow-md active:scale-[0.97] motion-reduce:active:scale-100',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
              isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
            )}
          >
            <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mb-1 text-sm font-medium text-foreground">{label}</span>
            <span className="text-xs text-muted-foreground">{region}</span>
            {isSelected && (
              <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

type StepTabItem = { id: string; label: string; icon?: typeof Shield; tabId?: string; showNew?: boolean }

// Accessible tab row: role=tablist, arrow keys, roving tabindex, no layout jump on select.
// On phones it is a horizontal scroll row; the selected tab is scrolled into view.
function StepTabs({
  items,
  value,
  onChange,
  variant,
  label,
}: {
  items: StepTabItem[]
  value: string
  onChange: (id: string) => void
  variant: 'rail' | 'segment'
  label: string
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const listRef = useRef<HTMLDivElement | null>(null)

  // Keep the selected tab visible in the horizontal strip on small screens.
  // Scroll only the strip itself: scrollIntoView would also scroll the page.
  useEffect(() => {
    const list = listRef.current
    const el = refs.current[value]
    if (!list || !el || list.scrollWidth <= list.clientWidth) return
    list.scrollTo({ left: el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2 })
  }, [value])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const i = Math.max(0, items.findIndex((it) => it.id === value))
    let next = i
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % items.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length
    else if (e.key === 'Home') next = 0
    else next = items.length - 1
    onChange(items[next].id)
    refs.current[items[next].id]?.focus()
  }

  const hasSelected = items.some((it) => it.id === value)

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'relative flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        variant === 'rail' ? 'pb-1 lg:flex-col lg:overflow-visible lg:pb-0' : 'rounded-lg bg-muted p-1',
      )}
    >
      {items.map((item, index) => {
        const Icon = item.icon
        const selected = item.id === value
        return (
          <button
            key={item.id}
            ref={(el) => { refs.current[item.id] = el }}
            id={item.tabId}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected || (!hasSelected && index === 0) ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              'flex flex-none items-center gap-3 whitespace-nowrap text-sm',
              'transition-[background-color,color,box-shadow,transform] duration-150 motion-reduce:transition-none',
              'active:scale-[0.97] motion-reduce:active:scale-100',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
              variant === 'rail'
                ? 'rounded-lg px-3 py-2.5 lg:w-full'
                : 'flex-1 justify-center rounded-md px-3 py-1.5 text-xs font-medium',
              variant === 'rail'
                ? selected
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                : selected
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            <span className="flex-1 text-left">{item.label}</span>
            {item.showNew && (
              <span className={cn('rounded-full border px-1.5 text-[11px] font-medium leading-5', selected ? 'border-primary-foreground/40 text-primary-foreground' : 'border-border text-muted-foreground')}>
                New
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// The preview re-renders only when the (deferred) config changes, so typing in URL fields stays instant.
const PreviewMemo = memo(BannerPreview)

function siteHost(raw: string): string {
  const v = raw.trim()
  if (!v) return 'example.com'
  try {
    return new URL(v.startsWith('http') ? v : `https://${v}`).hostname || 'example.com'
  } catch {
    return 'example.com'
  }
}

interface InteractiveBannerDemoProps {
  initialUrl?: string
}

export function InteractiveBannerDemo({ initialUrl }: InteractiveBannerDemoProps = {}) {
  const [config, setConfig] = useState<BannerConfig>(defaultConfig)
  const [activeTab, setActiveTab] = useState(initialUrl ? 'design' : 'compliance')
  const [showSignupPrompt, setShowSignupPrompt] = useState(false)
  const [userPlan] = useState<'free' | 'pro' | 'enterprise'>('free')
  const [brandImportUrl, setBrandImportUrl] = useState(initialUrl || '')
  const [isDiscoveringBrand, setIsDiscoveringBrand] = useState(false)
  const [brandDiscovery, setBrandDiscovery] = useState<BrandDiscoveryResult | null>(null)
  const [brandDiscoveryError, setBrandDiscoveryError] = useState<string | null>(null)
  const [scriptScanUrl, setScriptScanUrl] = useState(initialUrl || '')
  const [isScanningScripts, setIsScanningScripts] = useState(false)
  const [scriptScanError, setScriptScanError] = useState<string | null>(null)
  const [hasAutoDiscovered, setHasAutoDiscovered] = useState(false)
  const [showScanningCard, setShowScanningCard] = useState(false)
  const [builderMode, setBuilderMode] = useState<'simple' | 'advanced'>('simple')

  // Simple mode maps steps to underlying tabs
  const simpleSteps = [
    { id: 'brand', label: 'Brand & Preview', icon: Palette, tabs: ['design', 'compliance'] },
    { id: 'customize', label: 'Customize', icon: Type, tabs: ['content', 'behavior'] },
    { id: 'scripts', label: 'Scripts', icon: Target, tabs: ['scripts'] },
    { id: 'getcode', label: 'Get Code', icon: Code, tabs: ['code'] },
  ] as const

  type SimpleStepId = typeof simpleSteps[number]['id']
  const [activeSimpleStep, setActiveSimpleStep] = useState<SimpleStepId>('brand')

  const handleSimpleStepChange = (stepId: SimpleStepId) => {
    setActiveSimpleStep(stepId)
    const step = simpleSteps.find(s => s.id === stepId)
    if (step) {
      setActiveTab(step.tabs[0])
    }
  }

  const handleAdvancedToggle = () => {
    if (builderMode === 'simple') {
      setBuilderMode('advanced')
    } else {
      setBuilderMode('simple')
      // Keep the current tab if a simple step contains it; otherwise reset
      // both the step and the panel to the first step so they always agree.
      const match = simpleSteps.find((step) => (step.tabs as readonly string[]).includes(activeTab))
      const target = match ?? simpleSteps[0]
      setActiveSimpleStep(target.id)
      if (!match) setActiveTab(target.tabs[0])
    }
  }

  const handleGetCode = () => {
    // Save current config to localStorage before signup
    try {
      localStorage.setItem('pendingBannerConfig', JSON.stringify(config))
    } catch {
      // localStorage full or unavailable — continue without saving
    }
    const configuredScripts = Object.values(config.scripts || {})
      .flat()
      .filter((script) => script.enabled && script.scriptCode?.trim()).length
    captureEvent('banner_draft_completed', {
      builder_mode: builderMode,
      compliance_framework: config.compliance.framework,
      configured_script_count: configuredScripts,
      ga4_enabled: config.integrations?.googleAnalytics?.enabled === true,
      has_source_url: Boolean(initialUrl),
    })
    setShowSignupPrompt(true)
    setTimeout(() => {
      document.getElementById('signup-prompt')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 100)
  }

  const signupCallbackUrl = brandImportUrl.trim()
    ? `/builder?url=${encodeURIComponent(brandImportUrl.trim())}`
    : '/builder'


  const updateConfig = (section: keyof BannerConfig, updates: any) => {
    setConfig(prev => {
      const currentValue = prev[section]
      
      // If the current value is a primitive (string, number, boolean) or null/undefined,
      // replace it directly with the new value
      if (typeof currentValue !== 'object' || currentValue === null) {
        return {
          ...prev,
          [section]: updates
        }
      }
      
      // If the current value is an object, merge the updates
      return {
        ...prev,
        [section]: { ...(currentValue as any), ...updates }
      }
    })
  }

  const applyColorUpdates = (updates: Partial<BannerConfig['colors']>) => {
    setConfig(prev => ({
      ...prev,
      colors: {
        ...prev.colors,
        ...updates
      }
    }))
  }

  const applyColorRole = (role: keyof BannerConfig['colors'], value: string) => {
    applyColorUpdates({ [role]: value })
    toast.success(`Applied ${role} color`)
  }

  const applyBrandPalette = () => {
    if (!brandDiscovery?.suggestions) return
    applyColorUpdates(brandDiscovery.suggestions)
    toast.success('Brand palette applied')
  }

  const applyBrandLogo = (logo: BrandLogoSuggestion) => {
    setConfig(prev => ({
      ...prev,
      branding: {
        ...prev.branding,
        logo: {
          ...prev.branding.logo,
          enabled: true,
          url: logo.url
        }
      }
    }))
    toast.success('Brand logo applied')
  }

  const handleScriptDiscovery = async () => {
    if (!scriptScanUrl.trim()) {
      setScriptScanError('Enter a website URL to scan for scripts.')
      return
    }

    setIsScanningScripts(true)
    setScriptScanError(null)

    try {
      const response = await fetch('/api/scripts/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scriptScanUrl.trim() })
      })

      const data = await response.json()

      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After')
          const message = retryAfter 
            ? `Too many requests. Please wait ${Math.ceil(parseInt(retryAfter) / 60)} minutes.`
            : 'Too many requests. Please wait before trying again.'
          setScriptScanError(message)
          toast.error(message)
        } else {
          setScriptScanError(data.error || 'Unable to discover scripts.')
          toast.error(data.error || 'Unable to discover scripts.')
        }
        return
      }

      if (data.scripts && data.scripts.length > 0) {
        // Add discovered scripts to their respective categories
        const newScripts = { ...config.scripts }
        
        data.scripts.forEach((script: TrackingScript) => {
          const category = script.category
          if (category === 'strictly-necessary') {
            newScripts.strictlyNecessary = [...newScripts.strictlyNecessary, script]
          } else if (category === 'functionality') {
            newScripts.functionality = [...newScripts.functionality, script]
          } else if (category === 'tracking-performance') {
            newScripts.trackingPerformance = [...newScripts.trackingPerformance, script]
          } else if (category === 'targeting-advertising') {
            newScripts.targetingAdvertising = [...newScripts.targetingAdvertising, script]
          }
        })

        setConfig(prev => ({
          ...prev,
          scripts: newScripts
        }))

        toast.success(`Found ${data.scripts.length} script${data.scripts.length > 1 ? 's' : ''}! Added to your banner.`)
        
        if (data.warnings && data.warnings.length > 0) {
          data.warnings.forEach((warning: string) => {
            toast(warning, { icon: 'ℹ️', duration: 5000 })
          })
        }
      } else {
        toast('No tracking scripts detected. You may need to add them manually.', { icon: 'ℹ️', duration: 5000 })
        if (data.warnings && data.warnings.length > 0) {
          data.warnings.forEach((warning: string) => {
            toast(warning, { icon: 'ℹ️', duration: 5000 })
          })
        }
      }
    } catch (error) {
      const errorMessage = (error as Error).message
      setScriptScanError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsScanningScripts(false)
    }
  }

  const handleBrandImport = async () => {
    if (!brandImportUrl.trim()) {
      setBrandDiscoveryError('Enter a website URL to import brand colors.')
      return
    }

    setIsDiscoveringBrand(true)
    setBrandDiscoveryError(null)

    try {
      const response = await fetch('/api/brand/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: brandImportUrl.trim() })
      })

      const data = await response.json()

      if (!response.ok) {
        setBrandDiscoveryError(data.error || 'Unable to discover brand details.')
        return
      }

      setBrandDiscovery(data)
      toast.success('Brand colors discovered')
    } catch (error) {
      setBrandDiscoveryError((error as Error).message)
    } finally {
      setIsDiscoveringBrand(false)
    }
  }

  const handleComplianceFrameworkChange = (framework: ComplianceFramework) => {
    const template = getBannerTemplate(framework)
    
    // Only update compliance settings and required behavior changes
    // Preserve user's colors, text, and other customizations
    setConfig(prev => ({
      ...prev,
      compliance: template.compliance,
      behavior: {
        ...prev.behavior,
        showPreferences: template.compliance.requiresGranularConsent,
        cookieExpiry: template.compliance.consentExpiry
      }
    }))
    
    toast.success(`Switched to ${framework.toUpperCase()} compliance framework`)
  }

  const handleLanguageChange = (newLanguage: 'en' | 'fr' | 'es' | 'de' | 'pt' | 'ja' | 'zh' | 'ko' | 'ar' | 'hi' | 'auto') => {
    if (newLanguage === 'auto') {
      setConfig(prev => ({ ...prev, language: 'auto' }))
    } else {
      const translations = applyTranslations(newLanguage)
      setConfig(prev => ({ ...prev, language: newLanguage, text: translations }))
      const langNames: Record<string, string> = { en: 'English', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese', ja: 'Japanese', zh: 'Chinese', ko: 'Korean', ar: 'Arabic', hi: 'Hindi', nl: 'Dutch', sv: 'Swedish', nb: 'Norwegian', da: 'Danish', it: 'Italian', fi: 'Finnish' }
      toast.success(`Banner text updated to ${langNames[newLanguage]}`)
    }
  }

  const handleThemeChange = (theme: 'light' | 'dark' | 'custom') => {
    setConfig(prev => ({
      ...prev,
      theme,
      colors: theme === 'light' ? {
        background: '#ffffff',
        text: '#1f2937',
        button: '#3b82f6',
        buttonText: '#ffffff',
        link: '#1d4ed8'
      } : theme === 'dark' ? {
        background: '#1f2937',
        text: '#ffffff',
        button: '#3b82f6',
        buttonText: '#ffffff',
        link: '#60a5fa'
      } : prev.colors
    }))
  }

  // Auto-discover brand and scripts when initialUrl is provided
  useEffect(() => {
    if (initialUrl && !hasAutoDiscovered) {
      setHasAutoDiscovered(true)
      
      // Auto-discover brand
      const discoverBrand = async () => {
        setBrandImportUrl(initialUrl)
        setIsDiscoveringBrand(true)
        setBrandDiscoveryError(null)

        try {
          const response = await fetch('/api/brand/discover', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: initialUrl.trim() })
          })

          const data = await response.json()

          if (response.ok) {
            setBrandDiscovery(data)
            toast.success('Brand colors discovered')
          } else {
            setBrandDiscoveryError(data.error || 'Unable to discover brand details.')
          }
        } catch (error) {
          setBrandDiscoveryError((error as Error).message)
        } finally {
          setIsDiscoveringBrand(false)
        }
      }
      
      // Auto-discover scripts
      const discoverScripts = async () => {
        setScriptScanUrl(initialUrl)
        setIsScanningScripts(true)
        setScriptScanError(null)

        try {
          const response = await fetch('/api/scripts/discover', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: initialUrl.trim() })
          })

          const data = await response.json()

          if (!response.ok) {
            if (response.status === 429) {
              const retryAfter = response.headers.get('Retry-After')
              const message = retryAfter 
                ? `Too many requests. Please wait ${retryAfter} seconds.`
                : 'Too many requests. Please wait before trying again.'
              setScriptScanError(message)
            } else {
              setScriptScanError(data.error || 'Unable to discover scripts.')
            }
            return
          }

          if (data.scripts && data.scripts.length > 0) {
            // Add discovered scripts to appropriate categories
            const newScripts = data.scripts.map((script: any) => ({
              ...script,
              enabled: true
            }))

            setConfig(prev => ({
              ...prev,
              scripts: {
                ...prev.scripts,
                trackingPerformance: [
                  ...prev.scripts.trackingPerformance,
                  ...newScripts.filter((s: any) => s.category === 'analytics' || s.category === 'tracking-performance')
                ],
                targetingAdvertising: [
                  ...prev.scripts.targetingAdvertising,
                  ...newScripts.filter((s: any) => s.category === 'marketing' || s.category === 'targeting-advertising')
                ],
                functionality: [
                  ...prev.scripts.functionality,
                  ...newScripts.filter((s: any) => s.category === 'functionality')
                ]
              }
            }))

            toast.success(`Found ${data.scripts.length} tracking script${data.scripts.length > 1 ? 's' : ''}`)
          } else {
            toast.success('No tracking scripts found')
          }
        } catch (error) {
          const errorMessage = (error as Error).message
          setScriptScanError(errorMessage)
        } finally {
          setIsScanningScripts(false)
        }
      }
      
      // Auto-detect compliance framework from URL TLD
      const detectedFramework = detectFrameworkFromUrl(initialUrl) as ComplianceFramework
      if (detectedFramework !== config.compliance.framework) {
        handleComplianceFrameworkChange(detectedFramework)
      }

      // Show scanning card with minimum display time
      setShowScanningCard(true)
      const scanStartTime = Date.now()
      const MIN_SCAN_DISPLAY_MS = 4000

      // Stagger API calls so results appear one at a time
      discoverBrand()
      setTimeout(() => discoverScripts(), 1200)

      // Keep scanning card visible for minimum time after both finish
      const checkDone = setInterval(() => {
        // Read latest state via DOM check (avoids stale closure)
        const elapsed = Date.now() - scanStartTime
        if (elapsed >= MIN_SCAN_DISPLAY_MS) {
          clearInterval(checkDone)
          setShowScanningCard(false)
        }
      }, 500)

      toast.success('Discovering your website branding and scripts...')
    }
  }, [initialUrl, hasAutoDiscovered])

  const deferredConfig = useDeferredValue(config)
  const gaId = config.integrations?.googleAnalytics?.measurementId
  const countScripts = (list?: TrackingScript[]) => (list || []).filter(sc => sc.enabled && sc.scriptCode.trim()).length
  const generatedPreviewCode = [
    '// Main Banner Script',
    `<script src="${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/v1/banner.js?id=YOUR_USER_ID"></script>`,
    ...(gaId ? ['', '// Google Analytics 4 Integration', `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>`, `<script>gtag('config', '${gaId}');</script>`] : []),
    ...(config.scripts ? [
      '', '// Custom Scripts',
      ...(countScripts(config.scripts.strictlyNecessary) > 0 ? [`// Strictly Necessary: ${countScripts(config.scripts.strictlyNecessary)} scripts`] : []),
      ...(countScripts(config.scripts.trackingPerformance) > 0 ? [`// Tracking/Performance: ${countScripts(config.scripts.trackingPerformance)} scripts`] : []),
      ...(countScripts(config.scripts.functionality) > 0 ? [`// Functionality: ${countScripts(config.scripts.functionality)} scripts`] : []),
      ...(countScripts(config.scripts.targetingAdvertising) > 0 ? [`// Targeting/Advertising: ${countScripts(config.scripts.targetingAdvertising)} scripts`] : []),
    ] : []),
  ].join('\n')

  return (
    <section className="relative bg-muted/30 w-full py-12 sm:py-16 lg:py-24">
      <div className="container mx-auto px-4 sm:px-6">
        {/* Configuration Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sidebar Navigation */}
            <div className="lg:col-span-2">
              <div className="lg:sticky lg:top-6">
                {/* Progress */}
                <div className="mb-6">
                  {builderMode === 'simple' ? (
                    <>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-muted-foreground">
                          Step {simpleSteps.findIndex(s => s.id === activeSimpleStep) + 1} of {simpleSteps.length}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {Math.round(((simpleSteps.findIndex(s => s.id === activeSimpleStep) + 1) / simpleSteps.length) * 100)}%
                        </span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all duration-300"
                          style={{ width: `${((simpleSteps.findIndex(s => s.id === activeSimpleStep) + 1) / simpleSteps.length) * 100}%` }}
                        ></div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-muted-foreground">
                          {activeTab === 'compliance' ? 'Step 1 of 8' :
                           activeTab === 'design' ? 'Step 2 of 8' :
                           activeTab === 'content' ? 'Step 3 of 8' :
                           activeTab === 'scripts' ? 'Step 4 of 8' :
                           activeTab === 'cookie-settings' ? 'Step 5 of 8' :
                           activeTab === 'behavior' ? 'Step 6 of 8' :
                           activeTab === 'analytics' ? 'Step 7 of 8' : 'Step 8 of 8'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {Math.round((activeTab === 'compliance' ? 12.5 :
                                       activeTab === 'design' ? 25 :
                                       activeTab === 'content' ? 37.5 :
                                       activeTab === 'scripts' ? 50 :
                                       activeTab === 'cookie-settings' ? 62.5 :
                                       activeTab === 'behavior' ? 75 :
                                       activeTab === 'analytics' ? 87.5 : 100))}%
                        </span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all duration-300"
                          style={{
                            width: `${activeTab === 'compliance' ? 12.5 :
                                     activeTab === 'design' ? 25 :
                                     activeTab === 'content' ? 37.5 :
                                     activeTab === 'scripts' ? 50 :
                                     activeTab === 'cookie-settings' ? 62.5 :
                                     activeTab === 'behavior' ? 75 :
                                     activeTab === 'analytics' ? 87.5 : 100}%`
                          }}
                        ></div>
                      </div>
                    </>
                  )}
                </div>

                {/* Navigation Menu */}
                <nav aria-label="Builder steps">
                  <div className="mb-3 hidden text-xs font-medium text-muted-foreground lg:block">
                    {builderMode === 'simple' ? 'Quick Setup' : 'Configuration Steps'}
                  </div>

                  {builderMode === 'simple' ? (
                    <StepTabs
                      label="Quick setup steps"
                      variant="rail"
                      value={activeSimpleStep}
                      onChange={(id) => handleSimpleStepChange(id as SimpleStepId)}
                      items={simpleSteps.map((step) => ({
                        id: step.id,
                        label: step.label,
                        icon: step.icon,
                        tabId: step.tabs.length === 1 ? `${step.tabs[0]}-tab` : `step-${step.id}-tab`,
                      }))}
                    />
                  ) : (
                    <StepTabs
                      label="Configuration steps"
                      variant="rail"
                      value={activeTab}
                      onChange={setActiveTab}
                      items={[
                        { id: 'compliance', label: 'Compliance', icon: Shield, tabId: 'compliance-tab', showNew: true },
                        { id: 'design', label: 'Design', icon: Palette, tabId: 'design-tab' },
                        { id: 'content', label: 'Content', icon: Type, tabId: 'content-tab' },
                        { id: 'scripts', label: 'Scripts', icon: Code, tabId: 'scripts-tab' },
                        { id: 'cookie-settings', label: 'Cookie Settings', icon: Settings, tabId: 'cookie-settings-tab', showNew: true },
                        { id: 'behavior', label: 'Behavior', icon: Settings, tabId: 'behavior-tab', showNew: true },
                        { id: 'analytics', label: 'Analytics', icon: BarChart3, tabId: 'analytics-tab' },
                        { id: 'code', label: 'Code', icon: Code, tabId: 'code-tab' },
                      ]}
                    />
                  )}

                  <button
                    type="button"
                    onClick={handleAdvancedToggle}
                    className="mt-3 flex w-full items-center gap-3 rounded-md px-3 py-2 text-xs text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {builderMode === 'simple' ? <Settings className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{builderMode === 'simple' ? 'Advanced Settings' : 'Simple Mode'}</span>
                  </button>
                </nav>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="lg:col-span-6">
              <div className="mb-6">
                <h2 className="text-lg font-medium text-foreground capitalize">
                  {activeTab === 'compliance' ? 'Choose Compliance Framework' :
                   activeTab === 'design' ? 'Customize Appearance' :
                   activeTab === 'content' ? 'Set Text & Messages' :
                   activeTab === 'scripts' ? 'Configure Tracking Scripts' :
                   activeTab === 'cookie-settings' ? 'Cookie Settings Management' :
                   activeTab === 'behavior' ? 'Set Banner Behavior' :
                   activeTab === 'analytics' ? 'Analytics Integration' : 'Get Your Code'}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {activeTab === 'compliance' ? 'Select the privacy law that applies to your website. This will configure your banner\'s requirements and legal text.' :
                   activeTab === 'design' ? 'Customize the visual appearance of your cookie consent banner.' :
                   activeTab === 'content' ? 'Set the text, messages, and button labels for your banner.' :
                   activeTab === 'scripts' ? 'Configure tracking scripts and cookie categories.' :
                   activeTab === 'cookie-settings' ? 'Configure how users can manage their cookie preferences after initial consent.' :
                   activeTab === 'behavior' ? 'Set how your banner behaves and interacts with users.' :
                   activeTab === 'analytics' ? 'Configure Google Analytics 4 integration and tracking settings.' :
                   'Copy the code below and paste it into your website to activate your cookie banner.'}
                </p>

                {/* Simple mode sub-tabs for steps with multiple underlying tabs */}
                {builderMode === 'simple' && (() => {
                  const currentStep = simpleSteps.find(s => s.id === activeSimpleStep)
                  if (!currentStep || currentStep.tabs.length <= 1) return null
                  const tabLabels: Record<string, string> = {
                    compliance: 'Compliance', design: 'Design', content: 'Text & Labels', behavior: 'Behavior'
                  }
                  return (
                    <div className="mt-3">
                      <StepTabs
                        label={`${currentStep.label} sections`}
                        variant="segment"
                        value={activeTab}
                        onChange={setActiveTab}
                        items={currentStep.tabs.map(tab => ({ id: tab, label: tabLabels[tab] || tab, tabId: `${tab}-tab` }))}
                      />
                    </div>
                  )
                })()}
              </div>
              
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">

              {/* Compliance Tab */}
              <TabsContent value="compliance" className="space-y-6" id="compliance-panel" role="tabpanel" aria-labelledby="compliance-tab">
                <FrameworkPicker selected={config.compliance.framework} onChange={handleComplianceFrameworkChange} />
              </TabsContent>

              {/* Design Tab */}
              <TabsContent value="design" className="space-y-6" id="design-panel" role="tabpanel" aria-labelledby="design-tab">

                {/* Scanning loading state */}
                <AnimatePresence>
                {showScanningCard && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12, transition: { duration: 0.4 } }}
                    className="rounded-lg border border-primary/20 bg-gradient-to-br from-primary/5 via-background to-primary/5 p-6 overflow-hidden relative"
                  >
                    {/* Animated scan line */}
                    <motion.div
                      className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent"
                      animate={{ top: ['0%', '100%', '0%'] }}
                      transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                    />

                    <div className="flex items-start gap-4">
                      <div className="relative flex-shrink-0">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center"
                          animate={{ scale: [1, 1.05, 1] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        >
                          <Search className="w-6 h-6 text-primary" />
                        </motion.div>
                        <motion.div
                          className="absolute -inset-1 rounded-xl border-2 border-primary/30"
                          animate={{ opacity: [0.3, 0.8, 0.3], scale: [1, 1.08, 1] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground mb-1">
                          Scanning {(() => { try { return new URL(brandImportUrl.startsWith('http') ? brandImportUrl : `https://${brandImportUrl}`).hostname } catch { return 'your website' } })()}...
                        </p>

                        <div className="space-y-2 mt-3">
                          <div className="flex items-center gap-2.5">
                            {isDiscoveringBrand ? (
                              <Loader2 className="w-3.5 h-3.5 text-primary animate-spin flex-shrink-0" />
                            ) : brandDiscovery ? (
                              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                                <Shield className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                              </motion.div>
                            ) : (
                              <div className="w-3.5 h-3.5 rounded-full border-2 border-muted flex-shrink-0" />
                            )}
                            <span className={`text-sm ${isDiscoveringBrand ? 'text-foreground' : brandDiscovery ? 'text-foreground' : 'text-muted-foreground'}`}>
                              {isDiscoveringBrand ? 'Extracting brand colors & fonts...' : brandDiscovery ? `Found ${brandDiscovery.colors.length} colors${brandDiscovery.fonts?.length ? ` & ${brandDiscovery.fonts.length} fonts` : ''}` : 'Brand detection'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {isScanningScripts ? (
                              <Loader2 className="w-3.5 h-3.5 text-primary animate-spin flex-shrink-0" />
                            ) : config.scripts.trackingPerformance.length > 0 || config.scripts.targetingAdvertising.length > 0 ? (
                              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                                <Shield className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                              </motion.div>
                            ) : (
                              <div className="w-3.5 h-3.5 rounded-full border-2 border-muted flex-shrink-0" />
                            )}
                            <span className={`text-sm ${isScanningScripts ? 'text-foreground' : !isScanningScripts && (config.scripts.trackingPerformance.length > 0 || config.scripts.targetingAdvertising.length > 0) ? 'text-foreground' : 'text-muted-foreground'}`}>
                              {isScanningScripts ? 'Detecting tracking scripts...' : (config.scripts.trackingPerformance.length + config.scripts.targetingAdvertising.length) > 0 ? `Found ${config.scripts.trackingPerformance.length + config.scripts.targetingAdvertising.length} tracking scripts` : 'Script detection'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                              <Shield className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                            </motion.div>
                            <span className="text-sm text-foreground">
                              Compliance set to {config.compliance.framework.toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
                </AnimatePresence>

                  <Card>
                    <CardHeader>
                      <CardTitle>Brand Style</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-3">
                        <Label htmlFor="brand-import" className="text-sm font-medium">Import from Website</Label>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Input
                            id="brand-import"
                            placeholder="https://example.com"
                            value={brandImportUrl}
                            onChange={(e) => setBrandImportUrl(e.target.value)}
                            className="flex-1"
                            inputMode="url"
                            autoCapitalize="none"
                            autoCorrect="off"
                          />
                          <Button onClick={handleBrandImport} disabled={isDiscoveringBrand}>
                            {isDiscoveringBrand ? 'Importing…' : 'Import Brand'}
                          </Button>
                        </div>
                        {brandDiscoveryError && (
                          <p className="text-sm text-destructive">{brandDiscoveryError}</p>
                        )}
                      </div>

                      {brandDiscovery && (
                        <div className="space-y-4 rounded-lg border bg-muted/40 p-4">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="text-sm font-medium">Detected palette</p>
                              <p className="text-xs text-muted-foreground">Imported from {brandDiscovery.url}</p>
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={applyBrandPalette}>Apply Palette</Button>
                            </div>
                          </div>

                          {brandDiscovery.warnings.length > 0 && (
                            <ul className="space-y-1 text-xs text-muted-foreground">
                              {brandDiscovery.warnings.map((warning, index) => (
                                <li key={index}>⚠️ {warning}</li>
                              ))}
                            </ul>
                          )}

                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {brandDiscovery.colors.slice(0, 8).map((color) => (
                              <div key={color.hex} className="overflow-hidden rounded-md border">
                                <div className="h-16" style={{ backgroundColor: color.hex }} title={color.hex} />
                                <div className="space-y-2 p-3">
                                  <div className="flex items-center justify-between text-sm font-medium">
                                    <span>{color.hex}</span>
                                    <span className="text-xs text-muted-foreground">score {color.score}</span>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <Button size="sm" variant="outline" onClick={() => applyColorRole('background', color.hex)}>Background</Button>
                                    <Button size="sm" variant="outline" onClick={() => applyColorRole('text', color.hex)}>Text</Button>
                                    <Button size="sm" variant="outline" onClick={() => applyColorRole('button', color.hex)}>Button</Button>
                                    <Button size="sm" variant="outline" onClick={() => applyColorRole('buttonText', color.hex)}>Button Text</Button>
                                    <Button size="sm" variant="outline" onClick={() => applyColorRole('link', color.hex)}>Link</Button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          {brandDiscovery.fonts && brandDiscovery.fonts.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-sm font-medium">Detected fonts</p>
                              <div className="flex flex-wrap gap-2">
                                {brandDiscovery.fonts.map((font, index) => (
                                  <Button
                                    key={index}
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      // Apply font via customCSS
                                      const fontFamily = font.family.includes(' ') ? `"${font.family}"` : font.family
                                      const fontCSS = font.url
                                        ? `@import url('${font.url}');\n#cookie-consent-banner { font-family: ${fontFamily}, sans-serif !important; }`
                                        : `#cookie-consent-banner { font-family: ${fontFamily}, sans-serif !important; }`
                                      
                                      const currentCSS = config.advanced.customCSS || ''
                                      // Remove existing font imports and font-family declarations
                                      const cleanedCSS = currentCSS
                                        .replace(/@import\s+url\([^)]+fonts[^)]+\)[^;]*;?\s*/gi, '')
                                        .replace(/#cookie-consent-banner\s*\{[^}]*font-family[^;]*;?[^}]*\}/gi, '')
                                      
                                      updateConfig('advanced', { 
                                        customCSS: cleanedCSS.trim() + (cleanedCSS.trim() ? '\n\n' : '') + fontCSS
                                      })
                                      toast.success(`Applied font: ${font.family}`)
                                    }}
                                    className="text-xs"
                                  >
                                    <span style={{ fontFamily: font.family }}>{font.family}</span>
                                  </Button>
                                ))}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Click a font to apply it to your banner. Fonts will be added to your custom CSS.
                              </p>
                            </div>
                          )}

                          {brandDiscovery.logo && (
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={brandDiscovery.logo.url}
                                alt="Detected brand logo"
                                className="h-16 w-16 rounded border bg-white object-contain p-2"
                              />
                              <div className="flex-1 space-y-1">
                                <p className="text-sm font-medium">Detected logo</p>
                                <p className="text-xs text-muted-foreground">Source: {brandDiscovery.logo.source}</p>
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={() => applyBrandLogo(brandDiscovery.logo!)}>Use Logo</Button>
                                  <Button size="sm" variant="outline" asChild>
                                    <a href={brandDiscovery.logo.url} target="_blank" rel="noopener noreferrer">Open logo</a>
                                  </Button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div>
                        <Label htmlFor="theme" className="text-sm font-medium">Theme</Label>
                        <Select value={config.theme} onValueChange={handleThemeChange}>
                          <SelectTrigger className="mt-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="light">Light</SelectItem>
                            <SelectItem value="dark">Dark</SelectItem>
                            <SelectItem value="custom">Custom</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="bg-color" className="text-sm font-medium">Background</Label>
                            <div className="flex items-center space-x-2">
                              <Input
                                id="bg-color"
                                type="color"
                                value={config.colors.background}
                                onChange={(e) => updateConfig('colors', { background: e.target.value })}
                                className="w-12 h-8 p-1 border rounded"
                              />
                              <Input
                                value={config.colors.background}
                                onChange={(e) => updateConfig('colors', { background: e.target.value })}
                                placeholder="#ffffff"
                                className="flex-1"
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="text-color" className="text-sm font-medium">Text</Label>
                            <div className="flex items-center space-x-2">
                              <Input
                                id="text-color"
                                type="color"
                                value={config.colors.text}
                                onChange={(e) => updateConfig('colors', { text: e.target.value })}
                                className="w-12 h-8 p-1 border rounded"
                              />
                              <Input
                                value={config.colors.text}
                                onChange={(e) => updateConfig('colors', { text: e.target.value })}
                                placeholder="#000000"
                                className="flex-1"
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="button-color" className="text-sm font-medium">Button</Label>
                            <div className="flex items-center space-x-2">
                              <Input
                                id="button-color"
                                type="color"
                                value={config.colors.button}
                                onChange={(e) => updateConfig('colors', { button: e.target.value })}
                                className="w-12 h-8 p-1 border rounded"
                              />
                              <Input
                                value={config.colors.button}
                                onChange={(e) => updateConfig('colors', { button: e.target.value })}
                                placeholder="#3b82f6"
                                className="flex-1"
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="button-text-color" className="text-sm font-medium">Button Text</Label>
                            <div className="flex items-center space-x-2">
                              <Input
                                id="button-text-color"
                                type="color"
                                value={config.colors.buttonText}
                                onChange={(e) => updateConfig('colors', { buttonText: e.target.value })}
                                className="w-12 h-8 p-1 border rounded"
                              />
                              <Input
                                value={config.colors.buttonText}
                                onChange={(e) => updateConfig('colors', { buttonText: e.target.value })}
                                placeholder="#ffffff"
                                className="flex-1"
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="link-color" className="text-sm font-medium">Link</Label>
                          <div className="flex items-center space-x-2">
                            <Input
                              id="link-color"
                              type="color"
                              value={config.colors.link}
                              onChange={(e) => updateConfig('colors', { link: e.target.value })}
                              className="w-12 h-8 p-1 border rounded"
                            />
                            <Input
                              value={config.colors.link}
                              onChange={(e) => updateConfig('colors', { link: e.target.value })}
                              placeholder="#3b82f6"
                              className="flex-1"
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                {/* Layout Settings */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Layout & Spacing</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Position Settings */}
                      <div className="space-y-3">
                        <Label htmlFor="position" className="text-sm font-medium">Position</Label>
                        <Select value={config.position} onValueChange={(value: any) => updateConfig('position', value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {/* Standard layouts (Free) */}
                            <SelectItem value="top">Top Bar (Full Width)</SelectItem>
                            <SelectItem value="bottom">Bottom Bar (Full Width)</SelectItem>
                            <SelectItem value="floating-bottom-right">Floating - Bottom Right</SelectItem>
                            <SelectItem value="floating-bottom-left">Floating - Bottom Left</SelectItem>
                            <SelectItem value="floating-top-right">Floating - Top Right</SelectItem>
                            <SelectItem value="floating-top-left">Floating - Top Left</SelectItem>
                            
                            {/* Pro layouts */}
                            {canAccessFeature(userPlan, 'hasCustomLayouts') ? (
                              <>
                                <SelectItem value="modal-center">Modal - Center</SelectItem>
                                <SelectItem value="modal-bottom">Modal - Bottom</SelectItem>
                                <SelectItem value="modal-top">Modal - Top</SelectItem>
                                <SelectItem value="slide-in-right">Slide In - Right</SelectItem>
                                <SelectItem value="slide-in-left">Slide In - Left</SelectItem>
                                <SelectItem value="slide-in-top">Slide In - Top</SelectItem>
                                <SelectItem value="slide-in-bottom">Slide In - Bottom</SelectItem>
                              </>
                            ) : (
                              <>
                                <SelectItem value="modal-center" disabled>Modal - Center (Pro)</SelectItem>
                                <SelectItem value="modal-bottom" disabled>Modal - Bottom (Pro)</SelectItem>
                                <SelectItem value="modal-top" disabled>Modal - Top (Pro)</SelectItem>
                                <SelectItem value="slide-in-right" disabled>Slide In - Right (Pro)</SelectItem>
                                <SelectItem value="slide-in-left" disabled>Slide In - Left (Pro)</SelectItem>
                                <SelectItem value="slide-in-top" disabled>Slide In - Top (Pro)</SelectItem>
                                <SelectItem value="slide-in-bottom" disabled>Slide In - Bottom (Pro)</SelectItem>
                              </>
                            )}
                          </SelectContent>
                        </Select>
                        {!canAccessFeature(userPlan, 'hasCustomLayouts') && (
                          <UpgradePrompt 
                            feature="Custom Layouts"
                            description="Modal, slide-in, and other advanced layouts"
                            variant="inline"
                          />
                        )}
                      </div>

                      {/* Width Settings */}
                      <div className="space-y-3">
                        <Label htmlFor="width" className="text-sm font-medium">Width</Label>
                      <div className="grid grid-cols-2 gap-4">
                        <Select value={config.layout.width} onValueChange={(value: any) => updateConfig('layout', { ...config.layout, width: value })}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="full">Full Width</SelectItem>
                            <SelectItem value="container">Container Width</SelectItem>
                            <SelectItem value="custom">Custom Width</SelectItem>
                          </SelectContent>
                        </Select>
                        
                        {config.layout.width === 'custom' && (
                          <div>
                            <Input
                              id="custom-width"
                              type="number"
                              value={config.layout.customWidth || 400}
                              onChange={(e) => updateConfig('layout', { ...config.layout, customWidth: parseInt(e.target.value) || 400 })}
                              placeholder="400"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Spacing Settings */}
                    <div className="space-y-3">
                      <Label className="text-sm font-medium">Spacing & Effects</Label>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="border-radius" className="text-xs">Border Radius (px)</Label>
                          <Input
                            id="border-radius"
                            type="number"
                            value={config.layout.borderRadius}
                            onChange={(e) => updateConfig('layout', { ...config.layout, borderRadius: parseInt(e.target.value) || 0 })}
                            placeholder="8"
                            className="mt-1"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="padding" className="text-xs">Padding (px)</Label>
                          <Input
                            id="padding"
                            type="number"
                            value={config.layout.padding}
                            onChange={(e) => updateConfig('layout', { ...config.layout, padding: parseInt(e.target.value) || 20 })}
                            placeholder="20"
                            className="mt-1"
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="margin" className="text-xs">Margin (px)</Label>
                          <Input
                            id="margin"
                            type="number"
                            value={config.layout.margin}
                            onChange={(e) => updateConfig('layout', { ...config.layout, margin: parseInt(e.target.value) || 20 })}
                            placeholder="20"
                            className="mt-1"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="shadow" className="text-xs">Shadow</Label>
                          <Select value={config.layout.shadow} onValueChange={(value: any) => updateConfig('layout', { ...config.layout, shadow: value })}>
                            <SelectTrigger className="mt-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              <SelectItem value="small">Small</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="large">Large</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>

                    {/* Animation */}
                    <div className="space-y-3">
                      <Label htmlFor="animation" className="text-sm font-medium">Animation</Label>
                      <Select value={config.layout.animation} onValueChange={(value: any) => updateConfig('layout', { ...config.layout, animation: value })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="fade">Fade In</SelectItem>
                          <SelectItem value="slide">Slide In</SelectItem>
                          <SelectItem value="bounce">Bounce</SelectItem>
                          <SelectItem value="pulse">Pulse</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>

              </TabsContent>

              {/* Content Tab */}
              <TabsContent value="content" className="space-y-6" id="content-panel" role="tabpanel" aria-labelledby="content-tab">

                <Card>
                  <CardHeader>
                    <CardTitle>Language</CardTitle>
                    <CardDescription>
                      Choose your banner language. Auto-detect will show English for English browsers and French for French browsers (required for Quebec Law 25).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="language">Banner Language</Label>
                      <Select 
                        value={config.language} 
                        onValueChange={handleLanguageChange}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">Auto-detect (Recommended)</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="es">Español (Spanish)</SelectItem>
                          <SelectItem value="fr">Français (French)</SelectItem>
                          <SelectItem value="de">Deutsch (German)</SelectItem>
                          <SelectItem value="pt">Português (Portuguese)</SelectItem>
                          <SelectItem value="ja">日本語 (Japanese)</SelectItem>
                          <SelectItem value="zh">中文 (Chinese)</SelectItem>
                          <SelectItem value="ko">한국어 (Korean)</SelectItem>
                          <SelectItem value="ar">العربية (Arabic)</SelectItem>
                          <SelectItem value="hi">हिन्दी (Hindi)</SelectItem>
                          <SelectItem value="nl">Nederlands (Dutch)</SelectItem>
                          <SelectItem value="sv">Svenska (Swedish)</SelectItem>
                          <SelectItem value="nb">Norsk (Norwegian)</SelectItem>
                          <SelectItem value="da">Dansk (Danish)</SelectItem>
                          <SelectItem value="it">Italiano (Italian)</SelectItem>
                          <SelectItem value="fi">Suomi (Finnish)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-2">
                        {config.language === 'auto' && 'Language will be detected from the visitor\'s browser. Supports 16 languages.'}
                        {config.language === 'en' && 'Banner will always show in English.'}
                        {config.language === 'fr' && 'La bannière sera toujours affichée en français.'}
                        {config.language === 'es' && 'El banner siempre se mostrará en español.'}
                        {config.language === 'de' && 'Das Banner wird immer auf Deutsch angezeigt.'}
                        {config.language === 'pt' && 'O banner será sempre exibido em português.'}
                        {config.language === 'ja' && 'バナーは常に日本語で表示されます。'}
                        {config.language === 'zh' && '横幅将始终以中文显示。'}
                        {config.language === 'ko' && '배너가 항상 한국어로 표시됩니다.'}
                        {config.language === 'ar' && 'سيتم عرض الشعار دائمًا باللغة العربية.'}
                        {config.language === 'hi' && 'बैनर हमेशा हिन्दी में प्रदर्शित होगा।'}
                        {config.language === 'nl' && 'Het banner wordt altijd in het Nederlands weergegeven.'}
                        {config.language === 'sv' && 'Bannern visas alltid p\u00e5 svenska.'}
                        {config.language === 'nb' && 'Banneret vises alltid p\u00e5 norsk.'}
                        {config.language === 'da' && 'Banneret vises altid p\u00e5 dansk.'}
                        {config.language === 'it' && 'Il banner verr\u00e0 sempre visualizzato in italiano.'}
                        {config.language === 'fi' && 'Banneri n\u00e4ytet\u00e4\u00e4n aina suomeksi.'}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Banner Text</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-3">
                      <Label htmlFor="title" className="text-sm font-medium">Title</Label>
                      <Input
                        id="title"
                        value={config.text.title}
                        onChange={(e) => updateConfig('text', { title: e.target.value })}
                        placeholder="We use cookies"
                        className="mt-1"
                      />
                    </div>
                    
                    <div className="space-y-3">
                      <Label htmlFor="message" className="text-sm font-medium">Message</Label>
                      <textarea
                        id="message"
                        value={config.text.message}
                        onChange={(e) => updateConfig('text', { message: e.target.value })}
                        placeholder="This website uses cookies to enhance your browsing experience and provide personalized content."
                        className="w-full h-20 p-3 border rounded-md resize-none"
                      />
                    </div>

                    <div className="space-y-3">
                      <Label className="text-sm font-medium">Button Text</Label>
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <Label htmlFor="accept-text" className="text-xs">Accept Button</Label>
                          <Input
                            id="accept-text"
                            value={config.text.acceptButton}
                            onChange={(e) => updateConfig('text', { acceptButton: e.target.value })}
                            placeholder="Accept All"
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label htmlFor="reject-text" className="text-xs">Reject Button</Label>
                          <Input
                            id="reject-text"
                            value={config.text.rejectButton}
                            onChange={(e) => updateConfig('text', { rejectButton: e.target.value })}
                            placeholder="Reject"
                            className="mt-1"
                          />
                        </div>
                        <div className="relative">
                          <div className="flex items-center space-x-1 mb-1">
                            <Label htmlFor="preferences-text" className="text-xs">Preferences Button</Label>
                            <NewPill />
                          </div>
                          <Input
                            id="preferences-text"
                            value={config.text.preferencesButton}
                            onChange={(e) => updateConfig('text', { preferencesButton: e.target.value })}
                            placeholder="Preferences"
                            className="mt-1"
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Branding</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="logo-enabled"
                        checked={config.branding.logo.enabled}
                        onCheckedChange={(checked) => updateConfig('branding', { 
                          logo: { ...config.branding.logo, enabled: checked }
                        })}
                      />
                      <Label htmlFor="logo-enabled">Enable Logo</Label>
                    </div>

                    {config.branding.logo.enabled && (
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="logo-upload">Upload Logo</Label>
                          <div className="mt-2">
                            <input
                              id="logo-upload"
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) {
                                  const reader = new FileReader()
                                  reader.onload = (event) => {
                                    const result = event.target?.result as string
                                    updateConfig('branding', { 
                                      logo: { ...config.branding.logo, url: result }
                                    })
                                  }
                                  reader.readAsDataURL(file)
                                }
                              }}
                              className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-primary file:text-white hover:file:bg-primary/90"
                            />
                          </div>
                          {config.branding.logo.url && (
                            <div className="mt-3">
                              <img
                                src={config.branding.logo.url}
                                alt="Logo preview"
                                className="max-w-32 max-h-12 object-contain border rounded"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none'
                                }}
                              />
                            </div>
                          )}
                        </div>
                        
                        <div>
                          <Label htmlFor="logo-url">Or Logo URL</Label>
                          <Input
                            id="logo-url"
                            value={config.branding.logo.url}
                            onChange={(e) => updateConfig('branding', { 
                              logo: { ...config.branding.logo, url: e.target.value }
                            })}
                            placeholder="https://example.com/logo.png"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="logo-position">Logo Position</Label>
                          <Select 
                            value={config.branding.logo.position} 
                            onValueChange={(value: any) => updateConfig('branding', { 
                              logo: { ...config.branding.logo, position: value }
                            })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="left">Left</SelectItem>
                              <SelectItem value="right">Right</SelectItem>
                              <SelectItem value="center">Center</SelectItem>
                              <SelectItem value="hidden">Hidden</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}

                    <div>
                      <Label htmlFor="privacy-url">Privacy Policy URL</Label>
                      <Input
                        id="privacy-url"
                        value={config.branding.privacyPolicy.url}
                        onChange={(e) => updateConfig('branding', { 
                          privacyPolicy: { ...config.branding.privacyPolicy, url: e.target.value }
                        })}
                        placeholder="https://example.com/privacy-policy"
                      />
                    </div>
                  </CardContent>
                </Card>

              </TabsContent>

              {/* Cookie Settings Tab */}
        <TabsContent value="cookie-settings" className="space-y-6" id="cookie-settings-panel" role="tabpanel" aria-labelledby="cookie-settings-tab">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Configuration Panel */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Cookie Settings Management</CardTitle>
                  <CardDescription>
                    Configure how users can manage their cookie preferences after initial consent. Choose between a floating button or inline footer link.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Cookie Settings Management is mandatory */}
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-primary rounded-full"></div>
                        <p className="text-sm text-foreground font-medium">Cookie Settings Management</p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Required for compliance. Users must be able to manage their cookie preferences after initial consent.
                      </p>
                    </div>

                    {(
                      <div className="space-y-6">
                        {/* Style Selection */}
                        <div>
                          <Label htmlFor="cookie-settings-style">Display Style</Label>
                          <Select 
                            value={config.branding?.footerLink?.style || 'floating'} 
                            onValueChange={(value: any) => updateConfig('branding', { 
                              footerLink: { 
                                ...(config.branding?.footerLink || {}), 
                                style: value,
                                // Initialize new properties if switching to floating
                                ...(value === 'floating' && !config.branding?.footerLink?.floatingStyle ? {
                                  floatingStyle: {
                                    shape: 'pill',
                                    size: 'small',
                                    showText: true,
                                    useCustomColors: false
                                  }
                                } : {}),
                                // Initialize new properties if switching to inline
                                ...(value === 'inline' && !config.branding?.footerLink?.inlineStyle ? {
                                  inlineStyle: {
                                    linkType: 'plain',
                                    includeIcon: false,
                                    includeLogo: false
                                  }
                                } : {})
                              }
                            })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="floating">Floating Button (Recommended)</SelectItem>
                              <SelectItem value="inline">Inline Footer Link</SelectItem>
                              <SelectItem value="both">Both Options</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Floating Button Configuration */}
                        {(config.branding?.footerLink?.style === 'floating' || config.branding?.footerLink?.style === 'both') && (
                          <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                            <h4 className="font-medium flex items-center">
                              <Settings className="h-4 w-4 mr-2" />
                              Floating Button Settings
                            </h4>
                            
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="floating-text">Button Text</Label>
                                <Input
                                  id="floating-text"
                                  value={config.branding?.footerLink?.text || 'Cookie Settings'}
                                  onChange={(e) => updateConfig('branding', { 
                                    footerLink: { ...(config.branding?.footerLink || {}), text: e.target.value }
                                  })}
                                  placeholder="Cookie Settings"
                                />
                              </div>
                              
                              <div>
                                <Label htmlFor="floating-position">Position</Label>
                                <Select 
                                  value={config.branding?.footerLink?.floatingPosition || 'bottom-left'} 
                                  onValueChange={(value: any) => updateConfig('branding', { 
                                    footerLink: { ...(config.branding?.footerLink || {}), floatingPosition: value }
                                  })}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="bottom-left">Bottom Left</SelectItem>
                                    <SelectItem value="bottom-right">Bottom Right</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="floating-shape">Shape</Label>
                                <Select 
                                  value={config.branding?.footerLink?.floatingStyle?.shape || 'pill'} 
                                  onValueChange={(value: any) => updateConfig('branding', { 
                                    footerLink: { 
                                      ...(config.branding?.footerLink || {}), 
                                      floatingStyle: { 
                                        ...(config.branding?.footerLink?.floatingStyle || {}), 
                                        shape: value 
                                      }
                                    }
                                  })}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="circle">Circle (Icon Only)</SelectItem>
                                    <SelectItem value="pill">Pill (Icon + Text)</SelectItem>
                                    <SelectItem value="square">Square (Icon + Text)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              
                              <div>
                                <Label htmlFor="floating-size">Size</Label>
                                <Select 
                                  value={config.branding?.footerLink?.floatingStyle?.size || 'small'} 
                                  onValueChange={(value: any) => updateConfig('branding', { 
                                    footerLink: { 
                                      ...(config.branding?.footerLink || {}), 
                                      floatingStyle: { 
                                        ...(config.branding?.footerLink?.floatingStyle || {}), 
                                        size: value 
                                      }
                                    }
                                  })}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="small">Small (40px)</SelectItem>
                                    <SelectItem value="medium">Medium (48px)</SelectItem>
                                    <SelectItem value="large">Large (56px)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="flex items-center space-x-2">
                              <Switch
                                id="floating-show-text"
                                checked={config.branding?.footerLink?.floatingStyle?.showText ?? true}
                                onCheckedChange={(checked) => updateConfig('branding', { 
                                  footerLink: { 
                                    ...(config.branding?.footerLink || {}), 
                                    floatingStyle: { 
                                      ...(config.branding?.footerLink?.floatingStyle || {}), 
                                      showText: checked 
                                    }
                                  }
                                })}
                              />
                              <Label htmlFor="floating-show-text">Show text with icon</Label>
                            </div>

                            <div className="flex items-center space-x-2">
                              <Switch
                                id="floating-custom-colors"
                                checked={config.branding?.footerLink?.floatingStyle?.useCustomColors ?? false}
                                onCheckedChange={(checked) => updateConfig('branding', { 
                                  footerLink: { 
                                    ...(config.branding?.footerLink || {}), 
                                    floatingStyle: { 
                                      ...(config.branding?.footerLink?.floatingStyle || {}), 
                                      useCustomColors: checked 
                                    }
                                  }
                                })}
                              />
                              <Label htmlFor="floating-custom-colors">Use custom colors (otherwise matches banner button)</Label>
                            </div>

                            {config.branding?.footerLink?.floatingStyle?.useCustomColors && (
                              <div className="grid grid-cols-3 gap-4">
                                <div>
                                  <Label htmlFor="floating-bg-color">Background Color</Label>
                                  <Input
                                    id="floating-bg-color"
                                    type="color"
                                    value={config.branding?.footerLink?.floatingStyle?.customColors?.background || '#6b7280'}
                                    onChange={(e) => updateConfig('branding', { 
                                      footerLink: { 
                                        ...(config.branding?.footerLink || {}), 
                                        floatingStyle: { 
                                          ...(config.branding?.footerLink?.floatingStyle || {}), 
                                          customColors: {
                                            ...(config.branding?.footerLink?.floatingStyle?.customColors || {}),
                                            background: e.target.value
                                          }
                                        }
                                      }
                                    })}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="floating-text-color">Text Color</Label>
                                  <Input
                                    id="floating-text-color"
                                    type="color"
                                    value={config.branding?.footerLink?.floatingStyle?.customColors?.text || '#ffffff'}
                                    onChange={(e) => updateConfig('branding', { 
                                      footerLink: { 
                                        ...(config.branding?.footerLink || {}), 
                                        floatingStyle: { 
                                          ...(config.branding?.footerLink?.floatingStyle || {}), 
                                          customColors: {
                                            ...(config.branding?.footerLink?.floatingStyle?.customColors || {}),
                                            text: e.target.value
                                          }
                                        }
                                      }
                                    })}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="floating-border-color">Border Color</Label>
                                  <Input
                                    id="floating-border-color"
                                    type="color"
                                    value={config.branding?.footerLink?.floatingStyle?.customColors?.border || '#6b7280'}
                                    onChange={(e) => updateConfig('branding', { 
                                      footerLink: { 
                                        ...(config.branding?.footerLink || {}), 
                                        floatingStyle: { 
                                          ...(config.branding?.footerLink?.floatingStyle || {}), 
                                          customColors: {
                                            ...(config.branding?.footerLink?.floatingStyle?.customColors || {}),
                                            border: e.target.value
                                          }
                                        }
                                      }
                                    })}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Inline Footer Link Configuration */}
                        {(config.branding?.footerLink?.style === 'inline' || config.branding?.footerLink?.style === 'both') && (
                          <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                            <h4 className="font-medium flex items-center">
                              <Type className="h-4 w-4 mr-2" />
                              Inline Footer Link Settings
                            </h4>
                            
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="inline-link-type">Link Style</Label>
                                <Select 
                                  value={config.branding?.footerLink?.inlineStyle?.linkType || 'plain'} 
                                  onValueChange={(value: any) => updateConfig('branding', { 
                                    footerLink: { 
                                      ...(config.branding?.footerLink || {}), 
                                      inlineStyle: { 
                                        ...(config.branding?.footerLink?.inlineStyle || {}), 
                                        linkType: value 
                                      }
                                    }
                                  })}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="plain">Plain Text Link</SelectItem>
                                    <SelectItem value="button">Button Style</SelectItem>
                                    <SelectItem value="icon-text">Icon + Text</SelectItem>
                                    <SelectItem value="custom">Custom Styled</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="flex items-center space-x-2">
                                <Switch
                                  id="inline-include-icon"
                                  checked={config.branding?.footerLink?.inlineStyle?.includeIcon ?? false}
                                  onCheckedChange={(checked) => updateConfig('branding', { 
                                    footerLink: { 
                                      ...(config.branding?.footerLink || {}), 
                                      inlineStyle: { 
                                        ...(config.branding?.footerLink?.inlineStyle || {}), 
                                        includeIcon: checked 
                                      }
                                    }
                                  })}
                                />
                                <Label htmlFor="inline-include-icon">Include cookie icon</Label>
                              </div>

                              <div className="flex items-center space-x-2">
                                <Switch
                                  id="inline-include-logo"
                                  checked={config.branding?.footerLink?.inlineStyle?.includeLogo ?? false}
                                  onCheckedChange={(checked) => updateConfig('branding', { 
                                    footerLink: { 
                                      ...(config.branding?.footerLink || {}), 
                                      inlineStyle: { 
                                        ...(config.branding?.footerLink?.inlineStyle || {}), 
                                        includeLogo: checked 
                                      }
                                    }
                                  })}
                                />
                                <Label htmlFor="inline-include-logo">Include your logo (if uploaded)</Label>
                              </div>

                              {config.branding?.footerLink?.inlineStyle?.linkType === 'custom' && (
                                <div>
                                  <Label htmlFor="inline-custom-class">Custom CSS Class</Label>
                                  <Input
                                    id="inline-custom-class"
                                    value={config.branding?.footerLink?.inlineStyle?.customClass || ''}
                                    onChange={(e) => updateConfig('branding', { 
                                      footerLink: { 
                                        ...(config.branding?.footerLink || {}), 
                                        inlineStyle: { 
                                          ...(config.branding?.footerLink?.inlineStyle || {}), 
                                          customClass: e.target.value 
                                        }
                                      }
                                    })}
                                    placeholder="my-custom-cookie-link"
                                  />
                                </div>
                              )}

                              {/* Generated HTML Preview */}
                              <div className="mt-4 p-4 bg-muted rounded-lg">
                                <p className="text-sm font-medium mb-2">Generated HTML for your footer:</p>
                                <code className="block p-3 bg-background rounded text-xs overflow-x-auto">
                                  {generateInlineFooterLinkHTML(config.branding?.footerLink || {})}
                                </code>
                                <p className="text-xs text-muted-foreground mt-2">
                                  Copy this code and paste it into your website footer where you want the link to appear.
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Live Preview Panel */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Live Preview</CardTitle>
                    <CardDescription>
                      See how your cookie settings will look on your website
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* Floating Button Preview */}
                      {(config.branding?.footerLink?.style === 'floating' || config.branding?.footerLink?.style === 'both') && (
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium">Floating Button Preview</h4>
                          <div className="relative border-2 border-dashed border-border rounded-lg p-8 bg-muted/40 min-h-[200px]">
                            <div className="text-center text-sm text-muted-foreground mb-4">
                              Your website content would appear here
                            </div>
                            
                            {/* Floating Button Preview */}
                            <div 
                              className="inline-block cursor-pointer transition-all duration-200 hover:scale-105"
                              style={{
                                ...generateFloatingButtonPreviewStyles(config),
                                position: 'relative',
                                top: 'auto',
                                left: 'auto',
                                right: 'auto',
                                bottom: 'auto',
                                transform: 'none',
                                margin: '0 auto'
                              }}
                              onClick={() => {
                                // Toggle consent state for preview
                                const currentState = localStorage.getItem('cookie-consent-preview-state') || 'accepted';
                                const newState = currentState === 'accepted' ? 'rejected' : 'accepted';
                                localStorage.setItem('cookie-consent-preview-state', newState);
                                // Force re-render by updating a dummy state
                                setConfig({...config});
                              }}
                            >
                              {generateFloatingButtonPreviewContent(config)}
                            </div>
                            
                            <div className="text-center mt-4">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  const currentState = localStorage.getItem('cookie-consent-preview-state') || 'accepted';
                                  const newState = currentState === 'accepted' ? 'rejected' : 'accepted';
                                  localStorage.setItem('cookie-consent-preview-state', newState);
                                  setConfig({...config});
                                }}
                              >
                                Toggle Consent State
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Inline Footer Link Preview */}
                      {(config.branding?.footerLink?.style === 'inline' || config.branding?.footerLink?.style === 'both') && (
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium">Inline Footer Link Preview</h4>
                          <div className="border border-border rounded-lg p-4 bg-muted/40">
                            <div className="text-xs text-muted-foreground mb-2">Footer area:</div>
                            <div 
                              className="inline-block"
                              dangerouslySetInnerHTML={{ 
                                __html: generateInlineFooterLinkHTML(config.branding?.footerLink) 
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* HTML Snippet Preview */}
                      {(config.branding?.footerLink?.style === 'inline' || config.branding?.footerLink?.style === 'both') && (
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium">Generated HTML Snippet</h4>
                          <CodeBlock language="html" showLineNumbers={false}>{generateInlineFooterLinkHTML(config.branding?.footerLink)}</CodeBlock>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              navigator.clipboard.writeText(generateInlineFooterLinkHTML(config.branding?.footerLink));
                              // You could add a toast notification here
                            }}
                          >
                            Copy HTML Snippet
                          </Button>
                        </div>
                      )}

                      {!config.branding?.footerLink?.style && (
                        <div className="text-center text-muted-foreground py-8">
                          <Settings className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>Select a display style to see preview</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Scripts Tab */}
              <TabsContent value="scripts" className="space-y-6" id="scripts-panel" role="tabpanel" aria-labelledby="scripts-tab">
                {/* Script Discovery */}
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Search className="h-5 w-5 text-primary" />
                      Auto-Discover Scripts
                    </CardTitle>
                    <CardDescription>
                      Scan your website to automatically find and add tracking scripts. This saves hours of manual work!
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://example.com"
                        value={scriptScanUrl}
                        onChange={(e) => setScriptScanUrl(e.target.value)}
                        className="flex-1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !isScanningScripts) {
                            handleScriptDiscovery()
                          }
                        }}
                      />
                      <Button 
                        onClick={handleScriptDiscovery} 
                        disabled={isScanningScripts}
                      >
                        {isScanningScripts ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Scanning...
                          </>
                        ) : (
                          <>
                            <Search className="mr-2 h-4 w-4" />
                            Scan Website
                          </>
                        )}
                      </Button>
                    </div>
                    {scriptScanError && (
                      <Alert variant="destructive">
                        <AlertDescription>{scriptScanError}</AlertDescription>
                      </Alert>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Detects: Google Analytics, Facebook Pixel, Google Tag Manager, Hotjar, Microsoft Clarity, LinkedIn Insight Tag, TikTok Pixel, Google Ads, Intercom, Zendesk, and more.
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Tracking Scripts</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Strictly Necessary Scripts */}
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <Shield className="mr-2 h-4 w-4 text-primary" />
                        Strictly Necessary Scripts
                        {config.scripts.strictlyNecessary.filter(s => s.enabled && s.scriptCode.trim()).length > 0 && (
                          <Badge variant="default" className="ml-2">
                            {config.scripts.strictlyNecessary.filter(s => s.enabled && s.scriptCode.trim()).length}
                          </Badge>
                        )}
                      </h4>
                      <div className="space-y-3">
                        {config.scripts.strictlyNecessary.map((script, index) => (
                          <div key={script.id} className="border rounded-lg">
                            <div className="flex items-center justify-between p-3">
                              <div className="flex items-center space-x-3">
                                <SmartScriptInput
                                  value={script.name}
                                  onChange={(value) => {
                                    const newScripts = [...config.scripts.strictlyNecessary]
                                    newScripts[index].name = value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                    }))
                                  }}
                                  category="strictly-necessary"
                                  placeholder="Script name"
                                />
                                {script.scriptCode.trim() && (
                                  <Badge variant={script.enabled ? "default" : "secondary"}>
                                    {script.enabled ? 'Active' : 'Inactive'}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {script.scriptCode.trim() ? (
                                  script.enabled ? (
                                    <div className="flex items-center space-x-1 text-primary text-sm font-medium">
                                      <div className="w-2 h-2 bg-primary rounded-full motion-safe:animate-pulse"></div>
                                      <span>Live</span>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        const newScripts = [...config.scripts.strictlyNecessary]
                                        newScripts[index].enabled = true
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                        }))
                                        toast.success(`"${script.name || 'Script'}" added to generated code!`)
                                      }}
                                    >
                                      Add Script
                                    </Button>
                                  )
                                ) : null}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const newScripts = config.scripts.strictlyNecessary.filter((_, i) => i !== index)
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                    }))
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            {script.scriptCode.trim() && (
                              <div className="px-3 pb-3 space-y-3">
                                <div>
                                  <Label className="text-xs text-muted-foreground mb-1 block">
                                    {script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm') 
                                      ? 'Head Code (Step 1: Paste in <head> section)' 
                                      : 'Script Code'}
                                  </Label>
                                  <textarea
                                    value={script.scriptCode}
                                    onChange={(e) => {
                                      const newScripts = [...config.scripts.strictlyNecessary]
                                      newScripts[index].scriptCode = e.target.value
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                      }))
                                    }}
                                    placeholder="Paste your script code here..."
                                    className="w-full h-20 p-2 text-xs font-mono border rounded resize-none"
                                  />
                                </div>
                                {(script.name.toLowerCase().includes('google tag manager') || 
                                  script.name.toLowerCase().includes('gtm') ||
                                  script.bodyCode) && (
                                  <div>
                                    <Label className="text-xs text-muted-foreground mb-1 block">
                                      {script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                        ? 'Body Code (Step 2: Paste after <body> tag - Required for GTM)'
                                        : 'Body Code (placed after <body> tag) - Optional'}
                                    </Label>
                                    {(script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')) && (
                                      <p className="text-xs text-muted-foreground mb-2 flex items-center">
                                        <Info className="h-3 w-3 mr-1" />
                                        Google Tag Manager needs both Head and Body codes — paste each into the matching tab on your site
                                      </p>
                                    )}
                                    <textarea
                                      value={script.bodyCode || ''}
                                      onChange={(e) => {
                                        const newScripts = [...config.scripts.strictlyNecessary]
                                        newScripts[index].bodyCode = e.target.value
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                        }))
                                      }}
                                      placeholder={script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                        ? 'Paste your GTM noscript code here (starts with <noscript><iframe...)'
                                        : 'Paste your <body> script code here...'}
                                      className="w-full h-20 p-2 text-xs font-mono border rounded resize-none"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                            {!script.scriptCode.trim() && (
                              <div className="px-3 pb-3 space-y-3">
                                <div>
                                  <Label className="text-xs text-muted-foreground mb-1 block">
                                    {script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm') 
                                      ? 'Head Code (Step 1: Paste in <head> section)' 
                                      : 'Script Code'}
                                  </Label>
                                  <textarea
                                    value={script.scriptCode}
                                    onChange={(e) => {
                                      const newScripts = [...config.scripts.strictlyNecessary]
                                      newScripts[index].scriptCode = e.target.value
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                      }))
                                    }}
                                    placeholder={script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                      ? 'Paste your GTM <script> code here...'
                                      : 'Paste your script code here...'}
                                    className="w-full h-20 p-2 text-xs font-mono border rounded resize-none"
                                  />
                                </div>
                                {(script.name.toLowerCase().includes('google tag manager') || 
                                  script.name.toLowerCase().includes('gtm')) && (
                                  <div>
                                    <Label className="text-xs text-muted-foreground mb-1 block">
                                      Body Code (Step 2: Paste after &lt;body&gt; tag - Required for GTM)
                                    </Label>
                                    <p className="text-xs text-muted-foreground mb-2 flex items-center">
                                      <Info className="h-3 w-3 mr-1" />
                                      Google Tag Manager needs both Head and Body codes — paste each into the matching tab on your site
                                    </p>
                                    <textarea
                                      value={script.bodyCode || ''}
                                      onChange={(e) => {
                                        const newScripts = [...config.scripts.strictlyNecessary]
                                        newScripts[index].bodyCode = e.target.value
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, strictlyNecessary: newScripts }
                                        }))
                                      }}
                                      placeholder="Paste your GTM noscript code here (starts with <noscript><iframe...)"
                                      className="w-full h-20 p-2 text-xs font-mono border rounded resize-none"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const newScript = {
                              id: `strict-${Date.now()}`,
                              name: '',
                              category: 'strictly-necessary' as const,
                              scriptCode: '',
                              enabled: true
                            }
                            setConfig(prev => ({
                              ...prev,
                              scripts: {
                                ...prev.scripts,
                                strictlyNecessary: [...prev.scripts.strictlyNecessary, newScript]
                              }
                            }))
                          }}
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add Strictly Necessary Script
                        </Button>
                      </div>
                    </div>

                    {/* Functionality Scripts */}
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <Settings className="mr-2 h-4 w-4 text-primary" />
                        Functionality Scripts
                        {config.scripts.functionality.filter(s => s.enabled && s.scriptCode.trim()).length > 0 && (
                          <Badge variant="default" className="ml-2">
                            {config.scripts.functionality.filter(s => s.enabled && s.scriptCode.trim()).length}
                          </Badge>
                        )}
                      </h4>
                      <div className="space-y-3">
                        {config.scripts.functionality.map((script, index) => (
                          <div key={script.id} className="border rounded-lg">
                            <div className="flex items-center justify-between p-3">
                              <div className="flex items-center space-x-3">
                                <SmartScriptInput
                                  value={script.name}
                                  onChange={(value) => {
                                    const newScripts = [...config.scripts.functionality]
                                    newScripts[index].name = value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, functionality: newScripts }
                                    }))
                                  }}
                                  category="functionality"
                                  placeholder="Script name"
                                />
                                {script.scriptCode.trim() && (
                                  <Badge variant={script.enabled ? "default" : "secondary"}>
                                    {script.enabled ? 'Active' : 'Inactive'}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {script.scriptCode.trim() ? (
                                  script.enabled ? (
                                    <div className="flex items-center space-x-1 text-primary text-sm font-medium">
                                      <div className="w-2 h-2 bg-primary rounded-full motion-safe:animate-pulse"></div>
                                      <span>Live</span>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        const newScripts = [...config.scripts.functionality]
                                        newScripts[index].enabled = true
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, functionality: newScripts }
                                        }))
                                        toast.success(`"${script.name || 'Script'}" added to generated code!`)
                                      }}
                                    >
                                      Add Script
                                    </Button>
                                  )
                                ) : null}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const newScripts = config.scripts.functionality.filter((_, i) => i !== index)
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, functionality: newScripts }
                                    }))
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="px-3 pb-3 space-y-3">
                              {!script.scriptCode.trim() && (
                                <div className="p-3 bg-muted/50 rounded-lg border">
                                  <Label className="text-xs font-medium mb-2 block">💬 What functionality are you adding?</Label>
                                  <Select onValueChange={(templateKey) => {
                                    const template = scriptTemplates[templateKey]
                                    if (template) {
                                      const newScripts = [...config.scripts.functionality]
                                      newScripts[index].name = template.name
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, functionality: newScripts }
                                      }))
                                    }
                                  }}>
                                    <SelectTrigger className="text-xs h-9">
                                      <SelectValue placeholder="Select tool (Intercom, Zendesk, etc.)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {Object.entries(scriptTemplates)
                                        .filter(([_, template]) => template.category === 'functionality')
                                        .map(([key, template]) => (
                                          <SelectItem key={key} value={key} className="text-xs">
                                            {template.name}
                                          </SelectItem>
                                        ))}
                                    </SelectContent>
                                  </Select>
                                  {script.name && scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || ''] && (
                                    <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded text-xs space-y-2">
                                      <p className="font-medium text-primary">
                                        📍 Where to find your {script.name} code:
                                      </p>
                                      <p className="text-muted-foreground">
                                        {scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || '']?.instructions}
                                      </p>
                                      <p className="text-muted-foreground">
                                        Copy the tracking code and paste it in the box below.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                              
                              <div>
                                <Label className="text-xs font-medium mb-2 block">
                                  {script.scriptCode.trim() ? 'Script Code:' : 'Paste your script code here:'}
                                </Label>
                                <textarea
                                  value={script.scriptCode}
                                  onChange={(e) => {
                                    const newScripts = [...config.scripts.functionality]
                                    newScripts[index].scriptCode = e.target.value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, functionality: newScripts }
                                    }))
                                  }}
                                  placeholder={`Paste your ${script.name || 'functionality'} code here...`}
                                  className="w-full h-32 p-3 text-xs font-mono border rounded resize-none focus:ring-2 focus:ring-primary"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const newScript = {
                              id: `func-${Date.now()}`,
                              name: '',
                              category: 'functionality' as const,
                              scriptCode: '',
                              enabled: true
                            }
                            setConfig(prev => ({
                              ...prev,
                              scripts: {
                                ...prev.scripts,
                                functionality: [...prev.scripts.functionality, newScript]
                              }
                            }))
                          }}
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add Functionality Script
                        </Button>
                      </div>
                    </div>

                    {/* Tracking & Performance Scripts */}
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <BarChart3 className="mr-2 h-4 w-4 text-primary" />
                        Tracking & Performance Scripts
                        {config.scripts.trackingPerformance.filter(s => s.enabled && s.scriptCode.trim()).length > 0 && (
                          <Badge variant="default" className="ml-2">
                            {config.scripts.trackingPerformance.filter(s => s.enabled && s.scriptCode.trim()).length}
                          </Badge>
                        )}
                      </h4>
                      <div className="space-y-3">
                        {config.scripts.trackingPerformance.map((script, index) => (
                          <div key={script.id} className="border rounded-lg">
                            <div className="flex items-center justify-between p-3">
                              <div className="flex items-center space-x-3">
                                <SmartScriptInput
                                  value={script.name}
                                  onChange={(value) => {
                                    const newScripts = [...config.scripts.trackingPerformance]
                                    newScripts[index].name = value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                    }))
                                  }}
                                  category="tracking-performance"
                                  placeholder="Script name"
                                />
                                {script.scriptCode.trim() && (
                                  <Badge variant={script.enabled ? "default" : "secondary"}>
                                    {script.enabled ? 'Active' : 'Inactive'}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {script.scriptCode.trim() ? (
                                  script.enabled ? (
                                    <div className="flex items-center space-x-1 text-primary text-sm font-medium">
                                      <div className="w-2 h-2 bg-primary rounded-full motion-safe:animate-pulse"></div>
                                      <span>Live</span>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        const newScripts = [...config.scripts.trackingPerformance]
                                        newScripts[index].enabled = true
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                        }))
                                        toast.success(`"${script.name || 'Script'}" added to generated code!`)
                                      }}
                                    >
                                      Add Script
                                    </Button>
                                  )
                                ) : null}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const newScripts = config.scripts.trackingPerformance.filter((_, i) => i !== index)
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                    }))
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="px-3 pb-3 space-y-3">
                              {!script.scriptCode.trim() && (
                                <div className="p-3 bg-muted/50 rounded-lg border">
                                  <Label className="text-xs font-medium mb-2 block">📊 What are you tracking?</Label>
                                  <Select onValueChange={(templateKey) => {
                                    const template = scriptTemplates[templateKey]
                                    if (template) {
                                      const newScripts = [...config.scripts.trackingPerformance]
                                      newScripts[index].name = template.name
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                      }))
                                    }
                                  }}>
                                    <SelectTrigger className="text-xs h-9">
                                      <SelectValue placeholder="Select tool (Google Analytics, Hotjar, etc.)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {Object.entries(scriptTemplates)
                                        .filter(([_, template]) => template.category === 'tracking-performance')
                                        .map(([key, template]) => (
                                          <SelectItem key={key} value={key} className="text-xs">
                                            {template.name}
                                          </SelectItem>
                                        ))}
                                    </SelectContent>
                                  </Select>
                                  {script.name && scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || ''] && (
                                    <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded text-xs space-y-2">
                                      <p className="font-medium text-primary">
                                        📍 Where to find your {script.name} code:
                                      </p>
                                      <p className="text-muted-foreground">
                                        {scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || '']?.instructions}
                                      </p>
                                      <p className="text-muted-foreground">
                                        Copy the tracking code and paste it in the box below.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                              
                              <div>
                                <Label className="text-xs font-medium mb-2 block">
                                  {script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                    ? 'Head Code (Step 1: Paste in <head> section)'
                                    : (script.scriptCode.trim() ? 'Script Code:' : 'Paste your tracking code here:')}
                                </Label>
                                <textarea
                                  value={script.scriptCode}
                                  onChange={(e) => {
                                    const newScripts = [...config.scripts.trackingPerformance]
                                    newScripts[index].scriptCode = e.target.value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                    }))
                                  }}
                                  placeholder={script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                    ? 'Paste your GTM <script> code here...'
                                    : `Paste your ${script.name || 'tracking'} code here...`}
                                  className="w-full h-32 p-3 text-xs font-mono border rounded resize-none focus:ring-2 focus:ring-primary"
                                />
                              </div>
                              
                              {(script.name.toLowerCase().includes('google tag manager') || 
                                script.name.toLowerCase().includes('gtm') ||
                                script.bodyCode) && (
                                <div>
                                  <Label className="text-xs font-medium mb-2 block">
                                    {script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                      ? 'Body Code (Step 2: Paste after <body> tag - Required for GTM)'
                                      : 'Body Code (placed after <body> tag) - Optional'}
                                  </Label>
                                  {(script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')) && (
                                    <p className="text-xs text-muted-foreground mb-2 flex items-center">
                                      <Info className="h-3 w-3 mr-1" />
                                      Google Tag Manager needs both Head and Body codes — paste each into the matching tab on your site
                                    </p>
                                  )}
                                  <textarea
                                    value={script.bodyCode || ''}
                                    onChange={(e) => {
                                      const newScripts = [...config.scripts.trackingPerformance]
                                      newScripts[index].bodyCode = e.target.value
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, trackingPerformance: newScripts }
                                      }))
                                    }}
                                    placeholder={script.name.toLowerCase().includes('google tag manager') || script.name.toLowerCase().includes('gtm')
                                      ? 'Paste your GTM noscript code here (starts with <noscript><iframe...)'
                                      : 'Paste your <body> script code here...'}
                                    className="w-full h-32 p-3 text-xs font-mono border rounded resize-none focus:ring-2 focus:ring-primary"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const newScript = {
                              id: `tracking-${Date.now()}`,
                              name: '',
                              category: 'tracking-performance' as const,
                              scriptCode: '',
                              enabled: true
                            }
                            setConfig(prev => ({
                              ...prev,
                              scripts: {
                                ...prev.scripts,
                                trackingPerformance: [...prev.scripts.trackingPerformance, newScript]
                              }
                            }))
                          }}
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add Tracking Script
                        </Button>
                      </div>
                    </div>

                    {/* Targeting & Advertising Scripts */}
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <Target className="mr-2 h-4 w-4 text-primary" />
                        Targeting & Advertising Scripts
                        {config.scripts.targetingAdvertising.filter(s => s.enabled && s.scriptCode.trim()).length > 0 && (
                          <Badge variant="default" className="ml-2">
                            {config.scripts.targetingAdvertising.filter(s => s.enabled && s.scriptCode.trim()).length}
                          </Badge>
                        )}
                      </h4>
                      <div className="space-y-3">
                        {config.scripts.targetingAdvertising.map((script, index) => (
                          <div key={script.id} className="border rounded-lg">
                            <div className="flex items-center justify-between p-3">
                              <div className="flex items-center space-x-3">
                                <SmartScriptInput
                                  value={script.name}
                                  onChange={(value) => {
                                    const newScripts = [...config.scripts.targetingAdvertising]
                                    newScripts[index].name = value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, targetingAdvertising: newScripts }
                                    }))
                                  }}
                                  category="targeting-advertising"
                                  placeholder="Script name"
                                />
                                {script.scriptCode.trim() && (
                                  <Badge variant={script.enabled ? "default" : "secondary"}>
                                    {script.enabled ? 'Active' : 'Inactive'}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {script.scriptCode.trim() ? (
                                  script.enabled ? (
                                    <div className="flex items-center space-x-1 text-primary text-sm font-medium">
                                      <div className="w-2 h-2 bg-primary rounded-full motion-safe:animate-pulse"></div>
                                      <span>Live</span>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        const newScripts = [...config.scripts.targetingAdvertising]
                                        newScripts[index].enabled = true
                                        setConfig(prev => ({
                                          ...prev,
                                          scripts: { ...prev.scripts, targetingAdvertising: newScripts }
                                        }))
                                        toast.success(`"${script.name || 'Script'}" added to generated code!`)
                                      }}
                                    >
                                      Add Script
                                    </Button>
                                  )
                                ) : null}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const newScripts = config.scripts.targetingAdvertising.filter((_, i) => i !== index)
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, targetingAdvertising: newScripts }
                                    }))
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="px-3 pb-3 space-y-3">
                              {!script.scriptCode.trim() && (
                                <div className="p-3 bg-muted/50 rounded-lg border">
                                  <Label className="text-xs font-medium mb-2 block">🎯 What are you advertising with?</Label>
                                  <Select onValueChange={(templateKey) => {
                                    const template = scriptTemplates[templateKey]
                                    if (template) {
                                      const newScripts = [...config.scripts.targetingAdvertising]
                                      newScripts[index].name = template.name
                                      setConfig(prev => ({
                                        ...prev,
                                        scripts: { ...prev.scripts, targetingAdvertising: newScripts }
                                      }))
                                    }
                                  }}>
                                    <SelectTrigger className="text-xs h-9">
                                      <SelectValue placeholder="Select tool (Facebook Pixel, Google Ads, etc.)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {Object.entries(scriptTemplates)
                                        .filter(([_, template]) => template.category === 'targeting-advertising')
                                        .map(([key, template]) => (
                                          <SelectItem key={key} value={key} className="text-xs">
                                            {template.name}
                                          </SelectItem>
                                        ))}
                                    </SelectContent>
                                  </Select>
                                  {script.name && scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || ''] && (
                                    <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded text-xs space-y-2">
                                      <p className="font-medium text-primary">
                                        📍 Where to find your {script.name} code:
                                      </p>
                                      <p className="text-muted-foreground">
                                        {scriptTemplates[Object.keys(scriptTemplates).find(k => scriptTemplates[k].name === script.name) || '']?.instructions}
                                      </p>
                                      <p className="text-muted-foreground">
                                        Copy the tracking code and paste it in the box below.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                              
                              <div>
                                <Label className="text-xs font-medium mb-2 block">
                                  {script.scriptCode.trim() ? 'Script Code:' : 'Paste your tracking code here:'}
                                </Label>
                                <textarea
                                  value={script.scriptCode}
                                  onChange={(e) => {
                                    const newScripts = [...config.scripts.targetingAdvertising]
                                    newScripts[index].scriptCode = e.target.value
                                    setConfig(prev => ({
                                      ...prev,
                                      scripts: { ...prev.scripts, targetingAdvertising: newScripts }
                                    }))
                                  }}
                                  placeholder={`Paste your ${script.name || 'advertising'} code here...`}
                                  className="w-full h-32 p-3 text-xs font-mono border rounded resize-none focus:ring-2 focus:ring-primary"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const newScript = {
                              id: `targeting-${Date.now()}`,
                              name: '',
                              category: 'targeting-advertising' as const,
                              scriptCode: '',
                              enabled: true
                            }
                            setConfig(prev => ({
                              ...prev,
                              scripts: {
                                ...prev.scripts,
                                targetingAdvertising: [...prev.scripts.targetingAdvertising, newScript]
                              }
                            }))
                          }}
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add Advertising Script
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Behavior Tab */}
              <TabsContent value="behavior" className="space-y-6" id="behavior-panel" role="tabpanel" aria-labelledby="behavior-tab">
                <Card className="relative">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Banner Behavior</CardTitle>
                      <NewPill />
                    </div>
                    <CardDescription>Configure how the banner behaves and interacts with users</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="auto-show"
                        checked={config.behavior.autoShow}
                        onCheckedChange={(checked) => updateConfig('behavior', { autoShow: checked })}
                      />
                      <Label htmlFor="auto-show">Auto-show banner</Label>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Switch
                        id="dismiss-scroll"
                        checked={config.behavior.dismissOnScroll}
                        onCheckedChange={(checked) => updateConfig('behavior', { dismissOnScroll: checked })}
                      />
                      <Label htmlFor="dismiss-scroll">Dismiss on scroll</Label>
                    </div>

                    <div className="relative p-3 rounded-lg border border-border bg-muted/40">
                      <div className="absolute top-2 right-2">
                        <NewPill />
                      </div>
                      <div className="flex items-center space-x-2 pr-16">
                        <Switch
                          id="show-preferences"
                          checked={config.behavior.showPreferences}
                          onCheckedChange={(checked) => updateConfig('behavior', { showPreferences: checked })}
                        />
                        <Label htmlFor="show-preferences" className="font-medium">
                          Show preferences button
                        </Label>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 ml-6">
                        Enables the advanced preferences modal with cookie category toggles
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="cookie-expiry">Cookie Expiry (days)</Label>
                      <Input
                        id="cookie-expiry"
                        type="number"
                        value={config.behavior.cookieExpiry}
                        onChange={(e) => updateConfig('behavior', { cookieExpiry: parseInt(e.target.value) })}
                        min="1"
                        max="365"
                      />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Performance Tab */}
              <TabsContent value="performance" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <BarChart3 className="mr-2 h-5 w-5" />
                      Performance Optimization
                    </CardTitle>
                    <CardDescription>
                      Optimize your banner's impact on page speed and Core Web Vitals
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="defer-scripts" className="text-sm font-medium">
                            Defer Non-Critical Scripts
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Load analytics and marketing scripts after page load
                          </p>
                        </div>
                        <Switch
                          id="defer-scripts"
                          checked={config.advanced.performance?.deferNonCriticalScripts ?? true}
                          onCheckedChange={(checked) => 
                            updateConfig('advanced', { 
                              performance: { ...(config.advanced.performance || {}), deferNonCriticalScripts: checked }
                            })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="idle-callback" className="text-sm font-medium">
                            Use RequestIdleCallback
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Load scripts during browser idle time for better performance
                          </p>
                        </div>
                        <Switch
                          id="idle-callback"
                          checked={config.advanced.performance?.useRequestIdleCallback ?? true}
                          onCheckedChange={(checked) => 
                            updateConfig('advanced', { 
                              performance: { ...(config.advanced.performance || {}), useRequestIdleCallback: checked }
                            })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="lazy-analytics" className="text-sm font-medium">
                            Lazy Load Analytics
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Delay analytics scripts until user interaction
                          </p>
                        </div>
                        <Switch
                          id="lazy-analytics"
                          checked={config.advanced.performance?.lazyLoadAnalytics ?? true}
                          onCheckedChange={(checked) => 
                            updateConfig('advanced', { 
                              performance: { ...(config.advanced.performance || {}), lazyLoadAnalytics: checked }
                            })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="inline-css" className="text-sm font-medium">
                            Inline Critical CSS
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Prevent render-blocking by inlining banner styles
                          </p>
                        </div>
                        <Switch
                          id="inline-css"
                          checked={config.advanced.performance?.inlineCriticalCSS ?? true}
                          onCheckedChange={(checked) => 
                            updateConfig('advanced', { 
                              performance: { ...(config.advanced.performance || {}), inlineCriticalCSS: checked }
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-muted/40 rounded-lg border border-border">
                      <h4 className="font-medium text-foreground mb-2">Performance Benefits</h4>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• <strong>Faster LCP:</strong> Deferred scripts don't block page rendering</li>
                        <li>• <strong>Better INP:</strong> Scripts load during idle time</li>
                        <li>• <strong>Reduced CLS:</strong> Inline CSS prevents layout shifts</li>
                        <li>• <strong>Improved TTFB:</strong> Non-blocking script loading</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Advanced Tab */}
              <TabsContent value="advanced" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Advanced Settings</CardTitle>
                    <CardDescription>Advanced configuration options</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="google-consent"
                        checked={config.advanced.googleConsentMode}
                        onCheckedChange={(checked) => updateConfig('advanced', { googleConsentMode: checked })}
                      />
                      <Label htmlFor="google-consent">Enable Google Consent Mode v2</Label>
                    </div>

                    {/* Google Analytics 4 Configuration */}
                    <div className="space-y-4 p-4 border border-border rounded-lg bg-muted/40">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-primary" />
                        <h3 className="font-medium text-foreground">Google Analytics 4</h3>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Switch
                          id="ga4-enabled"
                          checked={config.integrations?.googleAnalytics?.enabled ?? false}
                          onCheckedChange={(checked) => updateConfig('integrations', {
                            ...config.integrations,
                            googleAnalytics: {
                              ...config.integrations?.googleAnalytics,
                              enabled: checked,
                              measurementId: config.integrations?.googleAnalytics?.measurementId || '',
                              trackConsentEvents: config.integrations?.googleAnalytics?.trackConsentEvents ?? true,
                              anonymizeIp: config.integrations?.googleAnalytics?.anonymizeIp ?? true
                            }
                          })}
                        />
                        <Label htmlFor="ga4-enabled">Enable GA4 Tracking</Label>
                      </div>

                      {(config.integrations?.googleAnalytics?.enabled ?? false) && (
                        <div className="space-y-3 pl-6">
                          <div>
                            <Label htmlFor="ga4-measurement-id" className="text-sm font-medium">
                              Measurement ID
                            </Label>
                            <Input
                              id="ga4-measurement-id"
                              placeholder="G-XXXXXXXXXX"
                              value={config.integrations?.googleAnalytics?.measurementId ?? ''}
                              onChange={(e) => updateConfig('integrations', {
                                ...config.integrations,
                                googleAnalytics: {
                                  ...config.integrations?.googleAnalytics,
                                  measurementId: e.target.value.toUpperCase()
                                }
                              })}
                              className="font-mono mt-1"
                            />
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Switch
                                id="ga4-track-events"
                                checked={config.integrations?.googleAnalytics?.trackConsentEvents ?? true}
                                onCheckedChange={(checked) => updateConfig('integrations', {
                                  ...config.integrations,
                                  googleAnalytics: {
                                    ...config.integrations?.googleAnalytics,
                                    trackConsentEvents: checked
                                  }
                                })}
                              />
                              <Label htmlFor="ga4-track-events" className="text-sm">
                                Track Consent Events
                              </Label>
                            </div>
                            
                            <div className="flex items-center space-x-2">
                              <Switch
                                id="ga4-track-impressions"
                                checked={config.integrations?.googleAnalytics?.trackImpressions ?? true}
                                onCheckedChange={(checked) => updateConfig('integrations', {
                                  ...config.integrations,
                                  googleAnalytics: {
                                    ...config.integrations?.googleAnalytics,
                                    trackImpressions: checked
                                  }
                                })}
                              />
                              <Label htmlFor="ga4-track-impressions" className="text-sm">
                                Track Banner Impressions
                              </Label>
                            </div>
                            
                            <div className="flex items-center space-x-2">
                              <Switch
                                id="ga4-anonymize-ip"
                                checked={config.integrations?.googleAnalytics?.anonymizeIp ?? true}
                                onCheckedChange={(checked) => updateConfig('integrations', {
                                  ...config.integrations,
                                  googleAnalytics: {
                                    ...config.integrations?.googleAnalytics,
                                    anonymizeIp: checked
                                  }
                                })}
                              />
                              <Label htmlFor="ga4-anonymize-ip" className="text-sm">
                                Anonymize IP Addresses
                              </Label>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="custom-css">Custom CSS</Label>
                      <textarea
                        id="custom-css"
                        className="w-full h-32 p-3 border rounded-md font-mono text-sm"
                        value={config.advanced.customCSS}
                        onChange={(e) => updateConfig('advanced', { customCSS: e.target.value })}
                        placeholder="/* Custom CSS styles */"
                      />
                    </div>

                    <div>
                      <Label htmlFor="custom-js">Custom JavaScript</Label>
                      <textarea
                        id="custom-js"
                        className="w-full h-32 p-3 border rounded-md font-mono text-sm"
                        value={config.advanced.customJS}
                        onChange={(e) => updateConfig('advanced', { customJS: e.target.value })}
                        placeholder="// Custom JavaScript code"
                      />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Analytics Tab */}
              <TabsContent value="analytics" className="space-y-6" id="analytics-panel" role="tabpanel" aria-labelledby="analytics-tab">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <BarChart3 className="mr-2 h-5 w-5" />
                      Analytics Configuration
                    </CardTitle>
                    <CardDescription>
                      View and verify your Google Analytics 4 integration settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* GA4 Status */}
                    <div className={`p-4 rounded-lg border ${config.integrations?.googleAnalytics?.measurementId ? 'bg-primary/5 border-primary/20' : 'bg-muted/40 border-border'}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-3 h-3 rounded-full ${config.integrations?.googleAnalytics?.measurementId ? 'bg-primary' : 'bg-muted-foreground/50'}`}></div>
                          <div>
                            <h3 className="font-medium text-foreground">Google Analytics 4</h3>
                            <p className="text-sm text-muted-foreground">
                              {config.integrations?.googleAnalytics?.measurementId 
                                ? '✅ Configured and ready' 
                                : '⚠️ Add your Measurement ID below'}
                            </p>
                          </div>
                        </div>
                        <Badge variant={config.integrations?.googleAnalytics?.measurementId ? 'default' : 'secondary'}>
                          {config.integrations?.googleAnalytics?.measurementId ? 'Configured' : 'Not Set'}
                        </Badge>
                      </div>
                    </div>

                    {/* GA4 Configuration Input */}
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="ga4-measurement-id" className="text-sm font-medium">
                          Measurement ID
                        </Label>
                        <div className="flex items-center space-x-2 mt-1">
                          <Input
                            id="ga4-measurement-id"
                            placeholder="G-XXXXXXXXXX"
                            value={config.integrations?.googleAnalytics?.measurementId || ''}
                            onChange={(e) => updateConfig('integrations', {
                              ...config.integrations,
                              googleAnalytics: {
                                ...config.integrations?.googleAnalytics,
                                enabled: e.target.value.trim().length > 0,
                                measurementId: e.target.value.toUpperCase(),
                                trackConsentEvents: config.integrations?.googleAnalytics?.trackConsentEvents ?? true,
                                anonymizeIp: config.integrations?.googleAnalytics?.anonymizeIp ?? true
                              }
                            })}
                            className="font-mono"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const measurementId = config.integrations?.googleAnalytics?.measurementId || ''
                              if (measurementId) {
                                navigator.clipboard.writeText(measurementId)
                                toast.success('Measurement ID copied to clipboard!')
                              } else {
                                toast.error('No Measurement ID to copy')
                              }
                            }}
                            disabled={!config.integrations?.googleAnalytics?.measurementId}
                          >
                            <Code className="h-4 w-4 mr-1" />
                            Copy
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Enter your Google Analytics 4 Measurement ID (starts with G-)
                        </p>
                      </div>

                      {/* Advanced Settings */}
                      <div className="space-y-3">
                        <Label className="text-sm font-medium">Advanced Settings</Label>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex items-center space-x-2">
                            <Switch
                              id="ga4-track-events"
                              checked={config.integrations?.googleAnalytics?.trackConsentEvents ?? true}
                              onCheckedChange={(checked) => updateConfig('integrations', {
                                ...config.integrations,
                                googleAnalytics: {
                                  ...config.integrations?.googleAnalytics,
                                  enabled: config.integrations?.googleAnalytics?.enabled ?? false,
                                  measurementId: config.integrations?.googleAnalytics?.measurementId || '',
                                  trackConsentEvents: checked,
                                  trackImpressions: config.integrations?.googleAnalytics?.trackImpressions ?? true,
                                  anonymizeIp: config.integrations?.googleAnalytics?.anonymizeIp ?? true
                                }
                              })}
                            />
                            <Label htmlFor="ga4-track-events" className="text-sm">
                              Track Consent Events
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Switch
                              id="ga4-track-impressions-2"
                              checked={config.integrations?.googleAnalytics?.trackImpressions ?? true}
                              onCheckedChange={(checked) => updateConfig('integrations', {
                                ...config.integrations,
                                googleAnalytics: {
                                  ...config.integrations?.googleAnalytics,
                                  enabled: config.integrations?.googleAnalytics?.enabled ?? false,
                                  measurementId: config.integrations?.googleAnalytics?.measurementId || '',
                                  trackConsentEvents: config.integrations?.googleAnalytics?.trackConsentEvents ?? true,
                                  trackImpressions: checked,
                                  anonymizeIp: config.integrations?.googleAnalytics?.anonymizeIp ?? true
                                }
                              })}
                            />
                            <Label htmlFor="ga4-track-impressions-2" className="text-sm">
                              Track Banner Impressions
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Switch
                              id="ga4-anonymize-ip"
                              checked={config.integrations?.googleAnalytics?.anonymizeIp ?? true}
                              onCheckedChange={(checked) => updateConfig('integrations', {
                                ...config.integrations,
                                googleAnalytics: {
                                  ...config.integrations?.googleAnalytics,
                                  enabled: config.integrations?.googleAnalytics?.enabled ?? false,
                                  measurementId: config.integrations?.googleAnalytics?.measurementId || '',
                                  trackConsentEvents: config.integrations?.googleAnalytics?.trackConsentEvents ?? true,
                                  trackImpressions: config.integrations?.googleAnalytics?.trackImpressions ?? true,
                                  anonymizeIp: checked
                                }
                              })}
                            />
                            <Label htmlFor="ga4-anonymize-ip" className="text-sm">
                              Anonymize IP Addresses
                            </Label>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Generated Code Preview */}
                    <div>
                      <Label className="text-sm font-medium mb-2 block">Generated Code Preview</Label>
                      <CodeBlock language="html" showLineNumbers={false} showCopyButton={false}>{generatedPreviewCode}</CodeBlock>
                    </div>

                    {/* Actions */}
                    <div className="pt-4 border-t">
                      <div className="text-sm text-muted-foreground">
                        {config.integrations?.googleAnalytics?.measurementId 
                          ? 'Your GA4 integration is configured and will track consent events.' 
                          : 'Enter your GA4 Measurement ID above to enable tracking.'}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Code Tab - Blocked */}
              <TabsContent value="code" className="space-y-6" id="code-panel" role="tabpanel" aria-labelledby="code-tab">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">Example</span>
                    <span className="text-xs text-muted-foreground">Your real code appears after you create a free account.</span>
                  </div>
                  <CodeBlock language="html" showLineNumbers={false} showCopyButton={false} windowChrome className="shadow-sm">
                    {`<script src="${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/v1/banner.js?id=YOUR_USER_ID"></script>`}
                  </CodeBlock>
                </div>
                {showSignupPrompt ? (
                  <Card id="signup-prompt" className="border border-primary/30">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Gift className="mr-2 h-5 w-5 text-primary" />
                        Almost done! Create a free account
                      </CardTitle>
                      <CardDescription>
                        Create a free account to get the installation code for your cookie banner.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 text-center">
                      <Link href={`/auth/signup?callbackUrl=${encodeURIComponent(signupCallbackUrl)}`}>
                        <Button size="lg" className="w-full sm:w-auto">
                          Create Free Account
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="border border-dashed">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <ArrowRight className="mr-2 h-5 w-5 text-muted-foreground" />
                        Almost done! Create a free account
                      </CardTitle>
                      <CardDescription>
                        Create a free account to access your cookie banner installation code.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 text-center">
                      <Button onClick={handleGetCode} size="lg">
                        <Gift className="mr-2 h-4 w-4" />
                        Get Your Free Code
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
              </Tabs>
            </div>

            {/* Live Preview Area */}
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center text-sm font-medium text-foreground">
                    <Eye className="mr-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Live Preview
                  </h3>
                  {config.behavior.showPreferences && <NewPill />}
                </div>
                {config.behavior.showPreferences && (
                  <p className="mb-3 text-sm text-muted-foreground">
                    Try clicking the "Preferences" button to see the new modal!
                  </p>
                )}
                <div className="theme-light overflow-hidden rounded-2xl border border-border bg-white text-foreground shadow-md">
                  <div className="flex h-10 items-center gap-2 border-b border-border bg-muted px-4">
                    <span className="h-3 w-3 rounded-full bg-[#ff5f57]" aria-hidden="true" />
                    <span className="h-3 w-3 rounded-full bg-[#febc2e]" aria-hidden="true" />
                    <span className="h-3 w-3 rounded-full bg-[#28c840]" aria-hidden="true" />
                    <span className="mx-auto min-w-0 max-w-[60%] truncate rounded-md bg-background px-3 py-0.5 font-mono text-xs text-muted-foreground">
                      {siteHost(brandImportUrl)}
                    </span>
                    <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      Example
                    </span>
                  </div>
                  <div className="p-4">
                    <PreviewMemo config={deferredConfig} />
                  </div>
                </div>
              </div>
            </div>
          </div>

      </div>
    </section>
  )
}
