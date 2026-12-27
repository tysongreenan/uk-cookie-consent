---
title: "What the cookie_consent_default and cookie_consent_update events do"
description: "The two events your banner sends to Google Tag Manager, what each one means, and which one to use for your triggers."
category: using-your-banner
section: Google Tag Manager
order: 1
updated: 2026-12-03
keywords: "gtm, google tag manager, datalayer, data layer, cookie_consent_default, cookie_consent_update, consent mode, trigger, custom event, preview"
popular: false
---

If you open GTM Preview on your site, you'll see two events from your banner: `cookie_consent_default` and `cookie_consent_update`. You don't need to set either of them up.

[![GTM Preview event list: cookie_consent_default is info only, cookie_consent_update carries the visitor's choice and is the one to use for triggers](/images/help/gtm-preview-consent-events.webp)](/images/help/gtm-preview-consent-events.webp)

_Tap the image to see it full size._

**Short version:** ignore `cookie_consent_default`. Build your triggers on `cookie_consent_update`.

## cookie_consent_default

This event is for information only. **It doesn't change consent and doesn't affect any of your tags.**

On every page load, before anything else runs, your banner sets the Google Consent Mode defaults. These are the values Google tags read. Right after that, it sends `cookie_consent_default` with those same starting values:

- `analytics_storage`
- `ad_storage`
- `ad_user_data`
- `ad_personalization`

The values are usually `denied`. If you use a geo rule that allows implied consent (for example, Canada outside Quebec), they can start as `granted` for those visitors. Ad values stay `denied` when the visitor's browser sends Global Privacy Control.

These are only the **starting defaults**, not the visitor's choice. Someone who already accepted can still show `denied` here. Their real choice comes in the next event.

If nothing in your GTM container uses this event, it just sits in the data layer and does nothing.

## cookie_consent_update

This event carries the visitor's actual choice. It's sent:

- when a visitor accepts, rejects, or saves their preferences, and
- on every page load after that, for visitors who already made a choice.

Along with the four Consent Mode values above, it includes simple true/false fields:

- `consent_analytics`
- `consent_marketing`
- `consent_preferences`

## Which one should my tags use?

- **Google tags (GA4, Google Ads):** you don't need either event. They follow Consent Mode on their own.
- **Other tags (Meta, LinkedIn, TikTok, Custom HTML):** use a Custom Event trigger on `cookie_consent_update`. Have it fire only when `consent_marketing` equals `true` for ad pixels, or `consent_analytics` equals `true` for analytics tools.

Don't build triggers on `cookie_consent_default` to check what a visitor chose. It only shows the starting values.

For the full setup, see our [Google Tag Manager guide](/integrations/google-tag-manager).
