---
version: 1
slug: "apps-web-app-pages-index-vue"
primary_target: "apps/web/app/pages/index.vue"
related_targets: ["apps/web/app/components/landing"]
---

# Landing page (/)

Scope: the public landing page `apps/web/app/pages/index.vue` and `apps/web/app/components/landing/*`. Mode: Persuade.

Audience and job: Indonesian students (accounting first, UTBK second) deciding whether to sign up; secondary, mastered learners who want to become creators. Action: register as a learner; secondary route to the creator path. Proof: the real 65-concept graph, the replica of the next-course policy (`app/landing/policy.ts`), landing facts guarded by tests, authored mock UIs of tutor, sandbox, simulator and rewards labelled as examples. No testimonials or user counts exist; none are invented.

Constraints: Indonesian copy, the word "course", no eyebrows or badges above headings, no Google sign-in, SSR with content in the first HTML, three.js only on the client and code-split, reduced motion respected, light and dark.

## Direction contract

THESIS: The page owns one idea, ReduCera knows what you should learn next, proven by a live 3D map of the real 65 concepts where the policy picks the next course in front of the visitor. It refuses the dark developer-tool hero it replaces and the centred headline over a row of equal cards.

OWN-WORLD: Khan Academy style in ReduCera colours: white ground, navy ink #14172B, royal blue action #2E5BFF on 8px-radius buttons, light-gray and blue-tint bands, saturated flat illustration palette (brand green #58CC02 for mastered, sunflower #FFC53D, coral #FF7A45, sky #9FD4FF, pink #F59AC8), Figtree with one italic emphasis word per heading, thin-bordered white chooser cards with chevrons, saturated colour-block cards, near-black close with a flat illustrated scene.

STORY: The visitor understands that the next course comes from mastery and misconceptions, sees the whole ecosystem (adaptive path, cited AI tutor, sandbox, simulator, honest rewards, creator path), believes it because the graph and panels work with real numbers, then registers as a learner or takes the creator route.

FIRST VIEWPORT: Left five columns: h1 about 46px with an italic emphasis word, one-sentence sub, a "Mulai sebagai" chooser with two bordered cards (Pelajar to /register as the primary, Kreator dan pengajar to the creator path) and a sign-in line. Right seven columns: the 3D graph canvas about 560px tall bleeding to the right edge, with a decision card pinned to the chosen node that names the pick and the reason. Header: logo left, section links, Masuk and Daftar gratis.

FORM: Khan Academy homepage grammar, pinned by the owner: split hero with role chooser, stat band, course pills, checklist rows with flat illustrations, tabbed product panel in a coloured frame, colour-block cards, dark mission band, two-column FAQ, dark illustrated close. Signature interaction: the hero graph's decision cycle (recovery, then progression) and a scroll-pinned "Cara kerja" that scrubs observe, score, pick. Motion grammar: GSAP with expo-out, one orchestrated hero timeline, a scrubbed pin, count-up figures, batch reveals for below-the-fold blocks only. seed: none (pinned) "ikuti gaya ini https://www.khanacademy.org/ kasih animasi gsap dan 3d dengan three js"

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
