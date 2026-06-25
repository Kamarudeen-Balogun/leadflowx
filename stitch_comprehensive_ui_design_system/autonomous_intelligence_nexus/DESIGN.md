---
name: Autonomous Intelligence Nexus
colors:
  surface: '#0b1326'
  surface-dim: '#0b1326'
  surface-bright: '#31394d'
  surface-container-lowest: '#060e20'
  surface-container-low: '#131b2e'
  surface-container: '#171f33'
  surface-container-high: '#222a3d'
  surface-container-highest: '#2d3449'
  on-surface: '#dae2fd'
  on-surface-variant: '#c2c6d6'
  inverse-surface: '#dae2fd'
  inverse-on-surface: '#283044'
  outline: '#8c909f'
  outline-variant: '#424754'
  surface-tint: '#adc6ff'
  primary: '#adc6ff'
  on-primary: '#002e6a'
  primary-container: '#4d8eff'
  on-primary-container: '#00285d'
  inverse-primary: '#005ac2'
  secondary: '#d0bcff'
  on-secondary: '#3c0091'
  secondary-container: '#571bc1'
  on-secondary-container: '#c4abff'
  tertiary: '#4edea3'
  on-tertiary: '#003824'
  tertiary-container: '#00a572'
  on-tertiary-container: '#00311f'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a42'
  on-primary-fixed-variant: '#004395'
  secondary-fixed: '#e9ddff'
  secondary-fixed-dim: '#d0bcff'
  on-secondary-fixed: '#23005c'
  on-secondary-fixed-variant: '#5516be'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#0b1326'
  on-background: '#dae2fd'
  surface-variant: '#2d3449'
  bg-deep: '#0F172A'
  surface-card: rgba(30, 41, 59, 0.7)
  ai-glow: rgba(139, 92, 246, 0.3)
  border-subtle: '#1E293B'
  text-primary: '#F8FAFC'
  text-secondary: '#94A3B8'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1'
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: '1'
  metric-display:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: -0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  sidebar-width: 260px
  container-margin: 2rem
  gutter-grid: 1.5rem
  card-padding: 1.25rem
  stack-gap: 0.75rem
---

## Brand & Style

The design system is engineered for **LeadFlowX**, an autonomous B2B CRM that positions itself as an active participant in the sales cycle rather than a passive database. The brand personality is **authoritative, sleek, and hyper-intelligent**. It aims to evoke a sense of "technological calm"—where complex multi-agent workflows are distilled into a high-fidelity, high-performance interface.

The visual style is a sophisticated blend of **Minimalism** and **Glassmorphism**, set against a deep, focused dark mode. It utilizes a high-contrast palette to distinguish between human-centric data and AI-generated insights. The interface feels like a "command deck" for a fleet of autonomous agents, prioritizing clarity, precision, and the perception of real-time intelligence.

**Key visual principles:**
- **Technological Depth:** Use of semi-transparent surfaces and layered blurs to suggest a multi-dimensional system.
- **Luminous Hierarchy:** Light and color (glowing borders, neon highlights) are used sparingly but purposefully to indicate "live" AI operations.
- **Precision Typography:** A focus on legibility and density, reflecting the data-rich nature of B2B sales operations.

## Colors

