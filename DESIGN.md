---
name: ReduCera Landing
description: The public landing page of ReduCera, a centered dark editorial page that shows the next learning step being chosen.
colors:
  night-foundation: "#101222"
  night-alt: "#0d0f1d"
  night-deep: "#0b0d19"
  surface-indigo: "#171b30"
  surface-raised: "#1e2440"
  surface-hover: "#252c4b"
  line: "#2b3450"
  line-soft: "#222943"
  line-strong: "#3a4468"
  ink: "#f7f8fc"
  body: "#c1c7d8"
  muted: "#949db6"
  on-color: "#101222"
  brand-blue: "#4563ff"
  brand-blue-hover: "#3155ff"
  brand-blue-light: "#9fb0ff"
  brand-blue-soft: "rgb(69 99 255 / 0.18)"
  mastered-green: "#65d900"
  mastered-green-text: "#8bea3c"
  mastered-green-soft: "rgb(101 217 0 / 0.14)"
  misconception-coral: "#ff8054"
  misconception-coral-text: "#ff9e7a"
  misconception-coral-soft: "rgb(255 128 84 / 0.15)"
  available-sky: "#93d2ff"
  available-ring: "#7f95ff"
  locked-slate: "#3b4566"
  sunshine: "#ffc83d"
  candy-pink: "#f39acb"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(2.5rem, 6vw, 5.5rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 4vw, 3.5rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.045em"
  numeral:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 1.6rem + 2vw, 3rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "\"tnum\" 1"
  title:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 2vw, 1.75rem)"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(0.9375rem, 1.2vw, 1.0625rem)"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  tag:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
rounded:
  sm: "10px"
  button: "12px"
  inset: "14px"
  md: "16px"
  lg: "24px"
  full: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "24px"
  space-6: "32px"
  space-7: "40px"
  space-8: "48px"
  space-9: "64px"
  space-10: "80px"
  space-11: "96px"
  space-12: "120px"
  section-pad: "clamp(3.5rem, 2rem + 6vw, 7.5rem)"
  heading-gap: "clamp(2rem, 1.2rem + 3vw, 4rem)"
  container: "min(100% - 48px, 1280px)"
components:
  button-primary:
    backgroundColor: "{colors.brand-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.button}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.brand-blue-hover}"
  button-primary-lg:
    backgroundColor: "{colors.brand-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.button}"
    padding: "0 26px"
    height: "52px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0 20px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.surface-indigo}"
  switch-track:
    backgroundColor: "{colors.surface-indigo}"
    rounded: "{rounded.full}"
    padding: "4px"
  switch-option:
    backgroundColor: "transparent"
    textColor: "{colors.body}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 18px"
    height: "44px"
  switch-option-active:
    backgroundColor: "{colors.brand-blue}"
    textColor: "#ffffff"
  product-surface:
    backgroundColor: "{colors.surface-indigo}"
    rounded: "{rounded.lg}"
  recommendation-card:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.inset}"
    padding: "14px 16px"
  demo-tag:
    backgroundColor: "{colors.night-foundation}"
    textColor: "{colors.muted}"
    typography: "{typography.tag}"
    rounded: "{rounded.full}"
    padding: "3px 10px"
  status-chip-ok:
    backgroundColor: "{colors.mastered-green-soft}"
    textColor: "{colors.mastered-green-text}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
  status-chip-warn:
    backgroundColor: "{colors.misconception-coral-soft}"
    textColor: "{colors.misconception-coral-text}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
  action-chip:
    backgroundColor: "transparent"
    textColor: "{colors.body}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "36px"
  action-chip-active:
    backgroundColor: "{colors.brand-blue-soft}"
    textColor: "{colors.ink}"
  ledger-row:
    height: "56px"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-color}"
    rounded: "{rounded.sm}"
    padding: "7px 11px"
---

# Design System: ReduCera Landing

## Overview

**Creative North Star: "The Lit Constellation"**

