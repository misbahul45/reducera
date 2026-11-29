# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Primary: Indonesian university students learning accounting who study on their own, on a phone or laptop, and want to know what to study next instead of reading a fixed syllabus.
- Secondary: learners preparing for UTBK-SNBT, who use the tryout generator in the sandbox.
- Creators and teachers: a learner who has mastered a course (every concept passed, average 85%) can apply to become a creator, then publish articles and classes in the marketplace and manage classes from the teacher dashboard.

## Product Purpose

ReduCera is an adaptive learning ecosystem. It picks the learner's next course from measured mastery and active misconceptions, gives practice in sandboxes and a company simulator, answers questions with an AI tutor that cites its sources, and rewards only proven mastery. Success is a learner who passes concepts in order of their prerequisites and, eventually, teaches what they mastered.

## Positioning

The next course is chosen by a policy that reads the learner's own mastery and misconceptions over a graph of 65 accounting concepts with prerequisites, and XP, streaks and achievements are paid only for assessments that prove mastery, from versioned reward rules in the database. Login, chat and clicks never earn rewards.

## Operating Context

- Learning flow: placement and personality quiz, learning path of courses and steps, lessons, quizzes, notes, spaced review reminders.
- Practice: sandbox hub with accounting journals, an SQL playground on a separate database, and a UTBK tryout generator; a company simulator where the learner keeps the books, closes a period and reads the statements.
- AI tutor chat with citations to the course material.
- Marketplace of articles and classes from creators; orders with manual payment in V1.
- Per-learner theme generated from a chosen mood.

## Capabilities and Constraints

- Indonesian interface. The learning unit is called "course" (plural "Courses") in the UI, never "topik".
- Accounting is the first domain (four levels: Dasar Akuntansi, Akuntansi Keuangan, Akuntansi Manajerial, Lanjutan/Audit/Pajak); the launch segment is university accounting first (ADR-012).
- Email and password sign-in only; no Google sign-in.
- Web is SSR (Nuxt 4); content must be in the first HTML.
- Landing facts are guarded by `apps/web/app/lib/__tests__/landing-facts.test.ts` against the API source.

## Brand Commitments

- Name: ReduCera. Logo: `apps/web/app/components/brand/BrandLogo.vue` (badge with pearl and waves, colors from the theme).
- App interior is Duolingo-like (chunky depth buttons, rounded cards, lesson path, streak and XP visible).
- Landing page (owner brief, 2026-11-30): centered editorial layout, playful educational technology, premium interactive product experience on a solid dark foundation. Every primary section heading is centered, with no subtitles, eyebrows, badges or decorative emphasis in headings. Copy is natural Indonesian without em dashes. Accounting is an example domain, not the platform identity.
- Sections carry only an h1 or h2: no badges, eyebrows, numbered labels or captions above headings.
- Voice: plain Indonesian, concrete, no hype.

## Evidence on Hand

- Real figures: 65 concepts, 11 seeded achievements, 10 theme icons, 50 XP per concept passed, streak bonus every 7 days, freeze cap 2, pass score 0.7 with at least 3 pieces of evidence, 12 levels (`apps/web/app/lib/landing-facts.ts`).
- The concept graph seed: `services/api/prisma/seed-data/golden-accounting-graph.json`.
- No testimonials, user counts, outcome studies, press or partner logos exist. Do not invent them.
- The platform fee percentage is an environment setting; do not quote a number.

## Product Principles

1. Reward proof, not activity.
2. Show the mechanism working instead of claiming it.
3. The path follows the learner: mastery and misconceptions decide what comes next.
4. Learners can become creators; mastery is the entry ticket.

## Accessibility & Inclusion

Follow WCAG 2.2 AA; respect reduced motion; verify at 375, 768 and 1280 px in light and dark.
