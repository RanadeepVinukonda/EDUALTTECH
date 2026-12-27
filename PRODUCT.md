# Product

<!-- impeccable:product-schema 1 -->

This record was inferred from the repository and the explicit brief. The user asked to proceed without further refinement questions, so inferred facts are labelled and should be confirmed later.

## Platform

web

## Users

- Primary: prospective learners in Kakinada and online who want practical, mentor-led technology or creative-arts skills.
- Secondary: working professionals and practitioners who want to mentor, plus partner schools evaluating EduAltTech programs.

Inferred from the repository and request; not separately confirmed.

## Product Purpose

EduAltTech helps people move beyond syllabus-led learning into practical skill development through courses, mentor guidance, projects, verified certificates, and open learning resources. Success is a visitor understanding the learning offer clearly and taking a next step: explore a course, browse free resources, or apply to mentor.

Inferred from the repository and request; not separately confirmed.

## Positioning

EduAltTech connects technology and creative arts education with working mentors, live online and partner-school classrooms, project feedback, certificates, and free structured notes. The mechanism is mentored practice across both professional and alternate education tracks, not a generic course marketplace.

Inferred from the repository and request; not separately confirmed.

## Operating Context

Public course discovery, open resource reading, account creation, enrollment, payments, learner dashboards, mentor teaching workspaces, school partnerships, and admin management. The homepage must serve anonymous visitors while remaining compatible with signed-in redirects and live course data.

## Capabilities and Constraints

- Existing Next.js frontend with public routes, authenticated dashboard routes, Supabase data, payments, and course APIs.
- Existing public course catalog and open resource library.
- Existing learner, mentor, and admin workflows that must remain intact.
- Existing brand tokens, logo, classroom photography, MSME recognition imagery, and partner-school assets.
- No invented metrics, testimonials, pricing claims, or partner claims.
- Undecided: whether the homepage should be treated as a Persuade surface in every future round; this round proceeds as a Persuade/Experience surface.

## Brand Commitments

- Name: EduAltTech.
- Brand colors and tokens are defined in `frontend/src/app/tokens.css`.
- Visual identity should use the existing emerald/ink/sage palette and locally available typefaces.
- Existing copy references MSME registration, verified certificates, partner schools, practical tracks, and free open notes.

## Evidence on Hand

- `frontend/public/media/brand/logo.svg` and `logo.png`
- `frontend/public/media/photos/` classroom imagery
- `frontend/public/media/logos/msme-seeklogo.png`
- `frontend/src/app/tokens.css`
- `DESIGN.md`
- Live public course data through `/courses`

## Product Principles

- Show the learning mechanism, not just marketing claims.
- Make the first action obvious and the next step reversible.
- Keep trust evidence concrete and sourced from real assets.
- Treat technology and creative arts as equal tracks.
- Keep open resources visible as a low-friction entry point.

## Accessibility & Inclusion

The existing project uses visible focus states, reduced-motion handling, semantic headings, and responsive layouts. Preserve these in the redesign.
