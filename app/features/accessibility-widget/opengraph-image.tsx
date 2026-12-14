import { ImageResponse } from 'next/og'

export const alt = 'Free accessibility widget: bigger text, contrast, stop animations and read aloud'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const TOOLS = ['Bigger text', 'High contrast', 'Stop animations', 'Read aloud', 'Dyslexia font']

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #0a0a0a 0%, #1a2a2e 50%, #0e768b 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '60px 80px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <span style={{ color: '#94a3b8', fontSize: '24px', letterSpacing: '0.05em', marginBottom: '28px' }}>
          cookie-banner.ca
        </span>
        <div style={{ display: 'flex', fontSize: '68px', fontWeight: 800, color: 'white', lineHeight: 1.08, maxWidth: '900px' }}>
          Free accessibility widget for your website
        </div>
        <div style={{ display: 'flex', fontSize: '28px', color: '#7dd3e8', marginTop: '20px' }}>
          Loads with your cookie banner. No second install.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginTop: '44px' }}>
          {TOOLS.map((t) => (
            <div
              key={t}
              style={{
                padding: '10px 22px',
                borderRadius: '999px',
                border: '1px solid rgba(125, 211, 232, 0.4)',
                background: 'rgba(14, 118, 139, 0.2)',
                color: '#e0f4f8',
                fontSize: '22px',
                fontWeight: 600,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  )
}
