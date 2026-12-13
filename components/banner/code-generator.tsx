'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/ui/code-block'
import { cn } from '@/lib/utils'
import { Copy, Download, RefreshCw, AlertTriangle, X, Check, ChevronDown } from 'lucide-react'
import { PlatformInstructions } from '@/components/banner/platform-instructions'
import { toast } from 'react-hot-toast'
import { BannerConfig } from '@/types'
import {
  generateBannerHTML,
  generateBannerCSS,
  generateBannerJS,
  generateConsentInitScript
} from '@/lib/banner-generator'
import { GENERATOR_VERSION, getLatestUpdate } from '@/lib/banner-version'
import { shouldShowGeneratorUpdateNotice } from '@/lib/banner-migration'
import { captureEvent, captureException } from '@/lib/analytics'
import { copyToClipboard as copyText } from '@/lib/utils'
import { hostedInstallSnippet, a11yInstallSnippet } from '@/lib/install-snippet'
import { A11Y_OWNER_DISCLAIMER_SHORT, generateA11yHeadTag, resolveA11yRuntimeConfig } from '@/lib/accessibility'
import { canAccessFeatureWithFreeze } from '@/lib/plan-restrictions'
import type { PlanTier } from '@/types'
import { persistThenCopySnippet } from '@/lib/banner-copy-persist'
import { BannerPersistError } from '@/lib/banner-persist-request'
import { copyHostedSnippet } from '@/components/banner/install-help-dialog'

type CopyStatus = 'idle' | 'copied' | 'failed'

