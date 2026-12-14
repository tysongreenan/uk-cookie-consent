import type { BannerConfig } from '@/types'
import { DEFAULT_A11Y_CONFIG, withA11yDefaults } from './config'

/**
 * Banner config used to show the Accessibility Menu on cookie-banner.ca's own
 * marketing pages (homepage preview, /features/accessibility-widget live demo).
 * Teal is the site's only accent. Not a customer banner; nothing is saved.
 */
export const A11Y_DEMO_BANNER = {
  colors: { background: '#ffffff', text: '#17181c', button: '#0E768C', buttonText: '#ffffff', link: '#0E768C' },
  language: 'en',
  accessibility: withA11yDefaults({
    enabled: true,
    // Lifted 44px so it clears the site banner's "Cookie consent by" badge in the bottom-right corner.
    trigger: { ...DEFAULT_A11Y_CONFIG.trigger, position: 'bottom-right', offset: { x: 20, y: 44 }, shape: 'circle', size: 'large' },
    panel: { theme: 'light', language: 'en' },
  }),
} as unknown as BannerConfig
