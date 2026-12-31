import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { StructuredData } from '@/components/seo/structured-data'
import { BANNER_KB } from '@/lib/banner-size'

// FAQ data for structured data schema
const faqData = [
  {
    question: "Do I need a cookie banner in Canada?",
    answer: "If cookies or similar tools collect personal information, PIPEDA expects meaningful consent, and Quebec Law 25 expects express consent before non-essential tracking. CASL is Canada’s anti-spam law. It does not require a cookie banner, and this product does not send email or make a site CASL-compliant."
  },
  {
    question: "Is this tool compliant with GDPR?",
    answer: "The banner can show equal accept and reject buttons, keep scripts you add turned off until someone opts in, and remember that choice. That is the pattern GDPR sites usually need for cookies. It does not audit your vendors, sign a DPA, or make the rest of the site compliant."
  },
  {
    question: "Can I use it on multiple websites?",
    answer: "The free plan includes one banner, and you can paste that snippet on the sites you run. Pro removes the one-banner limit and does not charge per domain."
  },
  {
    question: "Will this match my site's design?",
    answer: "You control colours, fonts, placement, button styles and corner radius, and the in-page builder shows the real banner as you change them."
  },
  {
    question: "How do I install the cookie banner?",
    answer: "Copy the generated code and paste it into your website's HTML, in your site's <head>. It works on WordPress, Shopify, Squarespace, custom HTML sites and most other platforms."
  },
  {
    question: "How does pricing work?",
    answer: "The free plan includes one banner and doesn't ask for a credit card. Pro is $99 one-time or $99 a year. It removes the one-banner limit and adds analytics, team collaboration and branding removal. One-time Pro keeps today's Pro features plus security patches. Annual also includes consent logs and features we ship later."
  },
  {
    question: "Can I manage my tracking scripts through the banner?",
    answer: "Yes. You can add scripts like Google Analytics and Facebook Pixel in the builder. The banner keeps them off until the visitor gives consent for that category."
  },
  {
    question: "Do you offer support?",
    answer: "Yes. We offer support on all plans, including free. Email support@cookie-banner.ca."
  },
  {
    question: "Does the tool block non-essential cookies until consent is given?",
    answer: "Scripts you add in the builder stay off until the visitor opts in to that category. The banner cannot see or block cookies set by other code you did not add."
  },
  {
    question: "Does the tool provide audit/records of consent?",
    answer: "Consent logs and data-access exports are on Pro Annual and Enterprise. The free plan and the one-time Pro plan do not include that archive."
  },
  {
    question: "How does the tool handle multiple sites or domains?",
    answer: "The free plan includes one banner. Pro removes that limit, so you can build a separate banner for each site and style each one to match."
  },
  {
    question: "Does it integrate with Google Tag Manager and custom scripts?",
    answer: "There is a Google Tag Manager template, and Consent Mode can start denied. Tags you already installed without a consent check still fire. The banner does not edit an existing container for you."
  },
  {
    question: "What is the performance impact of the banner script?",
    answer: `The install is one async script tag, so it does not block HTML parsing. A standard banner is about ${BANNER_KB} KB gzipped. That is not a promise that Core Web Vitals stay the same.`
  },
  {
    question: "Does it support bilingual (English/French) for Quebec Law 25?",
    answer: "You can write the banner in English and French, and the visitor’s browser language can pick among 16 languages. Quebec geo-targeting, which forces a stricter opt-in for visitors in Quebec, is a Pro feature. French text and a reject button do not, by themselves, satisfy Law 25."
  },
  {
    question: "If someone is in Quebec, will the banner always show in French?",
    answer: "No. Location and language are separate settings. A Quebec rule can apply Quebec consent settings, while the banner language can still follow the site language. A visitor in Quebec can see English on your English site and French on your French site, unless you set a Quebec rule to force French."
  },
  {
    question: "How do English and French versions of a site work?",
    answer: "You can set the English site to English and the French site to French, or use auto-detect when each page has the correct HTML language set. In auto-detect mode, the banner checks the page language first, then the visitor's browser language. A geo rule can override the language only if you set one up."
  },
  {
    question: "How long does it take to set up?",
    answer: "Setup takes about 5 minutes: pick a template, customize colours and copy, paste the snippet into your site. No coding knowledge required."
  }
]

export function CookieBannerFAQ() {
  return (
    <section className="px-4 py-12 sm:px-6 sm:py-16 md:py-24">
      {/* FAQPage Structured Data */}
      <StructuredData type="faq" data={faqData} />
      
      <div className="container">
        <div className="w-full max-w-4xl mx-auto">
      <div className="mb-12 text-center">
        <h2 className="mb-4 font-heading text-3xl font-bold sm:text-4xl md:text-5xl">
          Frequently Asked Questions
        </h2>
        <p className="text-lg text-muted-foreground">
          Answers about cookie banners and consent
        </p>
      </div>

      <Accordion type="single" collapsible className="w-full space-y-4">
        {faqData.map((item) => (
          <AccordionItem key={item.question} value={item.question} className="rounded-lg border bg-background px-6">
            <AccordionTrigger className="text-left hover:no-underline">
              <span className="text-lg font-semibold">{item.question}</span>
            </AccordionTrigger>
            <AccordionContent className="text-base text-muted-foreground">
              <p className="leading-relaxed">{item.answer}</p>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
        </div>
      </div>
    </section>
  )
}