// macOS-style code window with a copy button that runs the builder's own copy flow
// (save the banner first, then copy), so the button never copies an unsaved placeholder.
function SnippetWindow({
  code,
  language,
  status,
  onCopy,
  hint,
  maxHeightClass,
}: {
  code: string
  language: string
  status: CopyStatus
  onCopy: () => void
  hint: string
  maxHeightClass?: string
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-muted/40 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="mr-1 flex gap-1.5" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </span>
          <span className="truncate text-xs text-muted-foreground">{hint}</span>
        </div>
        <div className="relative flex flex-none items-center">
          <span
            role="status"
            className={cn(
              'pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-md border border-border bg-background px-2 py-0.5 text-xs text-foreground shadow-sm transition-opacity duration-150 motion-reduce:transition-none',
              status === 'idle' ? 'opacity-0' : 'opacity-100',
            )}
          >
            {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : ''}
          </span>
          <button
            type="button"
            onClick={onCopy}
            aria-label="Copy install snippet"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-[background-color,color,box-shadow,transform] duration-150 hover:bg-background hover:text-foreground hover:shadow-sm active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            {status === 'copied' ? (
              <Check className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      <div className={cn('overflow-y-auto', maxHeightClass)}>
        <CodeBlock
          language={language}
          showHeader={false}
          showLineNumbers={false}
          className="rounded-none border-0 bg-transparent"
        >
          {code}
        </CodeBlock>
      </div>
    </div>
  )
}

interface CodeGeneratorProps {
  config: BannerConfig
  bannerId?: string
  planTier?: string
  detectedCmpVendor?: string
  /** Persist an unsaved banner before copying a hosted snippet. */
  onEnsureSaved?: () => Promise<string | null>
}

export function CodeGenerator({ config, bannerId, planTier, detectedCmpVendor, onEnsureSaved }: CodeGeneratorProps) {
  const showBranding = !planTier || planTier === 'free'
  const [activeTab, setActiveTab] = useState<'head' | 'body' | 'hosted'>('hosted')
  const [isGenerating, setIsGenerating] = useState(false)
  const [showUpdateNotice, setShowUpdateNotice] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const copyStatus: CopyStatus = copied ? 'copied' : copyFailed ? 'failed' : 'idle'
  const [copiedA11y, setCopiedA11y] = useState(false)
  const [showManualCode, setShowManualCode] = useState(false)
  const [showSwitchChecklist, setShowSwitchChecklist] = useState(true)
  const [manualTab, setManualTab] = useState<'head' | 'body'>('head')

  useEffect(() => {
    const dismissedVersion = localStorage.getItem('banner_update_dismissed_version')
    const dismissed = Boolean(
      dismissedVersion && parseInt(dismissedVersion, 10) >= GENERATOR_VERSION,
    )
    setShowUpdateNotice(
      shouldShowGeneratorUpdateNotice({ bannerId, config }) && !dismissed,
    )
  }, [bannerId, config])

  useEffect(() => {
    if (bannerId) {
      setActiveTab('hosted')
    }
  }, [bannerId])

  const dismissUpdateNotice = () => {
    localStorage.setItem('banner_update_dismissed_version', String(GENERATOR_VERSION))
    setShowUpdateNotice(false)
  }

  const regenerateCode = async () => {
    setIsGenerating(true)
    await new Promise(resolve => setTimeout(resolve, 500))
    setIsGenerating(false)
    dismissUpdateNotice()
    toast.success('Code regenerated successfully!')
  }

  // Accessibility Menu for copy-paste installs: same plan rules the hosted
  // script applies server-side (all tiers get the menu; customization is Pro).
  const generateA11yHeadCode = () => {
    if (!config.accessibility?.enabled) return ''
    const tier = (planTier || 'free') as PlanTier
    if (!canAccessFeatureWithFreeze(tier, 'hasAccessibilityMenu')) return ''
    const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca').replace(/\/$/, '')
    const runtime = resolveA11yRuntimeConfig(config, {
      customization: canAccessFeatureWithFreeze(tier, 'hasAccessibilityCustomization'),
      baseUrl,
    })
    if (!runtime) return ''
    return `

<!-- Accessibility Menu (visitor display adjustments; does not make the site WCAG/AODA/ADA compliant) -->
${generateA11yHeadTag(runtime, { baseUrl })}`
  }

  const generateHeadCode = () => {
    return `<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->
<!-- 🍁 Cookie Consent Banner - HEAD CODE (cookie-banner.ca)      🍁 -->
<!-- 🍁 Place this code in your <head> section                    🍁 -->
<!-- 🍁 IMPORTANT: Consent script MUST be first to block trackers 🍁 -->
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->

${generateConsentInitScript()}

<style>
${generateBannerCSS(config)}
</style>

<script>
${generateBannerJS(config)}
</script>${generateA11yHeadCode()}
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->
<!-- 🍁 End HEAD CODE - Powered by cookie-banner.ca               🍁 -->
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->`
  }

  const generateBodyCode = () => {
    const bodyScripts: string[] = []
    const allScriptCategories = [
      ...config.scripts.strictlyNecessary,
      ...config.scripts.functionality,
      ...config.scripts.trackingPerformance,
      ...config.scripts.targetingAdvertising
    ]
    allScriptCategories.forEach((script) => {
      if (script.bodyCode && script.bodyCode.trim()) {
        bodyScripts.push(`\n<!-- ${script.name} (Body Code) -->\n${script.bodyCode.trim()}`)
      }
    })
    const bodyScriptsHTML = bodyScripts.length > 0 ? '\n\n' + bodyScripts.join('\n') : ''

    return `<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->
<!-- 🍁 Cookie Consent Banner - BODY CODE (cookie-banner.ca)      🍁 -->
<!-- 🍁 Place this code just before closing </body> tag          🍁 -->
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->${bodyScriptsHTML}

${generateBannerHTML(config, { showBranding })}
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->
<!-- 🍁 End BODY CODE - Powered by cookie-banner.ca               🍁 -->
<!-- 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 -->`
  }

  const generateHostedScript = () => {
    if (!bannerId) {
      return '<!-- Copy saves this banner, then copies your one-line hosted script -->'
    }
    return hostedInstallSnippet(bannerId, { showBranding })
  }

  const getCode = () => {
    switch (activeTab) {
      case 'head': return generateHeadCode()
      case 'body': return generateBodyCode()
      case 'hosted': return generateHostedScript()
      default: return generateHeadCode()
    }
  }

  const copyCode = async (code?: string, snippetType?: 'head' | 'body' | 'hosted') => {
    const type = snippetType ?? activeTab
    try {
      if (onEnsureSaved && (type === 'hosted' || !bannerId)) {
        let showedHelp = false
        const { persisted, bannerId: savedId } = await persistThenCopySnippet({
          bannerId,
          persist: onEnsureSaved,
          copy: async (idPromise) => {
            await copyText(() => idPromise.then((id) => hostedInstallSnippet(id, { showBranding })))
            const id = await idPromise
            const result = await copyHostedSnippet({
              snippet: hostedInstallSnippet(id, { showBranding }),
              bannerId: id,
              source: 'builder_code_tab',
              planTier,
              alreadyCopied: true,
            })
            showedHelp = result.showedHelp
          },
        })
        setCopied(true)
        if (!showedHelp) {
          toast.success(
            persisted
              ? 'Banner saved. Install snippet copied — this snippet is live.'
              : 'Copied to clipboard!',
          )
        }
        setTimeout(() => setCopied(false), 3000)
        return savedId
      }

      const text = code ?? getCode()
      if (type === 'hosted' && bannerId) {
        const { showedHelp } = await copyHostedSnippet({
          snippet: text,
          bannerId,
          source: 'builder_code_tab',
          planTier,
        })
        setCopied(true)
        if (!showedHelp) {
          toast.success('Copied to clipboard!')
        }
        setTimeout(() => setCopied(false), 3000)
        return
      }
      await copyText(text)
      setCopied(true)
      toast.success('Copied to clipboard!')
      captureEvent('install_snippet_copied', {
        banner_id: bannerId || null,
        snippet_type: type,
        plan_tier: planTier || 'free',
        source: 'builder_code_tab',
      })
      setTimeout(() => setCopied(false), 3000)
    } catch (err) {
      setCopyFailed(true)
      setTimeout(() => setCopyFailed(false), 2000)
      const persistError = err instanceof BannerPersistError
      if (!persistError || !err.upgradeRequired) {
        captureException(err, { context: 'install_snippet_copy' })
      }
      toast.error(
        persistError
          ? err.message
          : bannerId
            ? 'Failed to copy code'
            : 'Save the banner so the snippet is real, then copy again.',
      )
    }
  }

  const a11yOn = Boolean(config.accessibility?.enabled)

  const copyA11ySnippet = async () => {
    try {
      if (!onEnsureSaved && !bannerId) {
        toast.error('Save the banner so the snippet is real, then copy again.')
        return
      }
      const { persisted } = await persistThenCopySnippet({
        bannerId,
        persist: onEnsureSaved || (async () => bannerId || null),
        copy: async (idPromise) => {
          await copyText(() => idPromise.then((id) => a11yInstallSnippet(id)))
        },
      })
      setCopiedA11y(true)
      toast.success(persisted ? 'Banner saved. Menu-only snippet copied.' : 'Copied to clipboard!')
      captureEvent('install_snippet_copied', {
        banner_id: bannerId || null,
        snippet_type: 'a11y',
        plan_tier: planTier || 'free',
        source: 'builder_code_tab',
      })
      setTimeout(() => setCopiedA11y(false), 3000)
    } catch (err) {
      captureException(err, { context: 'a11y_install_snippet_copy' })
      toast.error(
        bannerId
          ? 'Failed to copy code'
          : 'Save the banner so the snippet is real, then copy again.',
      )
    }
  }

  const downloadCode = () => {
    const code = getCode()
    const filename = `cookie-banner-${activeTab}.html`
    const blob = new Blob([code], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(`Downloaded ${filename}`)
  }

  const latestUpdate = getLatestUpdate()

  // Hosted script view (recommended default — Head + Body is Advanced)
  if (activeTab === 'hosted') {
    return (
      <div className="space-y-4">
        {/* Update notice */}
        {showUpdateNotice && (
          <div className="relative rounded-lg border border-border bg-card p-4 shadow-sm">
            <button onClick={dismissUpdateNotice} type="button" className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="text-sm font-medium text-foreground">Banner update available: {latestUpdate.title}</p>
                <p className="text-xs text-muted-foreground mt-1">Hosted script users get updates automatically. No action needed.</p>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <p className="mb-2 text-sm font-medium text-foreground">Install with one line of code</p>
          <p className="text-sm text-muted-foreground">
            {bannerId
              ? <>Copy the script tag below and paste it in your website's <code className="bg-muted px-1 rounded text-foreground">&lt;head&gt;</code> section. Your banner will appear automatically and stay up to date.</>
              : <>Copy saves this banner, then copies a one-line script. Paste that in your website's <code className="bg-muted px-1 rounded text-foreground">&lt;head&gt;</code> section.</>}
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Consent is stored on your root domain by default, so www and other subdomains share one choice. You do not need extra GTM options.
          </p>
          {a11yOn && (
            <p className="text-sm text-muted-foreground mt-2">
              This same line also delivers your Accessibility Menu — nothing extra to install.{' '}
              {A11Y_OWNER_DISCLAIMER_SHORT}
            </p>
          )}
        </div>

        {/* Code block */}
        <SnippetWindow
          code={getCode()}
          language="html"
          status={copyStatus}
          onCopy={() => copyCode()}
          hint="Paste this in your <head> section"
        />

        {/* Big copy button */}
        <Button onClick={() => copyCode()} className="w-full h-11" size="default">
          {copied ? (
            <><Check className="mr-2 h-4 w-4" /> Copied!</>
          ) : (
            <><Copy className="mr-2 h-4 w-4" /> Copy Script Tag</>
          )}
        </Button>

        {a11yOn && (
          <div className="rounded-lg border p-4 space-y-2">
            <p className="text-sm font-medium">Keeping a different cookie banner? Add just the menu.</p>
            <p className="text-sm text-muted-foreground">
              One line in your <code className="bg-muted px-1 rounded">&lt;head&gt;</code>. It only loads the
              Accessibility Menu — no cookie banner, no consent logic — and follows the Accessibility step.{' '}
              {A11Y_OWNER_DISCLAIMER_SHORT}
            </p>
            <CodeBlock language="html" showHeader={false} showLineNumbers={false}>
              {a11yInstallSnippet(bannerId || 'YOUR-BANNER-ID')}
            </CodeBlock>
            <Button type="button" size="sm" variant="outline" onClick={copyA11ySnippet}>
              {copiedA11y ? (
                <><Check className="mr-1 h-3.5 w-3.5" /> Copied</>
              ) : (
                <><Copy className="mr-1 h-3.5 w-3.5" /> {bannerId ? 'Copy menu-only snippet' : 'Save & copy menu-only snippet'}</>
              )}
            </Button>
          </div>
        )}

        {/* Platform-specific instructions */}
        <PlatformInstructions />

        {/* What's Next? */}
        <div className="p-4 bg-muted/50 border rounded-lg">
          <p className="text-sm font-medium mb-3">What's Next?</p>
          <ol className="text-sm text-muted-foreground space-y-2 ml-4 list-decimal">
            <li className="flex items-start gap-2"><span>Paste the code on your website using the instructions above</span></li>
            <li className="flex items-start gap-2"><span>Visit your site to verify the banner appears</span></li>
            <li className="flex items-start gap-2"><span>Come back here anytime to customize — changes go live automatically</span></li>
          </ol>
        </div>

        <div className="rounded-lg border border-border bg-card shadow-sm">
          <button
            type="button"
            aria-expanded={showSwitchChecklist}
            onClick={() => setShowSwitchChecklist(!showSwitchChecklist)}
            className="flex w-full items-center gap-2 rounded-lg p-4 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${showSwitchChecklist ? 'rotate-180' : ''}`} />
            Switch from your old banner
          </button>
          {showSwitchChecklist && (
            <div className="space-y-3 border-t p-4">
              {detectedCmpVendor && detectedCmpVendor !== 'UK Cookie Consent' && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  We detected {detectedCmpVendor}. Disable that script or plugin before publishing this one.
                </div>
              )}
              {detectedCmpVendor === 'UK Cookie Consent' && (
                <div className="rounded-md border bg-muted/50 p-3 text-sm text-muted-foreground">
                  This site already appears to use cookie-banner.ca. Use this code if you are replacing the installed banner ID.
                </div>
              )}
              <ol className="space-y-2 text-sm text-muted-foreground list-decimal ml-4">
                <li>Remove or disable the old CMP script/plugin.</li>
                <li>Remove duplicate manual tracker snippets from your site if those scripts were imported into this banner.</li>
                <li>Paste the cookie-banner.ca hosted script in your <code className="bg-muted px-1 rounded">&lt;head&gt;</code>.</li>
                <li>Clear your site, CDN, and page-builder cache.</li>
                <li>Open a private browser window and verify the banner appears.</li>
                <li>Run the cookie scanner again to confirm only cookie-banner.ca is detected.</li>
              </ol>
            </div>
          )}
        </div>

        {/* Explanation */}
        <p className="text-xs text-muted-foreground text-center">
          This script loads your cookie banner from our servers. When you update your banner in the builder and save, the changes go live automatically — no code changes needed on your website.
        </p>

        {/* Collapsible manual code section */}
        <div className="border-t pt-4">
          <button
            type="button"
            aria-expanded={showManualCode}
            onClick={() => setShowManualCode(!showManualCode)}
            className="flex w-full items-center gap-2 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${showManualCode ? 'rotate-180' : ''}`} />
            Advanced: Manual Installation (Head + Body Code)
          </button>
          {showManualCode && (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                Only use this method if you cannot add external scripts to your site. You will need to re-copy both code blocks whenever you make changes.
              </p>
              <div className="flex space-x-1 bg-muted p-1 rounded-lg">
                <button
                  type="button"
                  aria-pressed={manualTab === 'head'}
                  onClick={() => setManualTab('head')}
                  className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-[background-color,color,box-shadow,transform] duration-150 motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    manualTab === 'head' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Head Code
                </button>
                <button
                  type="button"
                  aria-pressed={manualTab === 'body'}
                  onClick={() => setManualTab('body')}
                  className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-[background-color,color,box-shadow,transform] duration-150 motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    manualTab === 'body' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Body Code
                </button>
              </div>
              <div className="mt-3">
                <SnippetWindow
                  code={manualTab === 'head' ? generateHeadCode() : generateBodyCode()}
                  language="code"
                  status={copyStatus}
                  onCopy={() => copyCode(manualTab === 'head' ? generateHeadCode() : generateBodyCode(), manualTab)}
                  hint={manualTab === 'head' ? 'Paste this in your <head> section' : 'Paste this before closing </body> tag'}
                  maxHeightClass="max-h-72"
                />
              </div>
              <Button
                onClick={() => copyCode(manualTab === 'head' ? generateHeadCode() : generateBodyCode(), manualTab)}
                size="sm"
                variant="outline"
                className="mt-2"
              >
                <Copy className="mr-2 h-3.5 w-3.5" />
                Copy {manualTab === 'head' ? 'Head' : 'Body'} Code
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Head/Body code view (manual installation or no bannerId)
  return (
    <div className="space-y-4">
      {!bannerId && (
        <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <p className="text-sm font-medium text-foreground">
            {onEnsureSaved ? 'Copy will save this banner first' : 'Save the banner to get a one-line install snippet'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {onEnsureSaved
              ? 'The hosted script tag only works after the banner exists. Copy Code saves it, then copies a real snippet.'
              : 'Use Save Draft in the header. Then copy the hosted script tag — no head + body paste required.'}
          </p>
        </div>
      )}
      {/* Update notification for copy-paste users */}
      {showUpdateNotice && (
        <div className="relative rounded-lg border border-border bg-card p-4 shadow-sm">
          <button onClick={dismissUpdateNotice} type="button" className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-3 pr-6">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Banner update available: {latestUpdate.title}</p>
              <ul className="text-sm text-muted-foreground mt-1.5 space-y-0.5 list-disc ml-4">
                {latestUpdate.changes.map((change, i) => (
                  <li key={i}>{change}</li>
                ))}
              </ul>
              <div className="flex items-center gap-3 mt-3">
                <Button onClick={regenerateCode} size="sm" variant="outline" disabled={isGenerating}>
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  Re-copy code to update
                </Button>
                {bannerId && (
                  <span className="text-xs text-muted-foreground">
                    Or switch to <button onClick={() => setActiveTab('hosted')} className="rounded-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Hosted Script</button> for automatic updates
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <p className="mb-2 text-sm font-medium text-foreground">Manual Installation:</p>
        <ol className="text-sm text-muted-foreground space-y-1 ml-4 list-decimal">
          <li><strong>Copy "Head Code"</strong> and paste it in your <code>&lt;head&gt;</code> section</li>
          <li><strong>Copy "Body Code"</strong> and paste it just before the closing <code>&lt;/body&gt;</code> tag</li>
          <li><strong>Save and refresh</strong> your website to see the banner</li>
        </ol>
        {bannerId && (
          <p className="text-xs text-muted-foreground mt-2">
            Want easier installation? <button onClick={() => setActiveTab('hosted')} className="rounded-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Switch to Hosted Script</button> — one line of code, automatic updates.
          </p>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-1 bg-muted p-1 rounded-lg overflow-x-auto">
        {[
          { id: 'head', label: 'Head Code' },
          { id: 'body', label: 'Body Code' },
          ...(bannerId ? [{ id: 'hosted', label: 'Hosted Script' }] : [])
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id as 'head' | 'body' | 'hosted')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-md transition-[background-color,color,box-shadow,transform] duration-150 motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            {tab.id === 'hosted' && <span className="ml-1.5 rounded-full border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">Recommended</span>}
          </button>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2">
        <Button onClick={() => copyCode()} size="sm" className="flex-[2]">
          {copied ? <><Check className="mr-2 h-4 w-4" /> Copied!</> : <><Copy className="mr-2 h-4 w-4" /> Copy Code</>}
        </Button>
        <Button onClick={regenerateCode} variant="outline" size="sm" disabled={isGenerating} className="flex-1">
          <RefreshCw className={`mr-2 h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
          {isGenerating ? 'Generating...' : 'Regenerate'}
        </Button>
        <Button onClick={downloadCode} variant="outline" size="sm" className="flex-1">
          <Download className="mr-2 h-4 w-4" />
          Download
        </Button>
      </div>

      {/* Code Display */}
      <SnippetWindow
        code={getCode()}
        language="code"
        status={copyStatus}
        onCopy={() => copyCode()}
        hint={
          activeTab === 'head' ? 'Paste this code in your <head> section' :
          activeTab === 'body' ? 'Paste this code before closing </body> tag' :
          'Paste this single line in your <head> section'
        }
        maxHeightClass="max-h-96"
      />

      {/* Platform-specific instructions */}
      <PlatformInstructions />

      {/* What's Next? */}
      <div className="p-4 bg-muted/50 border rounded-lg">
        <p className="text-sm font-medium mb-3">What's Next?</p>
        <ol className="text-sm text-muted-foreground space-y-2 ml-4 list-decimal">
          <li>Paste both Head and Body code on your website</li>
          <li>Visit your site to verify the banner appears</li>
          <li>Come back here to customize your banner anytime</li>
        </ol>
      </div>
    </div>
  )
}