This system governs the public landing page only: everything rendered inside `.home-shell` under the `landing` layout (`apps/web/app/pages/index.vue`, `apps/web/app/components/landing/*`, `apps/web/app/assets/css/home.css`). The app interior (learning path, lessons, sandbox, studio, admin) keeps its own Duolingo-like world driven by database themes and per-learner mood palettes (`apps/web/app/assets/css/main.css`, `play.css`, the theme JSON). Nothing here describes or constrains that interior, and no interior screen should borrow these tokens.

The page is a night sky with one bright idea in it: a centered editorial column on a solid dark indigo foundation, where the real concept graph glows in learning-state colors and the brand blue marks the step chosen next. Composition is symmetrical and calm (centered H1, centered H2s, centered pill switches); the playfulness comes from the state colors, flat vector illustrations in sunshine, sky, coral and pink, and interactive product surfaces the visitor can drive. The premium feel comes from restraint: one typeface, heavy tight headings, generous section padding, soft surfaces with hairline borders, and motion that only happens once or on request.

Owner provenance: the brief of 2026-11-30, "Centered Editorial Layout × Playful Educational Technology × Premium Interactive Product Experience", recorded in PRODUCT.md under Brand Commitments. Confirmed rejections from that brief: split hero layouts, subtitles under section headings, eyebrows, badges or numbered labels above headings, decorative emphasis inside H2s, invented proof (testimonials, user counts, logos).

**Key Characteristics:**
- Solid dark foundation, no gradients behind content; sections alternate between three near-black indigos.
- One typeface (Plus Jakarta Sans, self-hosted variable 200 to 800), headings at 800 with tight negative tracking.
- Brand blue is the only action and "next" color; green, coral, sky and slate are reserved for learning state.
- Every state carries an icon as well as a color.
- Centered H2-only section headings; the single accented word on the page is the hero's last word.
- Pill-shaped segmented controls, 24px-radius product surfaces, soft ambient shadow on floating panels only.
- GSAP motion: one graph assembly, short 450ms entrances below the fold, no pinning or scroll hijacking.

## Colors

A night-indigo neutral ramp carrying one saturated action blue and a small, strictly semantic set of learning-state colors.

### Primary
- **Signal Blue** (brand-blue): primary buttons, the active option of every pill switch or tab, the "next" concept node and its pulsing focus ring, the selected workflow step, the note dot on the recommendation card. White text on it passes AA (4.69:1).
- **Pressed Signal Blue** (brand-blue-hover): hover fill for primary buttons.
- **Starlight Blue** (brand-blue-light): text-weight blue on dark: the hero's accented last word, arrow links, header sign-in hover, focus outlines (3px, 3px offset), the creator-cycle head and traveling dot. 8.95:1 on the foundation.
- **Blue Haze** (brand-blue-soft): selected action chips and the picked row marker in the journal table.

### Secondary (learning-state semantics)
- **Mastery Green** (mastered-green): mastered nodes, badges and legend keys, filled meters, passed quiz options. Its text variant (mastered-green-text) and soft fill (mastered-green-soft) build the "ok" status chip and positive ledger rows.
- **Misconception Coral** (misconception-coral): active-misconception nodes, the remediation meter and note dot, wrong quiz options. Text variant and soft fill build the "warn" status chip.
- **Available Sky** (available-sky) with **Periwinkle Ring** (available-ring): concepts that are unlocked but not chosen. In the scene they render as sky nodes inside a periwinkle torus; in the legend as a periwinkle-ringed key with a sky icon.
- **Locked Slate** (locked-slate): locked concepts, the smallest nodes in the graph.

### Tertiary (illustration only)
- **Sunshine** (sunshine) and **Candy Pink** (candy-pink), together with sky and coral: flat vector illustration fills in the audience cards and the closing scene, and the audience card art panels. They never mark state or action.

