# Codebase Map — Baltic Foot

> Keep this file up to date. Update it as part of every `/phase-complete`.
> Purpose: orient a new agent/session without requiring full tree exploration.

---

## Canonical patterns

Read **one** of these before writing the corresponding code type — don't read the whole file, just use it as the pattern reference.

| Task | Read this | Key thing it shows |
|------|-----------|--------------------|
| New lib helper | `src/lib/bookingActions.ts` | Result-type union, typed collection constants, fire-and-forget notifications |
| New admin API route | `src/app/(app)/api/admin/bookings/[id]/confirm/route.ts` | `parseAdminRequest` usage, thin handler pattern |
| New public API route | `src/app/(app)/api/booking-requests/route.ts` | Input validation, `force-dynamic`, error shape. Never put one at `/api/<collection slug>` (see gotchas) |
| New AfterFields widget | `src/components/admin/BookingActions.tsx` | `useDocumentInfo`, inline styles (not Tailwind), `router.refresh()` |
| New AfterDashboard widget | `src/components/admin/WeekSchedule.tsx` | `useEffect` fetch with `AbortController`, inline styles, registered via `admin.components.afterDashboard` + `importMap.ts` |
| Integration test | `src/lib/bookingActions.test.ts` | `beforeAll` payload init, `afterEach` cleanup, far-future dates |
| Sending notifications | `src/lib/bookingActions.ts` lines 44–65 | `findGlobal` for clinic settings, `void sendEmail(...)` pattern |
| New Server Component page | `src/app/(app)/paslaugos/[slug]/page.tsx` | `force-dynamic`, `generateMetadata`, Payload fetch |
| Lexical rich text rendering | `src/app/(app)/blog/[slug]/page.tsx` | `import { RichText } from '@payloadcms/richtext-lexical/react'`, pass `data={post.body}` |

---

## Known gotchas

- **Collection slug type casts** — Payload's generated `CollectionSlug` type may not include new collections until `generate:types` runs. Use typed constants: `const BOOKINGS = 'bookings' as const` then `collection: BOOKINGS as any`.
- **Payload relationship depth** — `payload.find()` defaults to `depth: 2`, returning full nested objects. Use `depth: 0` when you only need IDs (e.g. asserting `log.user === userId` in tests).
- **Notification env is read lazily** — `notifications/email.ts` and `notifications/sms.ts` both read `BREVO_API_KEY` (one Brevo account for email + SMS) inside the send function (not at module load), so importing them needs no env. Tests mock `sendEmail`/`sendSms` rather than hitting a provider. (Email migrated from Resend to Brevo; the old `RESEND_API_KEY`-at-import gotcha no longer applies.)
- **Two test runs** — `npm test` is Šiauliai; `npm run test:vilnius` runs `*.vilnius-db.test.ts` as Vilnius against its own DB (`podologija_vilnius_test`, override with `VILNIUS_TEST_DATABASE_URI`). Run both.
- **`slotIntervalMinutes` is a string** — stored as `'30'`/`'60'` select in Postgres. Always `parseInt()` before arithmetic.
- **`endTime` on Bookings** — computed server-side via `beforeChange` hook, typed `string | null`. Null-guard with `flatMap` or `??` before use.
- **Admin UI styling** — Payload admin doesn't reliably pick up Tailwind classes. Use inline `style={{ }}` with `var(--theme-*)` CSS variables (see `BookingActions.tsx`).
- **`formatDateLT`** — lives in `src/lib/format.ts`. Don't add it elsewhere.
- **CRLF on this devcontainer** — WSL2/Windows writes CRLF to the working tree. `.gitattributes` normalises on commit. Always `git add <specific files>` — never `git add .` — to avoid staging line-ending-only noise.