The color strategy uses a **Deep Charcoal/Black base (#0F172A)** to reduce eye strain and provide a premium backdrop for the data layers. 

- **Primary Action (Electric Blue - #3B82F6):** Reserved strictly for human-triggered actions like "New Lead" or "Approve." It represents the user's agency.
- **AI Highlight (Neon Purple - #8B5CF6):** Used for everything generated or processed by the AI agents. This includes enrichment status, intent scores, and drafted content.
- **Success/Trend (Emerald - #10B981):** Used for positive growth indicators, active agent statuses, and high-intent badges.
- **Neutral/Surface:** We utilize varying opacities of Slate to create depth. Surfaces use a semi-transparent hex to allow for the glassmorphism effect over deep backgrounds.

## Typography

This design system uses **Inter** exclusively to maintain a clean, systematic, and utilitarian aesthetic. The typography is optimized for a data-dense CRM environment.

- **Headlines:** Use tighter letter-spacing and heavier weights to feel authoritative.
- **Metrics:** A specialized "metric-display" role is defined for high-level KPI cards to ensure numbers are the focal point.
- **Labels:** Small, uppercase labels with increased letter-spacing are used for metadata and category headers to provide a clear distinction from body text.
- **Body Text:** Standardized on 14px and 16px for optimal readability against dark backgrounds, using a slightly lighter color (#94A3B8) for secondary info to maintain hierarchy.

## Layout & Spacing

The layout utilizes a **Fixed Sidebar / Fluid Content** model. The sidebar remains anchored for consistent navigation, while the main workspace adapts to the user's screen size using a standard 12-column grid.

- **Grid:** A 1.5rem (24px) gutter is used between cards to provide breathing room in an otherwise data-heavy interface.
- **Density:** Spacing is tighter within cards (0.75rem stack gap) to allow more information to be visible above the fold.
- **Breakpoints:**
  - **Desktop (1280px+):** Full 12-column visibility.
  - **Tablet (768px - 1279px):** Sidebar collapses to icons; metrics cards reflow to a 2-column grid.
  - **Mobile (<767px):** Full-screen stack; sidebar becomes a bottom navigation bar or a hamburger menu.

## Elevation & Depth

Elevation in this design system is conveyed through **Tonal Layering** and **Glassmorphism**, rather than traditional shadows. This maintains a "high-tech" screen feel.

- **Base Layer:** The deepest background (#0F172A).
- **Surface Layer:** Semi-transparent cards with a `backdrop-filter: blur(12px)`. This creates a frosted-glass effect that feels modern and lightweight.
- **Interactive Layer:** When a card or element is hovered, it increases in opacity or gains a subtle inner-glow rather than a drop shadow.
- **AI Intelligence Layer:** This is a functional elevation tier. Elements being actively processed by AI (like the Qualifying column in the Kanban) feature a 1px glowing border using the Secondary Color (#8B5CF6) with a soft outer glow (`box-shadow: 0 0 10px rgba(139, 92, 246, 0.2)`).

## Shapes

The shape language is consistently **Rounded (0.5rem / 8px)**. This specific radius strikes a balance between the clinical sharpness of enterprise software and the approachable softness of modern SaaS.

- **Primary Radius:** 8px for cards, input fields, and buttons.
- **Large Radius (16px):** Used for large overlay modals or "Enrichment" intelligence cards to differentiate them as distinct logical units.
- **Full Radius (Pill):** Used exclusively for Status Badges (e.g., "Intent: 98/100") and Avatars to make them instantly recognizable as discrete metadata points.

## Components

### Buttons
- **Primary:** Solid #3B82F6 with white text. 8px radius.
- **Secondary:** Transparent background with a 1px #1E293B border.
- **AI Action:** Gradient background (Primary to Secondary color) or a solid #8B5CF6 to indicate the action involves the AI agent.

### Cards
- **Standard Card:** Semi-transparent fill with a subtle 1px border (#1E293B).
- **AI Insight Card:** Features a persistent 1px #8B5CF6 (purple) border and a very faint purple background tint.

### Inputs & Toggles
- **Inputs:** Deep #0F172A background with a 1px border. Focus state uses the Primary Blue glow.
- **Toggles:** High-contrast switch. When "On," the track uses the Primary color for standard logic or the AI Purple for agent logic.

### Kanban Cards
- Cards include a "Glow Indicator" on the left edge: Blue for manual, Purple for AI-managed.
- Intent Scores are displayed as high-contrast green badges in the top right corner.

### Data Tables
- Row-based layout with no vertical borders. 
- Alternating row highlights using low-opacity Slate to guide the eye across wide data sets.