### Neutral
- **Night Foundation** (night-foundation): the page background, demo-tag fill, header fill, `theme-color`.
- **Night Alt** (night-alt) and **Night Deep** (night-deep): alternating section bands; deep also paints `html` and `body` behind the shell.
- **Indigo Surface** (surface-indigo): product surfaces (graph stage, workflow panel, previews, audience cards, switch tracks), ghost-button hover. **Raised Indigo** (surface-raised): the floating recommendation card and ledger icon wells. **Hover Indigo** (surface-hover).
- **Hairlines**: line-soft for surface borders and row dividers, line for chips, tags and meter tracks, line-strong for ghost-button borders and card hover borders.
- **Ink** (ink) for headings and emphasized values; **Body** (body) for running text (10.98:1); **Muted** (muted) for labels, captions, axis text and tags (6.28:1 on surface); **On-color** (on-color) for icons sitting on green or coral keys and for tooltip text.

### Named Rules
**The State Is Never Color Alone Rule.** Every learning state pairs its color with a fixed Lucide icon: mastered with check, misconception with triangle-alert, next with arrow-right, available with circle, locked with lock. Node badges, legend keys, chain nodes and status chips all follow it.

**The One Blue Rule.** Brand blue means "act" or "this is the next step". It is never used for decoration, illustration or a second accent, and no other hue fills a button.

**The Semantic Reservation Rule.** Green, coral, sky ring and slate appear only where they report a learning state. Sunshine and pink appear only in illustration.

## Typography

**Display Font:** Plus Jakarta Sans (with ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif)
**Body Font:** Plus Jakarta Sans, the same family
**Label/Mono Font:** none distinct; numerals use tabular figures

**Character:** A single geometric-humanist sans, self-hosted as two variable WOFF2 subsets (latin and latin-ext, weight 200 to 800, `font-display: swap`, latin preloaded). Heavy and tightly tracked at display sizes so headings read as confident and friendly; open and plain at body size.

### Hierarchy
- **Display** (800, clamp 2.5rem to 5.5rem, line-height 1.05, -0.045em): the hero H1 only, max 1000px wide, centered, balanced.
- **Headline** (800, clamp 1.875rem to 3.5rem, line-height 1.1, -0.045em): every section H2, centered in an 880px column, each ending with a period.
- **Numeral** (800, tabular, -0.03em to -0.04em): mastery percentages, XP and level figures; the level value scales up to clamp 3rem to 4.5rem.
- **Title** (700, clamp 1.25rem to 1.75rem, line-height 1.25, -0.02em): H3 inside feature panels. Card titles use 1.25rem at -0.015em; the recommendation card's concept name uses 1.125rem at 800.
- **Body** (400, clamp 0.9375rem to 1.0625rem, line-height 1.6): running copy in body color; feature copy is capped at 34ch.
- **Label** (600, 0.8125rem to 0.9375rem): nav links, switch options, legend, meter labels, chips. Sentence case, no uppercase anywhere.
- **Tag** (600, 0.75rem): demo tags, axis labels, table headers.

### Named Rules
**The Centered H2 Rule.** A section opens with exactly one centered H2 from the approved copy list and nothing else: no subtitle under it, no eyebrow, kicker, badge or number above it, no colored or highlighted words inside it.

**The Single Accent Rule.** The only colored word in any heading is the hero H1's last word ("berikutnya.", with its period) in Starlight Blue.

**The No Uppercase Rule.** Labels stay in sentence case at 600 weight; hierarchy comes from size and weight, never letter-spaced caps.

## Layout

A single centered column system. The container is `min(100% - 48px, 1280px)`; content inside narrows deliberately: hero title 1000px, constellation stage and feature panels 1080px, headings and the workflow 880px, the mastery level panel 640px. Section rhythm is fluid: vertical padding clamp 3.5rem to 7.5rem, heading-to-content gap clamp 2rem to 4rem. Spacing steps come from an 8-point scale with a 4px and 12px half step (4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 120).

Sections alternate background bands (foundation, alt, deep) instead of dividers. The header is sticky, 72px tall, on the foundation color; it gains a hairline bottom border only once the page scrolls. At 1024px and up the header becomes a three-column grid with centered section links; below that a toggle opens a menu.

