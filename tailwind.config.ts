import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        heading: ['var(--font-display)', 'system-ui', 'sans-serif'],
        hand: ['var(--font-hand)', 'cursive'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          warm: {
            DEFAULT: "hsl(var(--accent-warm))",
            foreground: "hsl(var(--accent-warm-foreground))",
          },
          cool: {
            DEFAULT: "hsl(var(--accent-cool))",
            foreground: "hsl(var(--accent-cool-foreground))",
          },
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Design-system names (DESIGN.md). Use these for brand surfaces;
        // the shadcn roles above map onto them.
        navy: "hsl(var(--navy))",
        registry: "hsl(var(--registry))",
        // Object form keeps Tailwind's default teal-*/sky-* scales intact.
        teal: { DEFAULT: "hsl(var(--teal))" },
        carbon: "hsl(var(--carbon))",
        mint: "hsl(var(--mint))",
        sky: { DEFAULT: "hsl(var(--sky))" },
        rule: "hsl(var(--rule))",
        steel: "hsl(var(--steel))",
      },
      // 4px is the ceiling for controls; content cards are square (Card sets
      // rounded-none). xl/2xl are capped so older rounded panels fall in line.
      borderRadius: {
        "3xl": "32px",
        "2xl": "24px",
        xl: "20px",
        lg: "var(--radius)",
        md: "6px",
        sm: "4px",
        none: "0",
      },
      boxShadow: {
        // ToDesktop elevation: near-invisible, layered
        sm: "rgba(0,0,0,0.02) 0px 6px 6px -3px, rgba(0,0,0,0.02) 0px 3px 3px -1.5px, rgba(0,0,0,0.03) 0px 1px 1px -0.5px, rgba(0,0,0,0.04) 0px 12px 12px -3px",
        md: "rgba(0,0,0,0.04) 0px 12px 12px -3px, rgba(0,0,0,0.02) 0px 6px 6px -3px, rgba(0,0,0,0.02) 0px 3px 3px -1.5px, rgba(0,0,0,0.03) 0px 1px 1px -0.5px, rgba(0,0,0,0.04) 0px 0px 0px 1px",
        lg: "rgba(0,0,0,0.08) 0px 12px 24px -3px, rgba(0,0,0,0.04) 0px 6px 6px -3px, rgba(0,0,0,0.04) 0px 3px 3px -1.5px, rgba(0,0,0,0.03) 0px 1px 1px -0.5px",
        xl: "rgba(0,0,0,0.04) 0px 24px 32px -3px, rgba(0,0,0,0.06) 0px 12px 24px -3px, rgba(0,0,0,0.04) 0px 6px 6px -3px, rgba(0,0,0,0.04) 0px 3px 3px -1.5px, rgba(0,0,0,0.03) 0px 1px 1px -0.5px",
        float: "rgba(0,0,0,0.06) 0px 12px 12px -3px, rgba(0,0,0,0.04) 0px 6px 6px -3px, rgba(0,0,0,0.02) 0px 3px 3px -1.5px, rgba(0,0,0,0.03) 0px 1px 1px -0.5px",
        cta: "rgba(255,255,255,0.12) 0px 1px 2px -0.5px inset, rgba(255,255,255,0.16) 0px 0.5px 0.5px 0px inset, rgba(255,255,255,0.16) 0px 8px 24px -4px inset",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-100%)' },
        },
        marquee2: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0%)' },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        marquee: 'marquee 25s linear infinite',
        marquee2: 'marquee2 25s linear infinite',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config
