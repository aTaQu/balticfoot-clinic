# SMS provider comparison — Vilnius appointment-reminder SMS

> **Purpose:** choose the SMS provider for the Vilnius clinic's day-before reminder SMS
> (reminder-ladder ticket #21, SMS build phase). Transactional reminders to Lithuanian
> (+370) mobiles only — no marketing.
> **Status:** decision pending David's sign-off. Nothing built yet.
> **Figures:** per single SMS segment, VAT-excluded unless noted. A 160-char GSM message = 1
> segment; Lithuanian text with `ą č ę ė į š ų ū ž` is UCS-2 → **70 chars/segment**, so a
> typical reminder is 1–2 segments and a long one costs ~2× the per-SMS figures below.

---

## TL;DR — it's a two-way call between Messente and Brevo

The field narrows to two realistic finalists, and the trade-off between them is clean:

- **Brevo SMS** — **same vendor the clinic already uses for email.** One account, the same
  `BREVO_API_KEY` and `api-key` header, one dashboard, one invoice, and — importantly for a
  health-adjacent GDPR story — **no new data processor**: patient names and emails already sit
  with Brevo, so adding phone numbers expands nothing and needs no new DPA. **€0.0428/SMS.**
- **Messente** — **cheapest and cleanest on paper.** €0.0357/SMS, explicit all-EU data
  residency (DE+FI) + ISO 27001, and (per earlier research) **no Lithuania sender-ID
  pre-registration**. The cost: a *second* vendor to set up, fund, and manage, with its own
  two-secret auth.

At this clinic's volume the price difference is trivial (~€1/month at ~150 SMS). So the real
question is **"one vendor or two?"** My lean is **Brevo SMS** — for a single-practitioner
clinic the operational simplicity of one account/key/invoice and one data processor outweighs
Messente's ~€0.007/SMS edge and marginally stronger stated residency. Pick **Messente** if you
specifically value the lowest price, the explicit DE+FI residency guarantee, or the confirmed
no-sender-registration path. Either is a sound choice; both integrate as raw `fetch` with no
new npm dependency. **The decision is yours** — I'll build whichever you pick.

I **re-verified** the Messente and Brevo figures directly (2026-12-09). Infobip / Twilio /
Vonage / SMSAPI / BudgetSMS figures are from the earlier research pass (GitHub issue #20) and
should be re-verified if you choose one of them.

---

## Full comparison

| | **Brevo SMS** | **Messente** | **Infobip** | **Twilio** | **Vonage** |
|---|---|---|---|---|---|
| **Entity / country** | Brevo (ex-Sendinblue), **France 🇫🇷** | Messente, **Estonia 🇪🇪** | Infobip, Croatia 🇭🇷 | Twilio, **USA 🇺🇸** | Vonage, **USA 🇺🇸** |
| **LT price / SMS** | **€0.0428** (4.28 credits × €0.01) | **€0.0357** PAYG (€0.0258 w/ commit) | ~€0.04 (indicative) | ~$0.0578 **+ carrier fees** | unconfirmed (login-walled) |
| **Setup / monthly** | Prepaid credits, 100-packs, **never expire**, no monthly fee | None — no setup, no min spend | None stated; free trial | No min stated; $0.001 failed-msg fee | unconfirmed |
| **Alphanumeric sender in LT** | ≤11 chars; **Sender ID registration required per country** (marketing + transactional) — LT specifics unconfirmed | ≤11 chars; **no LT pre-registration** (#20); "BalticFoot" fits; branded-name approval ≤24h | ≤11 chars; no sender registration; review 1–3 days | Dynamic alpha; pre-registration "Not Required" | ≤11 chars; generic names banned |
| **API** | REST JSON, **`POST /v3/transactionalSMS/send`, `api-key` header** | REST JSON, HTTP Basic, `POST /v1/omnimessage` | REST JSON, API-key/OAuth2 | REST, **form-encoded**, HTTP Basic | legacy form-encoded + Messages API (JSON) |
| **Delivery-receipt webhook** | Yes — per-message `webUrl` or `channel:sms` webhook | Yes — optional `dlr_url` | Yes | Yes | Yes |
| **Node/TS SDK** | Yes (Brevo SDK) — *not needed, using `fetch`* | Yes (`messente_api`) — *not needed* | Semi-official | Official | Official |
| **EU / GDPR data residency** | French (EU) processor; **already the clinic's email processor** — no new DPA | **Explicit EU-only (DE+FI) + ISO 27001** | DPA EU/EEA; EU region-lock option | EU only via Ireland setup; support may be ex-EU | EU isolation beta **closed to new customers** |
| **Consent / transactional fit** | Omitting a STOP code keeps SMS classed transactional | Reminders = non-marketing; no opt-in demanded | Customer owns consent | Opt-in required; no LT transactional carve-out | Marketing needs prior opt-in |
| **Integration effort (this stack)** | **Lowest** — reuses `BREVO_API_KEY` + `api-key` pattern verbatim | Low — raw `fetch`, but a 2nd vendor + 2 new secrets | Low–medium — new account/key | Medium — USD/FX, EU-residency setup | Medium–high — pricing opaque, EU option closed |

**Secondary / rejected:**
- **SMSAPI** (~€0.048, €30 min top-up) — was **deliberately removed from Šiauliai** earlier
  over per-SMS cost + opt-in UI complexity; its LT "presence" is a domain redirect and its send
  endpoint is form-encoded. No reason to revive it.
- **BudgetSMS** (€0.043, no sender registration) — cheapest no-frills, but gives up the clean
  SDK and any GDPR/data-residency story. Wrong fit for a clinic.
- **Twilio / Vonage** — US-centric, USD billing/FX, EU data residency only with extra setup
  (and Vonage's EU isolation is closed to new customers). Wrong trade-offs for a small LT clinic.

---

## The two finalists in detail (both re-verified 2026-12-09)

### Brevo SMS — the same-vendor option

```
POST https://api.brevo.com/v3/transactionalSMS/send
api-key: <BREVO_API_KEY>          ← the SAME key/header already used for email
Content-Type: application/json

{ "sender": "BalticFoot", "recipient": "37060000000", "content": "…", "type": "transactional" }
```

- **This is why it's compelling:** the email module (`src/lib/notifications/email.ts`) already
  POSTs to `api.brevo.com` with the `api-key: BREVO_API_KEY` header. An SMS module is the same
  shape against a different path — the lowest-friction integration of the field, no new secret,
  no new vendor relationship, one bill.
- **LT price:** 4.28 credits/message × €0.01/credit = **€0.0428/SMS** (single segment; longer
  Lithuanian/UCS-2 messages consume more credits). Credits are prepaid in 100-packs (checkout
  rounds up to 500 = €5 min), never expire, no monthly fee.
- **Catch to confirm:** Brevo's help centre says a **registered Sender ID per destination
  country** is required for transactional as well as marketing SMS. I couldn't read the LT-
  specific rule (their help centre blocks bots), so confirm in the dashboard whether
  "BalticFoot" needs LT registration and any lead time.
- **Data/GDPR:** French EU company, standard GDPR DPA. The clinic already entrusts Brevo with
  patient names + emails for email, so routing phone numbers through the same processor **adds
  no new sub-processor** — simpler compliance than onboarding a second vendor.

### Messente — the cheapest / cleanest-residency option

```
POST https://api.messente.com/v1/omnimessage
Authorization: Basic base64("<API_USERNAME>:<API_PASSWORD>")   ← two secrets
Accept: application/json
Content-Type: application/json

{ "to": "+37060000000", "messages": [ { "channel": "sms", "sender": "BalticFoot", "text": "…" } ] }
```

- **LT price €0.0357/SMS** PAYG, no monthly fee or minimum — the lowest credible EUR rate.
- **Data residency:** explicit EU-only (Germany + Finland) + ISO 27001 — the strongest *stated*
  residency of the field. But it's a **new data processor** (new DPA to sign) on top of Brevo.
- **Sender ID:** per #20, LT needs no operator/RRT pre-registration and "BalticFoot" (10 chars)
  is valid; branded-name approval is manual, ≤24h, free. ⚠️ Their LT regulations page was
  unreachable during research — get written confirmation + test-send to Telia/Bitė/Tele2 before
  go-live, as operators can silently swap an unapproved name for a number.
- **Auth is two secrets** (API username + password) — the only deviation from the single-key
  `BREVO_API_KEY` pattern.

---

## Consent & legal (applies whichever provider)

Lithuanian law treats an **appointment reminder for an already-booked visit as a transactional
service message, not direct marketing** — the ERĮ Art. 81 marketing opt-in rule does not reach
it; the lawful basis is contract performance / legitimate interest. So a hard opt-in is **not
legally required** (it becomes marketing the instant any promotion is added — reminders must
stay purely informational). The privacy policy should still note the phone number is used for
reminders.

So the consent field we add is a **UX / risk-appetite** choice, not a legal must. The field is
still built (nullable, per the #15 invariant) so Šiauliai rows stay null and a patient/staff can
always suppress SMS. The remaining decision is its **default** — pre-checked (max uptake),
unchecked (conservative, but the low-uptake problem that killed SMS for Šiauliai returns), or no
form UI at all (phone present ⇒ SMS). That's the second question, once a provider is chosen.

---

## Operational prerequisites before SMS actually sends (not code)

**If Brevo SMS:** top up SMS credits in the existing Brevo account; register/confirm the
"BalticFoot" sender for Lithuania in the Brevo dashboard; no new env secret (reuses
`BREVO_API_KEY`).

**If Messente:** create + fund a Messente account (PAYG); register the "BalticFoot" sender
(manual, ≤24h); ⚠️ confirm no LT RRT pre-registration + test-send to Telia/Bitė/Tele2; set
`MESSENTE_API_USERNAME` + `MESSENTE_API_PASSWORD` on the **Vilnius** Railway service.

Either way the integration code lands, is tested (against a mocked provider) and merged;
`profile.sms` flips to `true` for Vilnius only when ready, and it won't send until the prereqs
are done. Šiauliai stays `sms:false` permanently and never reaches the SMS branch.

---

## What gets built once you choose

- An SMS rung **in front of** email in `sendReminders` — ladder is **SMS → email → nothing**
  (decided in #21): if `profile.sms` AND the patient has a phone AND consent, send SMS;
  otherwise fall back to email; otherwise no automated reminder.
- A provider module in `src/lib/notifications/` (raw `fetch`, catches/logs like `sendEmail`,
  never throws). **Dead code-path when `profile.sms === false`** — the module isn't imported,
  so Šiauliai carries no SMS dependency.
- A nullable SMS-consent field on `bookings` + a hand-written migration.
- The LT SMS reminder template.
- `profile.sms = true` for Vilnius; Šiauliai unchanged. Tests assert the Šiauliai path is
  byte-for-byte unchanged.

---

### Sources
- **Brevo** (re-verified): pricing calculator (`brevo.com/pricing/pay-as-you-go?selected=sms`,
  Lithuania = 4.28 credits/SMS, 1 credit = €0.01), developers.brevo.com transactional-sms
  endpoints + webhooks, help.brevo.com sender/supported-countries.
- **Messente** (re-verified): pricing/full-a-z (LT €0.0357), omnichannel-api docs
  (sms-message, sender-name, requests-and-authentication), compliance.
- Full field comparison + sources: GitHub issue [aTaQu/balticfoot-clinic#20](https://github.com/aTaQu/balticfoot-clinic/issues/20).
- Consent/legal: LT ERĮ Art. 81 (reminder = non-marketing service message); GDPR/ePrivacy
  transactional-vs-marketing guidance.
