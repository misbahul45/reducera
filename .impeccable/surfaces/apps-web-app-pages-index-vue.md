---
version: 1
slug: "apps-web-app-pages-index-vue"
primary_target: "apps/web/app/pages/index.vue"
related_targets: ["apps/web/app/components/landing","apps/web/app/assets/css/home.css"]
---

# Landing page (/)

Scope: `apps/web/app/pages/index.vue`, `apps/web/app/components/landing/*`, `apps/web/app/assets/css/home.css`. Mode: Persuade.

Audience and job: Indonesian students (university first, UTBK second) deciding whether to sign up, and mastered learners who could become creators. Action: register as a learner; secondary route to the creator path. Proof: the real 65-concept graph, the replica of the next-concept policy (`app/landing/policy.ts`), facts guarded by `landing-facts.test.ts` (including the 0.85 creator eligibility), interactive demos labelled as sample data. No testimonials or user counts exist; none are invented.

Constraints: Indonesian copy, centered H2 section titles from the approved list, no subtitles, eyebrows or emphasis styling, SSR content in the first HTML, three.js only on the client and code-split, reduced motion respected, no scroll hijacking, no mandatory autoplay.

## Direction contract

THESIS: One idea: ReduCera knows your next learning step, shown by a live constellation of the real concept map where the policy picks the next concept in front of the visitor. It refuses the split hero, the subtitle under every heading and the stat-band template.

OWN-WORLD: Solid dark foundation (#101222, deep #0B0D19, surfaces #171B30 and #1E2440, borders #2B3450), ink #F7F8FC, brand blue #4563FF for actions and the current concept, learning green #65D900 for mastery, coral #FF8054 for misconceptions, sunshine #FFC83D, sky #93D2FF and pink #F39ACB in flat vector illustrations. Plus Jakarta Sans throughout, 800 weight headings with tight tracking, pill segmented controls, 24px radius product surfaces, icon plus color for every state.

STORY: The visitor sees the next step being chosen, tries the assessment to mastery to recommendation loop, explores tutor, sandbox, simulator and gamification previews, finds their audience, understands the learner to creator cycle and the 85% rule, learns that only proof earns XP, then registers.

FIRST VIEWPORT: Centered H1 "Belajar yang tahu langkahmu berikutnya." with the last word in light brand blue, two buttons under it (Mulai belajar gratis, Jadi kreator), then the constellation stage about 1080px wide and 430 to 510px tall starting inside the first viewport, with the recommendation card pinned to the focal node (above it, or below when the stage is short, never over the prerequisite path; under 720px it sits below the stage), the constellation vertical on narrow stages, scenario switcher and icon legend below.

FORM: Centered editorial landing per the owner's brief of 2026-11-30, section order navigation, hero with graph, workflow, features, audiences, creator cycle, gamification, FAQ, final CTA, footer. Signature interaction: the constellation's scenario switch (misconception, recovered, moving on) with node badges, hover names and the anchored card; second, the clickable three-stage workflow driven by the visitor's own answer. Motion grammar: GSAP, power3 ease, graph assembly once, short 450ms entrances below the fold only, a traveling dot on the creator cycle, height-animated tabs and accordion. seed: none (pinned) "Centered Editorial Layout × Playful Educational Technology × Premium Interactive Product Experience"

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