Breakpoints observed: 640px (max, mobile adjustments: fixed 360px stage, poster hidden, ledger rows restack), 720px (stage grows to clamp 26rem to 32rem), 900px (creator cycle becomes three columns), 1024px (desktop header, feature panel splits 4fr copy to 7fr preview).

The first viewport always holds the centered H1, the two buttons, and the top of the constellation stage. Anchor targets carry 88px scroll margin for the sticky header.

## Elevation & Depth

Mostly flat with tonal layering: depth comes from stepping foundation to surface to raised surface, each edged with a hairline. One ambient shadow exists and is used only on elements that float over another surface (the recommendation card and product preview panels). The three.js stage adds real depth inside its frame: toon-shaded nodes, ambient plus directional light, and fog in the surface color so distant nodes sink into the panel.

### Shadow Vocabulary
- **Ambient float** (`box-shadow: 0 24px 48px -28px rgb(0 0 0 / 0.85)`): recommendation card, feature previews.

### Named Rules
**The Hairline First Rule.** A surface separates from its background with a 1px line-soft border and a tonal step, not a shadow. Shadow is reserved for things that float.

## Shapes

Soft rounded rectangles and full pills. Product surfaces that frame a demo (constellation stage, workflow panel, audience cards, level panel) use 24px. Floating cards and equation terms sit at 14px, buttons at 12px, tooltips and the skip link at 10px. Every segmented control, switch option, chip, tag, status chip and meter track is a full pill. State markers are circles (node badges and legend keys at 20px, ledger icon wells at 36px). Chat bubbles in the tutor preview break the radius on one corner (16px with a 4px tail corner) to show who speaks.

## Components

### Buttons
Confident and compact, never chunky; depth buttons belong to the app interior, not here.
- **Shape:** gently rounded (12px), 1.5px border slot.
- **Primary:** Signal Blue fill, white 700 text at 0.9375rem, 44px tall with 20px padding; large variant 52px tall, 26px padding, 1rem. A trailing arrow-right icon marks the main call to action.
- **Hover / Focus:** fill shifts to Pressed Signal Blue in 150ms; active nudges down 1px; focus shows the Starlight Blue 3px outline.
- **Ghost:** transparent with a line-strong border and ink text; hover turns the border Starlight Blue and fills with Indigo Surface.
- **Arrow link:** Starlight Blue 700 text with a trailing arrow that slides 3px on hover and an underline at 5px offset.

### Pill Segmented Switch
The signature control: scenario switch under the constellation and the feature tabs. A pill track in Indigo Surface with a line-soft border and 4px (tabs 5px) inner padding; options are pills 44px tall (small variant 36px), body-colored 600 text, turning ink on hover; the selected option fills with Signal Blue and white text. Centered under its content. Uses `aria-pressed` for scenarios and `role="tab"` with arrow-key movement for features.

### Chips
- **Action chip:** transparent pill, line border, 36px, label type with a leading icon; hover brings a Starlight Blue border; pressed or expanded fills with Blue Haze and a Signal Blue border.
- **Status chip:** pill with a leading icon, 6px by 12px. "ok" is green text on green soft fill, "warn" is coral text on coral soft fill. Always icon plus text.

### Cards / Containers
- **Product surface:** 24px radius, Indigo Surface, line-soft border, internal padding clamp 16px to 40px depending on the demo. Audience cards add a flat illustration panel on sky, sunshine or coral and lift 3px with a line-strong border on hover.
- **Recommendation card:** Raised Indigo, 14px radius, line border, ambient float shadow, 14px by 16px padding. Muted label, ink 800 concept name, a 6px pill meter (green, coral when remediating), and a note line led by an 8px state dot. Pinned beside the focal node on wide screens.
- **Demo tag:** small muted pill on the foundation color with a line border, labelling sample data ("Data contoh"); placed in the top-left of the stage or the top-right corner (16px inset) of a demo panel. Every interactive demo carries one.

### Inputs / Fields
The only inputs are the workflow quiz options and the simulator range. Quiz options are bordered rows with a circular mark; picked, right (green with check) and wrong (coral with x) states pair icon and color; focus-visible on the hidden radio outlines the whole row.