- **Never add a route at a collection's URL** — Payload's REST API is the catch-all `/api/[...slug]`, and Next prefers a more specific file, so `src/app/(app)/api/<slug>/route.ts` takes that collection's list, create and bulk operations away from the admin. `src/app/(app)/api/routeShadowing.test.ts` fails on it. `/api/reviews` is the one exception: Payload denies every write on `reviews`.
- **Dev/test DB syncs via Payload `push`, not the migration chain** — booting payload (incl. vitest) reconciles schema via dev push. A collection rename/drop makes push ask an **interactive** "create or rename?" question that **hangs** under `docker exec` (no TTY). To land a schema change for the test loop, apply the transition SQL directly (`psql`, mirroring Payload's deterministic table/index naming) so push sees no diff — then commit a hand-written migration file (modelled on an existing one) as the **prod** artifact. The migration files are for prod (`payload migrate`); they are not what syncs the dev DB.

---

## Route → File

| URL | File | Rendering |
|-----|------|-----------|
| `/` | `src/app/(app)/page.tsx` | Dynamic (fetches Services + ClinicSettings) |
| `/paslaugos/[slug]` | `src/app/(app)/paslaugos/[slug]/page.tsx` | Dynamic (`force-dynamic`) |
| `/blog` | `src/app/(app)/blog/page.tsx` | Dynamic (fetches published posts) |
| `/blog/[slug]` | `src/app/(app)/blog/[slug]/page.tsx` | Dynamic (`force-dynamic`), 404 on draft/missing |
| `/privatumo-politika` | `src/app/(app)/privatumo-politika/page.tsx` | Dynamic (`force-dynamic`), Lithuanian GDPR policy; reviews and gift voucher sections (colocated) where those features are on |
| `/sitemap.xml` | `src/app/sitemap.ts` | Auto-generated; active services + published posts (+ `/atsiliepimai` when `profile.reviews`, `/dovanu-kuponai` while gift vouchers are on sale) |
| `/robots.txt` | `src/app/robots.ts` | Allow all, disallow `/admin` |
| `/rezervacija` | `src/app/(app)/rezervacija/page.tsx` | Dynamic, reads `?service=` param |
| `/atsiliepimai` | `src/app/(app)/atsiliepimai/page.tsx` (+ colocated `ReviewsDisclosure.tsx`, `page.module.css`) | Dynamic (`force-dynamic`); published reviews per active Specialistas, 10/page, `?<firstname>=N` paging per Specialistas, anchors `#kaip-tvarkome` + `#specialistas-<id>`; indexable, in sitemap + footer; 404 unless `profile.reviews` |
| `/atsiliepimai/rasyti` | `src/app/(app)/atsiliepimai/rasyti/page.tsx` (+ colocated `ReviewForm.tsx`) | Dynamic; review form, `?specialistas=<practitioner id>` preselects; 404 unless `profile.reviews` |
| `/atsiliepimai/atsaukti-sutikima` | `src/app/(app)/atsiliepimai/atsaukti-sutikima/page.tsx` (+ colocated `WithdrawConsent.tsx`) | Dynamic, `noindex`, `no-referrer`; Sutikimo atšaukimas page linked from the receipt email. Token is in the URL **fragment** (`#<token>`), read client-side; opening the page erases nothing — only the confirm button POSTs to `/api/reviews/withdraw`; 404 unless `profile.reviews` |
| `/dovanu-kuponai` | `src/app/(app)/dovanu-kuponai/page.tsx` (+ colocated `OrderForm.tsx`) | Dynamic, indexable; order form and payment confirmation; 404 unless `loadGiftVoucherOffer` finds sales open |
| `/dovanu-kuponai/taisykles` | `src/app/(app)/dovanu-kuponai/taisykles/page.tsx` | Dynamic; gift voucher terms; 404 unless `profile.giftCards` and `giftVouchers.sellerIdentity` are set |
| `/dovanu-kuponai/atsisakyti` | `src/app/(app)/dovanu-kuponai/atsisakyti/page.tsx` (+ colocated `WithdrawalForm.tsx`) | Dynamic, `noindex`; two-step withdrawal, `?numeris=` fills in the number; 404 where the terms are |
| `/admin/[[...segments]]` | `src/app/(payload)/admin/[[...segments]]/page.tsx` | Payload admin UI |
| `/api/availability` | `src/app/(app)/api/availability/route.ts` | `force-dynamic`, GET only |
| `/api/availability/dates` | `src/app/(app)/api/availability/dates/route.ts` | `force-dynamic`, GET only, `?service=&from=&days=&option=` → dates with a free slot |
| `/api/booking-requests` | `src/app/(app)/api/booking-requests/route.ts` | `force-dynamic`, POST only; the public widget's submit → `createBooking`. `/api/bookings` is Payload's own endpoint, used by the admin |
| `/api/reviews` | `src/app/(app)/api/reviews/route.ts` | `force-dynamic`, POST only; per-IP rate limit (3/h) → `submitReview`; `201 {ok:true}` (also for a honeypot drop), `429` when limited |
| `/api/reviews/withdraw` | `src/app/(app)/api/reviews/withdraw/route.ts` | `force-dynamic`, **POST only** (no GET, so a link preview can't erase) `{ token }` → `withdrawConsent`; `200 {ok:true}`, or the same neutral `404` for unknown/used/missing/malformed token |
| `/api/gift-voucher-withdrawals` | `src/app/(app)/api/gift-voucher-withdrawals/route.ts` | `force-dynamic`, POST only; per-IP rate limit (10/h) → `previewWithdrawal` `{preview}`, or with `confirm: true` → `confirmWithdrawal` `{receipt}`; 404 unless `profile.giftCards` |
| `/api/gift-voucher-orders` | `src/app/(app)/api/gift-voucher-orders/route.ts` | `force-dynamic`, POST only; per-IP rate limit (5/h) → `placeGiftVoucherOrder`; `201 {order}` (`order: null` for a honeypot drop), `404` while sales are closed |
| `/api/admin/bookings/[id]/confirm` | `src/app/(app)/api/admin/bookings/[id]/confirm/route.ts` | POST, requires Payload session |
| `/api/admin/bookings/[id]/reject` | `src/app/(app)/api/admin/bookings/[id]/reject/route.ts` | POST, requires Payload session |
| `/api/admin/bookings/[id]/cancel` | `src/app/(app)/api/admin/bookings/[id]/cancel/route.ts` | POST, requires Payload session |
| `/api/admin/reviews/[id]/remove` | `src/app/(app)/api/admin/reviews/[id]/remove/route.ts` | POST `{ reason, note? }`, requires Payload session → `removeReview` (`author_withdrawal` erases) |
| `/api/admin/reviews/[id]/restore` | `src/app/(app)/api/admin/reviews/[id]/restore/route.ts` | POST, requires Payload session → `restoreReview` |
| `/api/admin/gift-vouchers/[id]/paid` | `src/app/(app)/api/admin/gift-vouchers/[id]/paid/route.ts` | POST, requires Payload session → `markGiftVoucherPaid`; `200 {voucher, coupon: 'sent'\|'failed'\|'no_email'}`; 404 unless `profile.giftCards` |
| `/api/admin/gift-vouchers/[id]/resend` | `src/app/(app)/api/admin/gift-vouchers/[id]/resend/route.ts` | POST, requires Payload session → `resendGiftVoucher`; same answer as `paid` |
| `/api/admin/gift-vouchers/[id]/pdf` | `src/app/(app)/api/admin/gift-vouchers/[id]/pdf/route.ts` | GET, requires Payload session → `giftVoucherPdf`; the coupon as a download |
| `/api/admin/gift-vouchers/[id]/redeem` | `src/app/(app)/api/admin/gift-vouchers/[id]/redeem/route.ts` | POST, requires Payload session → `redeemGiftVoucher`; 404 unless `profile.giftCards` |
| `/api/admin/gift-vouchers/[id]/withdraw` | `src/app/(app)/api/admin/gift-vouchers/[id]/withdraw/route.ts` | POST, admin session → `withdrawForBuyer`; `200 {receipt}` |
| `/api/admin/gift-vouchers/[id]/refunded` | `src/app/(app)/api/admin/gift-vouchers/[id]/refunded/route.ts` | POST, admin session → `markGiftVoucherRefunded` |
| `/api/admin/schedule` | `src/app/(app)/api/admin/schedule/route.ts` | GET, requires Payload session, `?from=YYYY-MM-DD&days=1-14` |
| `/api/contact` | `src/app/(app)/api/contact/route.ts` | POST only, no auth, no DB writes |
| `/api/cron/reminders` | `src/app/(app)/api/cron/reminders/route.ts` | GET, `Authorization: Bearer <CRON_SECRET>`, returns `{ sent, failed }` |
| `/api/cron/retention` | `src/app/(app)/api/cron/retention/route.ts` | GET, `Authorization: Bearer <CRON_SECRET>`, deletes bookings older than 730 days, then (where `profile.reviews`) purges `removed` reviews past the 30-day restore window via `purgeRemovedReviews`, then (where `profile.giftCards`) `runGiftVoucherMaintenance`; returns `{ deleted, purged, giftVouchers? }` |
| `/api/sms/action` | `src/app/(app)/api/sms/action/route.ts` | POST `{ token, action }`, link-page confirm/cancel. Vilnius-only (404 when `profile.sms` false) |
| `/api/[...slug]` | `src/app/(payload)/api/[...slug]/route.ts` | Payload REST + GraphQL |

**Route groups:**
- `src/app/(app)/` — public site (own layout: fonts, metadata)
- `src/app/(payload)/` — Payload admin + API (own layout: `@payloadcms/next/css`)

---

## Payload Collections & Globals

| Slug | File | Key fields |
|------|------|------------|
| `users` | `src/collections/Users.ts` | `name`, `email`, `role` (admin\|staff) |
| `services` | `src/collections/Services.ts` | `name`, `slug`, `price`, `priceVeneta` (Šiauliai), `priceFrom`, `priceTo`, `priceNote`, `duration` (min), `durationTo` + `order` + `category` (Vilnius: price-list heading), `options[]` + `optionsQuestion` (Vilnius: price and time by nail count, `src/lib/serviceOptions.ts`; once set they replace the service's own price and duration), `description`, `shortDescription`, `icon`, `active` |
| `blog-posts` | `src/collections/BlogPosts.ts` | `title`, `slug` (auto), `body` (Lexical), `status` (published\|draft), `publishedAt` |
| `bookings` | `src/collections/Bookings.ts` | `service` (rel), `serviceOption` + `serviceOptionPrice` + `serviceOptionDuration` (Vilnius: snapshot of the chosen option), `date`, `timeSlot`, `endTime` (computed: `durationOverride ?? serviceOptionDuration ?? service.duration`), `status` (pending\|confirmed\|rejected\|cancelled), `patientName/Phone/Email`, `gdprConsent`, `source`; **Vilnius-only (profile-gated, nullable cols on both):** `practitioner`, `client`, `smsActionToken` + `patientConfirmedAt` (`profile.sms`) |
| `availability-windows` | `src/collections/AvailabilityWindows.ts` | `date`, `startTime`, `endTime`, `note`, `createdBy` (rel → users) — open windows (**Darbo laikai**); default-closed availability model |
| `audit-log` | `src/collections/AuditLog.ts` | `user` (rel), `action` (confirmed\|rejected\|cancelled\|rescheduled\|slot_blocked\|slot_unblocked), `booking` (rel, optional), `note` — **read-only in admin** |
| `media` | `src/collections/Media.ts` | Upload collection, 5 MB limit, stored in `/public/media` |
| `practitioners` | `src/collections/Practitioners.ts` | `name`, `photo` (rel → media), `title`, `bio`, `credentials`, `order`, `active`, `excludedServices` (hidden unless `multiPractitioner`), `user` (rel → users) — **Specialistai**; `beforeDelete` blocks deleting one who has reviews (LT "pažymėkite neaktyviu"); registered when `multiPractitioner \|\| reviews` (`registersPractitioners` in `src/lib/profile.ts`). Šiauliai: Veneta + Lina seeded as review targets only (`seeds/siauliai.ts`); `About.tsx` still hardcoded |
| `reviews` | `src/collections/Reviews.ts` | `practitioner` (rel, required), `firstName`, `surname`/`email` (private), `text`, `status` (published\|removed\|erased), `consentAt`, `consentVersion`, `withdrawalTokenHash` (hidden, never readable), `removedAt/By`, `removalReason` (6 grounds), `removalNote`, `restoredAt/By` — **Atsiliepimai**; registered when `profile.reviews`. Create/update/delete all `false` through Payload (only `src/lib/reviews.ts` creates, via local API; only `src/lib/reviewModeration.ts` removes/restores/erases, blanking through `src/lib/reviewErasure.ts`); read = logged-in staff; `reviewActions` ui field renders `ReviewActions` |
| `gift-vouchers` | `src/collections/GiftVouchers.ts` | Dovanų kuponai, registered only under `profile.giftCards` (Vilnius). `number` (PD-2026-001, automatic when blank), `status` (awaiting_payment\|active\|redeemed\|expired\|lapsed\|withdrawn), `amount`, `recipientName`, `buyerName`/`buyerEmail`, `paymentMethod`, `orderedAt`, `validUntil`, `source` (online\|staff), plus who/when stamps. No delete; status changes only via `src/lib/giftVouchers.ts` |
| `clinic-settings` | `src/globals/ClinicSettings.ts` | `clinicName`, `phone`, `email`, `address`, `workingHoursStart/End` (**advertising-only** since the inversion), `slotIntervalMinutes` ('15'\|'30'\|'60'), `openDays` (**advertising-only**); group `giftVouchers` (hidden off Vilnius): `payee`, `iban`, `sellerIdentity`, `validUntil`, `amounts[]`, `alertEmails[]` |

**How to fetch in a Server Component:**
```ts
const payload = await getPayload({ config: configPromise })
const services = await payload.find({ collection: 'services', where: { active: { equals: true } } })
const settings = await payload.findGlobal({ slug: 'clinic-settings' })
```

---

## Component Inventory

All components live in `src/components/`. Each has a co-located `.module.css`.

| Component | What it does | Notable props |
|-----------|-------------|---------------|
| `Navigation` | Top nav bar — server wrapper reading the profile's `site.wordmark`, renders `NavigationClient` (Baltic Foot logo image when no wordmark); adds „Dovanų kuponai“ while gift vouchers are on sale | none |
| `Hero` | Homepage hero section | `phone: string` |
| `Services` | Šiauliai price list: layout and wording from `lib/services-catalog.ts`, prices from the DB rows (matched by `slug`) | `services: Service[]` |
| `About` | About section | `phone: string` |
| `Contact` | Contact section | `phone`, `email`, `address`, `hoursDisplay`, `mapUrl` (profile `site.mapUrl`) |
| `Footer` | Site footer; "Atsiliepimai" nav link when `profile.reviews`, „Atsisakyti sutarties čia“ where gift voucher terms are up (async, server-rendered only) | `phone`, `email`, `address`, `workingHoursStart`, `workingHoursEnd`, `openDays: string[]` |
| `Trust` | Trust signals strip | none |
| `Quote` | Pull-quote block | none |
| `Gallery` | Photo gallery | `items?` (defaults to the Šiauliai photos) |
| `vilnius/*` | **Vilnius (PODOTORIUM) homepage only** — `VilniusHomepage` (composition, rendered by `page.tsx` when `profile.key === 'vilnius'`), `VilniusHero`, `VilniusAbout`, `VilniusServices` (price table from the admin's `services`), `VilniusHowToBook`, `VilniusFaq`, `VilniusLocation` + `MapEmbed` (click-to-load Google map). Images in `public/images/vilnius/` | — |
| `ReviewsSection` | Homepage "Atsiliepimai" — one column per active Specialistas (3 newest + count, "Visi N →" when > 3, write button), one-line disclosure link; async Server Component, rendered only under `profile.reviews` | none |
| `BookingWizard` | Multi-step booking form; calendar enables/accents only dates with a free slot (`/api/availability/dates`), auto-jumps to + preselects the next open day (today included while it has later times), phone CTA when none; a 409 on submit returns to step 2 with fresh times; a service with `options` asks which one before the date, and „Nežinau“ (its own service, `UNKNOWN_SERVICE_SLUG`) reserves an hour | `services`, `preselectedSlug?`, `phone`, `askNotes?` (off on Vilnius) |
| `BookingActions` | Payload admin `AfterFields` — confirm/reject/cancel buttons | rendered via `admin.components.edit.AfterFields` in `Bookings` collection |
| `ReviewActions` | Payload admin — Pašalinti (required ground select + optional note; the *Autoriaus atšaukimas* ground erases at once, with a confirm and no note) / Grąžinti (only within 30 days) / on a `removed` review, "Ištrinti dabar (autoriaus atšaukimas)"; hidden for non-admins and on reviews about the user's own Specialistas | `ui` field `reviewActions` in `Reviews` collection |
| `GiftVoucherActions` | Payload admin — „Pažymėti apmokėtu“, „Panaudoti“, send/resend, „Atsisiųsti PDF“, „Atsisakyti pirkėjo prašymu“ and „Pažymėti grąžintu“ on a gift voucher, or why it can’t be used (`ui` field on `gift-vouchers`) | none (Payload hooks) |
| `GiftVoucherTerms` | Gift voucher terms, on the page or in an email (`variant="email"` adds inline styles) | `terms: TermsSection[]`, `variant?` |
| `WeekSchedule` | Payload admin `AfterDashboard` — 7-day widget: open windows (blue) + confirmed bookings (green); empty days show **Uždaryta** | registered via `admin.components.afterDashboard` in `payload.config.ts` |
| `ScrollRevealInit` | Mounts scroll-reveal animations | none |

**Footer nav links** use site-wide `<Link>` routes (`/`, `/#paslaugos`, `/blog/`, `/rezervacija/`).

---

## Data Flow Pattern (Server Components)

```
Request → Next.js Server Component
  → getPayload({ config: configPromise })
  → payload.find() / payload.findGlobal()
  → props passed down to Client Components
  → Client Components marked 'use client' only where needed (BookingWizard, Services click handlers)
```

Pages use `export const dynamic = 'force-dynamic'` where data must reflect Payload changes immediately on reload (service pages, rezervacija).

---

## Key Conventions

- **CSS**: CSS Modules per component (`Component.module.css`). Global tokens in `src/app/globals.css`.
  - Tokens: `--sand`, `--stone`, `--terra`, `--sage`, `--cream`, `--soil`
  - Utility classes: `container`, `btn btn-primary`, `btn btn-ghost`, `section-label`, `reveal`, `reveal-delay-{1-4}`
  - Fonts: `var(--font-dm-sans)` (body), `var(--font-cormorant)` (headings/display numbers)

- **SEO per service page**: SEO titles/descriptions live in a static `SEO` map in `paslaugos/[slug]/page.tsx` — not in Payload. They match the keyword brief exactly and should not be changed without updating the keyword strategy.

- **Slug generation**: `BlogPosts` slugs auto-generated from title via `beforeValidate` hook with Lithuanian transliteration. `Services` slugs are set manually at seed time.

- **AuditLog**: `access.create/update/delete` return `false` — written programmatically only.

- **Seed pattern**: `onInit` in `payload.config.ts` seeds users (if 0), ClinicSettings (if no `clinicName`), Services (if 0; never overwritten after that, the admin owns prices). Idempotent.

- **Dev container**: PostgreSQL runs inside the container. `DATABASE_URI` and `PAYLOAD_SECRET` injected via `devcontainer.json` `remoteEnv`. No `.env` needed on host.

---

## Lib API reference

### `src/lib/constants.ts`
```ts
SITE_URL: string   // process.env.NEXT_PUBLIC_SITE_URL || resolveProfile().site.siteUrl (Šiauliai: podologija-siauliai.lt)
LT_MONTHS: string[]
LT_DAYS: string[]
formatDate(d: Date): string   // "15 Balandis 2026 (pirmadienis)"
```

### `src/lib/format.ts`
```ts
formatDateLT(isoDate: string): string        // "2026-04-15" → "2026 m. balandžio 15 d."
formatDuration(minutes: number): string      // 90 → "1,5 val."
formatMonthYearLT(input: string | Date): string // "2026-12-14" / ISO timestamp (read in Europe/Vilnius) → "2026 m. gruodis"
```

### `src/lib/clinicTime.ts` (pure, also used by the wizard)
```ts
clinicNow(now?: Date): { date: string, minutes: number }        // Europe/Vilnius wall clock
isUpcoming(date: string, time: string, now?: Date): boolean     // false once the slot has started
```

### `src/lib/availability.ts`
```ts
getAvailability(payload, date: string, serviceSlug: string, profile?, practitionerId?, now?: Date, optionLabel?): Promise<AvailabilityResult>
// AvailabilityResult = { slots: { time: string, available: boolean }[] } | { error: string, status: 400|404 }
```
Algorithm (**default-closed**): bookable slots come ONLY from open windows (`availability-windows`). For each window, candidate starts snap to the clock grid (multiples of `slotIntervalMinutes`); a slot is emitted when `[slot, slot+duration)` fits fully inside the window and overlaps no PENDING/CONFIRMED booking. Slots that have already started (clinic time) are left out, in both schedule modes. No windows on a date → no slots. `workingHours`/`openDays` no longer gate availability.
```ts
getAvailableDates(payload, from: string, days: number, serviceSlug: string, profile?, practitionerId?, now?: Date, optionLabel?): Promise<AvailableDatesResult>
// AvailableDatesResult = { dates: string[] } | { error: string, status: 400|404 }
```
Returns the dates in `[from, from+days)` that have ≥1 **free** slot for the service (batched — 2 queries, computed in memory; shares `computeDaySlots` with `getAvailability`). Powers the booking calendar: enable/accent only bookable days and auto-jump to the next open one.

### `src/lib/bookings.ts`
```ts
createBooking(payload, input: CreateBookingInput, profile?, now?: Date): Promise<CreateBookingResult>
// CreateBookingResult = { booking: { id, date, timeSlot, serviceName } } | { error: string, status: 400|404|409 }
```
Validates → re-checks availability (409 if the slot is taken or has started) → creates `pending` booking → fire-and-forget notifications.

### Gift vouchers

- `src/lib/giftVoucherRules.ts` (pure, shared with the admin) — statuses, `nextVoucherNumber`, `parseVoucherNumber`, `isOnlineAmount` (20–500), `isValidIban`/`formatIban`, `vilniusDay`/`storedDay`, `addDays`, `salesOpen`, `validateVoucherOrder` (order form and server), `payRefusal`, `redeemRefusal`, `withdrawalRefusal`/`onlineWithdrawalRefusal`, `refundRefusal` (LT reason or null), `withdrawalLastDay`, `validateWithdrawal`
- `src/lib/giftVoucherCreate.ts` — `prepareNewVoucher(data, req)`, the create hook: origin, first status, valid-until date, payment deadline (online), number (under an advisory lock)
- `src/lib/giftVoucherOrder.ts` — `loadGiftVoucherOffer(payload)` → what the order page may show, or null while sales are closed; `placeGiftVoucherOrder(payload, input)` → `{ order } | { error, status, fieldErrors? }`, then the buyer email and alerts to `giftVouchers.alertEmails`
- `src/lib/giftVouchers.ts` — `changeVoucher(payload, id, refusalFor, change)`: every status change goes through it (row lock, check, write); `redeemGiftVoucher`, `markGiftVoucherPaid(payload, id, userId)` → `{ voucher, coupon? } | { error, status }`; also `resendGiftVoucher(payload, id)` and `giftVoucherPdf(payload, id)`
- `src/lib/giftVoucherWithdrawal.ts` — `previewWithdrawal`, `confirmWithdrawal` (buyer: number + email), `withdrawForBuyer`, `markGiftVoucherRefunded` (staff); sends the buyer's confirmation and the alert
- `src/lib/giftVoucherMaintenance.ts` — `runGiftVoucherMaintenance(payload, now?)` → `{ lapsed, expired, blanked, deleted }`; daily, from the retention cron. `closedDay` in the rules file decides when a coupon closed
- `src/lib/giftVoucherCoupon.ts` — `buildCouponPdf`, `deliverCoupon` (emails it, stamps `couponSentAt`, never throws), `deliverStaffSale` (create hook), `withdrawalUrl(number)`
- `src/lib/giftVoucherPdf/` — `renderGiftVoucherPdf(data)` → one A5 landscape page; import it dynamically. Fonts are colocated
- `src/lib/giftVoucherTerms.ts` — `giftVoucherTerms(values)`: the one source of the terms text (page and order email); `loadGiftVoucherTerms(payload)` → sections filled from the settings, or null where they must not be shown

### `src/lib/reviewRules.ts` (pure — shared by the review form and `submitReview`)
```ts
validateReviewInput(input: ReviewInput): { ok: true, value } | { ok: false, errors: ReviewFieldErrors }  // LT messages keyed by field
containsLink(text: string): boolean             // scheme / www. / bare domain on a TLD allow-list
formatReviewerName(firstName, surname): string  // "Rūta Ž."
normaliseReviewEmail(email: string): string     // trim + lowercase
REVIEW_TEXT_MIN = 20, REVIEW_TEXT_MAX = 1000
REVIEW_CONSENT_TEXTS, REVIEW_CONSENT_VERSION    // bump the version whenever a consent text changes
REVIEW_REMOVAL_REASONS, REVIEW_STATUSES          // select options (schema + R4)
isRemovalReason(v): boolean                      // one of the six grounds (no "kita")
REVIEW_RESTORE_WINDOW_DAYS = 30
isWithinRestoreWindow(removedAt, now?): boolean  // now < removedAt + 30 d
mayModerateReview({ role, userId, practitionerUserId }): boolean  // admin, and not her own Specialistas
```

### `src/lib/reviewModeration.ts`
```ts
removeReview(payload, id, userId, reason, note?): Promise<ReviewModerationResult>
restoreReview(payload, id, userId): Promise<ReviewModerationResult>
// ReviewModerationResult = { review: { id, status } } | { error, status: 400|403|404|409 }
withdrawConsent(payload, token: unknown): Promise<{ ok: true } | { error, status: 404 }>
WITHDRAWAL_NOT_FOUND_MESSAGE  // the one neutral answer for unknown/used/malformed tokens
```
Remove: ground check (400) → self-exclusion (403) → `author_withdrawal`: from `published` or `removed` (409 otherwise) → `erased` via `blankReviewContent`, `removedBy` = staff; other grounds: `published` only (409) → `removed` + `removedAt/By`, `removalReason`, `removalNote`. Restore: self-exclusion → `removed` only, content not blanked by the purge, within 30 days (409) → `published`, removal fields cleared, `restoredAt/By` set (an `erased` review is never restorable). Withdraw: hash token → `published`/`removed` review with that hash → `erased`, blanked (token hash too, so single-use), `removedBy` null, `removalReason` `author_withdrawal`. No AuditLog, no emails.

### `src/lib/reviewErasure.ts` (shared by R5 withdrawal and R6 purge)
```ts
blankReviewContent(payload, id, tombstone?: { status?, removedAt?, removedBy?, removalReason? }): Promise<{ id, status }>
blankedPersonalContent(): Record<ReviewPersonalField, null>   // pure
REVIEW_PERSONAL_FIELDS = firstName, surname, email, text, removalNote, withdrawalTokenHash
```
One local-API write: personal fields → null, plus any tombstone fields given. Keeps `practitioner`, dates, `status`, `removalReason`, `removedBy`, `consentAt`, `consentVersion`.

### `src/lib/reviewPurge.ts`
```ts
purgeRemovedReviews(payload, now?): Promise<number>  // count purged
```
`removed` reviews with `removedAt` older than `REVIEW_RESTORE_WINDOW_DAYS` that still hold personal content → `blankReviewContent` (R5's shared helper in `reviewErasure.ts`). Status stays `removed`; the row is kept indefinitely as a tombstone. Run daily by `/api/cron/retention`.

### `src/lib/reviews.ts`
```ts
submitReview(payload, input: SubmitReviewInput): Promise<SubmitReviewResult>
// SubmitReviewResult = { review: { id | null } } | { error, status: 400|404|409, fieldErrors? }
generateWithdrawalToken(): { token, hash }   hashWithdrawalToken(token): string  // SHA-256 hex
withdrawalUrl(token): string  // `${SITE_URL}/atsiliepimai/atsaukti-sutikima#<token>`
```
Honeypot → fake success (id null, nothing stored) → input rules → active Specialistas → one `published` per normalised email per Specialistas (409) → create `published` with `consentAt`/`consentVersion`/token hash → fire-and-forget `review-published` receipt (raw token in the link) to the reviewer + `new-review-alert` to `notificationEmails`.

### `src/lib/reviewQueries.ts` (the only public read path for reviews)
```ts
getHomepageReviewGroups(payload): Promise<ReviewGroup[]>          // 3 newest + count per active Specialistas
getReviewPageGroups(payload, pages?: Record<id, n> | (specialists) => Record<id, n>): Promise<ReviewPageGroup[]>  // 10/page, clamped
// ReviewGroup = { specialist: { id, name, photo: { url, alt } | null }, count, reviews: { id, reviewerName ("Vardas P."), text, createdAt }[] }
// ReviewPageGroup = ReviewGroup & { page, totalPages }
HOMEPAGE_REVIEWS_PER_SPECIALIST = 3, REVIEWS_PER_PAGE = 10
```
`published` only, active Specialistai by `order`, newest first; fixed 3 queries (practitioners → id/practitioner/createdAt index → hydrate shown reviews).

### `src/lib/reviewPaging.ts` (pure)
```ts
reviewPageParamKeys(specialists): Map<id, key>   // "veneta", "lina"; shared first name → "lina-4"
readReviewPages(searchParams, keys): Record<id, page>
reviewPageHref(current, keys, id, page): string  // "/atsiliepimai?veneta=2&lina=3#specialistas-1" — keeps the others' pages
specialistAnchor(id), REVIEWS_PATH
reviewsCountLabel(n)       // "1 atsiliepimas" / "2 atsiliepimai" / "10 atsiliepimų"
firstNameAccusativeLT(name) // "Veneta Liaudanskienė" → "Venetą"
```

### `src/lib/rateLimiter.ts`
```ts
createRateLimiter({ limit, windowMs, now? }): { hit(key): boolean, size(): number }  // in-memory sliding window
clientIp(headers: Headers): string  // first X-Forwarded-For, else X-Real-IP, else 'unknown'
```

### `src/lib/schedule.ts`
```ts
getSchedule(payload, from: string, days: number): Promise<ScheduleResult>
// ScheduleResult = { days: ScheduleDay[] }
// ScheduleDay = { date: string, bookings: ScheduledBooking[], windows: ScheduledWindow[] }
// ScheduledBooking = { id, patientName, serviceName, timeSlot, endTime }
// ScheduledWindow = { id, startTime, endTime, note }
```
Only CONFIRMED bookings appear. Queries bookings + availability-windows in parallel via `Promise.all`. Days sorted chronologically, entries within each day sorted by time. A day with no windows is "closed" (shown as **Uždaryta** in the dashboard widget).

### `src/lib/reminders.ts`
```ts
sendReminders(payload, tomorrow?: string, profile?): Promise<RemindersResult>
// RemindersResult = { sent: number, failed: number }
selectReminderChannel(profile, { patientPhone }): 'sms' | 'email'   // pure
// getTomorrowVilnius / getTodayVilnius now live in src/lib/time.ts (re-exported here)
```
Queries confirmed bookings for `tomorrow` with `reminderSent=false`. **Ladder (#21): SMS → email → nothing.** `selectReminderChannel` picks SMS when `profile.sms` AND the booking has a phone (Vilnius), else email — so Šiauliai (`sms:false`) always takes the unchanged email branch. The SMS branch stores an `smsActionToken`, builds the confirm/cancel link, and **dynamically imports** `./notifications/sms` so Šiauliai never loads the SMS module (dead code-path). Sets `reminderSent=true` on success. `tomorrow`/`profile` are test seams.

### `src/lib/bookingActions.ts`
```ts
confirmBooking(payload, bookingId: number, userId: number): Promise<BookingActionResult>
rejectBooking(payload, bookingId: number, userId: number, reason: string): Promise<BookingActionResult>
cancelBooking(payload, bookingId: number, userId: number): Promise<BookingActionResult>
// BookingActionResult = { booking: { id, status } } | { error: string, status: 400|403|404|409 }
```
Each: validates state transition → updates booking → writes AuditLog → fire-and-forget notifications.

### `src/lib/notifications/`
```ts
sendEmail(template: EmailTemplate, to: string, data: EmailData): Promise<void>
```
Catches and logs — never rethrows. `EmailTemplate` = `'booking-received' | 'booking-confirmed' | 'booking-rejected' | 'booking-cancelled' | 'booking-reminder' | 'new-booking-alert' | 'booking-cancelled-alert' | 'contact-enquiry-alert' | 'new-review-alert' | 'review-published' | 'gift-voucher-order' | 'gift-voucher-order-alert' | 'gift-voucher-coupon' | 'gift-voucher-withdrawal' | 'gift-voucher-withdrawal-alert'`. Returns whether the mail service accepted the message; an optional 4th argument adds attachments.

### `src/app/(app)/api/admin/parseAdminRequest.ts`
```ts
parseAdminRequest(request, params): Promise<{ payload, userId: number, id: number, bookingId: number } | { response: NextResponse }>
```
Authenticates via `payload.auth()`, requires `role: 'admin'`, parses `[id]` param. Check `'response' in result` to short-circuit on 401/403/400.

### `src/lib/access.ts`
```ts
isAdmin(user): boolean
adminOnly, loggedIn, adminOrSelf: Access   // collections and globals
adminOnlyField: FieldAccess
```
Role checks for every collection, global and admin route. `staff` edits site content and never sees patient data. A new collection needs its own `access` and a row in `access.test.ts`. The full role table is asserted there.

---

## Test conventions

- **Dates**: always far-future (year 2099) to avoid collisions with real clinic data
- **Run** (devcontainer only): `npx vitest run <file>` — notification providers are mocked, so no API keys are needed; integration tests need the in-container Postgres (`DATABASE_URI`/`PAYLOAD_SECRET` from `devcontainer.json`).
- **DB cleanup**: `afterEach` deletes test records by the test date field
- **Audit-log queries**: use `depth: 0` to get IDs, not populated objects
- **Config**: `fileParallelism: false` in `vitest.config.ts` — integration tests share a real DB
- **From a git worktree** (`.claude/worktrees/<name>`, which the devcontainer sees under `/workspaces/podologija/.claude/worktrees/`): run the main checkout's binaries with the worktree as cwd, e.g. `docker exec -w <worktree> <container> sh -c 'DATABASE_URI=postgresql://postgres@localhost:5432/<scratch_db> PAYLOAD_SECRET=… RESEND_API_KEY=test /workspaces/podologija/node_modules/.bin/vitest run'`. Use a scratch DB (`createdb`) so the worktree's schema push never touches the shared `podologija` dev DB. From Git Bash, set `MSYS_NO_PATHCONV=1` or `-w` gets mangled.

---

## Notification Layer (`src/lib/notifications/`)

| File | Purpose |
|------|---------|
| `email.ts` | `sendEmail(template, to, data)` — renders + sends via Resend singleton |
| `types.ts` | `EmailTemplate` union, `EmailData` variants |
| `styles.ts` | Shared inline style tokens for all email templates |
| `templates/` | 15 React Email components (received, confirmed, rejected, cancelled, reminder, new-booking alert, cancelled alert, contact enquiry alert, new-review alert, review-published receipt, gift voucher order, gift voucher order alert, gift voucher coupon, withdrawal, withdrawal alert) |
| `smoke-test.ts` | Run with `npx tsx src/lib/notifications/smoke-test.ts` — no API keys needed |
| `sms.ts` | `sendSms(to, text)` — Brevo transactional SMS via raw `fetch` (`api-key` header, `BREVO_SMS_SENDER`), returns whether Brevo accepted it, never throws; a refused SMS falls back to the email reminder. Vilnius-only; dynamically imported from `sendReminders` so Šiauliai never loads it |
| `sms-templates.ts` | `buildReminderSms(...)` — pure LT SMS body (brand + date/time + confirm/cancel link) |

**Related SMS lib (outside `notifications/`):** `src/lib/patientBookingReply.ts` — `resolvePatientReplyEffect`, `generateActionToken`, `applyPatientReply` (link-only: token lookup → confirm/cancel; a cancel writes no AuditLog row; nothing changes once the visit has started), `findBookingByToken`. Option A is link-only, so there is no SMS-reply parser or inbound webhook.

---

## What's NOT built yet

- `NEXT_PUBLIC_SITE_URL` env var set on Railway — deployment step before go-live
- `BASE_URL` in `sitemap.ts`/`robots.ts` not unified with `SITE_URL` from `constants.ts` — same env var, two names; consolidation deferred