### Navigation
Sticky foundation-colored bar, logo left, centered section links (body 600 at 0.9375rem, ink on hover, smooth-scroll to anchors), sign-in text link and a primary button on the right. Below 1024px a menu toggle replaces links. The footer uses ink 700 column headings over body links.

### Ledger Rows
A three-column list (icon well, action, result) with 56px minimum rows, line-soft dividers and a line top rule. Neutral rows use a Raised Indigo icon well and muted result; positive rows switch the well to green soft with green text and bold green result. On mobile the result drops under the action.

### Constellation Stage (signature)
The real 65-concept graph in a 24px product surface, clamp 18rem to 32rem tall (360px on mobile). An SVG poster in the same state colors renders first in the SSR HTML and cross-fades (500ms) to a client-only, code-split three.js canvas. Node scale encodes priority: next 1.9, misconception 1.75, mastered 1.4, available 1.15, locked 0.82, with a 1.3x boost on hover. The focus node wears a pulsing ring in blue (coral during remediation); available nodes wear periwinkle rings; edges are thin indigo lines and the chosen path draws in the target state color. Hover shows an ink tooltip; state badges ride on key nodes; muted axis labels sit at the bottom corners; the stage is draggable with a grab cursor and a "drag to explore" hint.

### Motion
GSAP, lazy-loaded with ScrollTrigger; global defaults `power3.out` and 0.45s. Below-the-fold blocks marked for reveal fade up 18px over 450ms (`power2.out`, 60ms stagger, once) only if they start below 92% of the viewport; content already in the first viewport is never hidden. The graph assembles once over 2.2s, the focus ring pulses on a 1.8s loop, and scenarios auto-advance every 5s; the recommendation card swaps content in 450ms (`expo.out`). Tabs and accordion animate height in 250ms. The creator cycle sends one dot around its ring in 9s linear once in view; the closing illustration floats gently on slow sine loops once in view. CSS state transitions use 150 to 200ms ease-out or `cubic-bezier(0.22, 1, 0.36, 1)`. No pinning, scroll-jacking or scroll-linked scrubbing; anchor scroll is smooth only when motion is allowed. Under `prefers-reduced-motion: reduce`, GSAP is not loaded for reveals, the graph renders settled without assembly, pulse or auto-cycle, CSS transitions drop to 0.01ms, and hover lifts and press nudges are removed.

## Do's and Don'ts

### Do:
- **Do** keep every token inside `.home-shell`; this world applies to the landing layout only.
- **Do** open each section with one centered H2 at the headline size, ending in a period, and put the content directly under it after the heading gap.
- **Do** pair every learning-state color with its icon (check, triangle-alert, arrow-right, circle, lock).
- **Do** use Signal Blue for actions and the next step only, with white text on it.
- **Do** frame interactive demos in 24px Indigo Surface panels with a line-soft border and label them with a demo tag.
- **Do** use pill segmented switches for scenario and tab choices, centered under their content.
- **Do** keep the first viewport readable without JavaScript: H1, buttons and the SVG poster are in the server HTML.
- **Do** limit entrance motion to 450ms below-the-fold reveals and honor reduced motion in both CSS and GSAP.

### Don't:
- **Don't** apply these tokens, the dark foundation or Plus Jakarta Sans rules to the app interior; it follows its database-driven Duolingo-like themes.
- **Don't** add subtitles, eyebrows, kickers, badges, numbered labels or captions above or under section headings.
- **Don't** color or highlight words inside H2s; the hero's last word is the only accent.
- **Don't** use a split hero; the hero stays centered with the constellation below it.
- **Don't** signal state with color alone.
- **Don't** use green, coral, sky or slate decoratively, or sunshine and pink for state.
- **Don't** pin sections, hijack scroll or hide first-viewport content behind an entrance animation.
- **Don't** use uppercase letter-spaced labels or a second typeface.
- **Don't** show testimonials, user counts, logos or any proof the product does not have.
