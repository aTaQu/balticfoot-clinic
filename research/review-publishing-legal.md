# Legal rules for publishing per-specialist patient reviews (Atsiliepimai)

Research for issue #38 (child of wayfinder map #37). Researched 2026-12-14.

> **Not legal advice.** This summarises primary sources so we can design the feature. It is not a
> lawyer's opinion. Where the answer depends on how a Lithuanian authority or court would rule, this
> note says so. Have a lawyer or the VDAI check the consent text before launch.

## The scenario

A patient submits a signed written review (name + surname + text) about **one named specialist** on
the clinic's own website, e.g. *"I was with Lina Bagarauskienė, she treated my ingrown nail, I'm
happy."* The current idea: reviews publish immediately with no pre-approval, and the specialist can
delete negative ones.

## TL;DR

1. **Nobody may delete a review because it is negative.** EU and Lithuanian law list "publishing only
   positive reviews and deleting the negative ones" as a banned practice. You can remove reviews only
   on neutral, published grounds (fake, spam, abuse, unlawful content), applied the same way whatever
   the rating. So the specialist's "delete negatives" wish is **not legally possible**.
2. **The reviews page must say whether and how the clinic checks that reviewers are real patients.**
   This is mandatory. The clinic may call them "patient reviews" or label them "verified" only if it
   takes reasonable, proportionate steps to check, such as matching the review to a booking.
3. **A signed review that names a podiatry treatment is health data** (GDPR Art. 9). The legal basis is
   the reviewer's **explicit consent**: a separate, unticked checkbox with specific wording, recorded,
   and as easy to withdraw as to give. Lithuanian law adds a written-consent rule for publishing
   someone's health information. Showing "Vardas P." instead of the full surname **does not** remove
   the Art. 9 problem, but it does reduce the risk, so it should be the default.
4. **Review/AggregateRating schema markup is pointless here.** Google never shows review stars for a
   business reviewing itself on its own site ("self-serving"), and `Person` is not a valid reviewed
   item. Misused markup can draw a manual action. Don't add it.

---

## 1. Consumer law: deleting reviews, selective publication, verification disclosure

### 1.1 The rules

**EU: Unfair Commercial Practices Directive (UCPD) 2005/29/EC, as amended by Omnibus Directive
(EU) 2019/2161**

- **Art. 7(6) UCPD** (inserted by Art. 3(4)(c) Omnibus): where a trader gives access to consumer
  reviews, "information about whether and how the trader ensures that the published reviews
  originate from consumers who have actually used or purchased the product shall be regarded as
  material". Leaving that information out is a misleading omission.
  [Directive 2019/2161, EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161)
- **Annex I point 23b** (always unfair, in all circumstances): *"Stating that reviews of a product are
  submitted by consumers who have actually used or purchased the product without taking reasonable and
  proportionate steps to check that they originate from such consumers."*
  [same source](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161)
- **Annex I point 23c** (always unfair): *"Submitting or commissioning another legal or natural person
  to submit false consumer reviews or endorsements, or misrepresenting consumer reviews or social
  endorsements, in order to promote products."*
  [same source](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161)
- **Recital 49 Omnibus** names the example directly. Traders must not manipulate reviews, *"such as
  publishing only positive reviews and deleting the negative ones."*
  [same source](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161)
- **Recital 47 Omnibus**: traders should give "clear information to consumers on how reviews are
  processed, for example, if all reviews, either positive or negative, are posted", and the
  verification steps "could include … requesting information to verify that the consumer has actually
  used or purchased the product". [same source](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161)
- Services count as "products" under the UCPD (Art. 2(c) UCPD: "any goods or service"), so a podiatry
  clinic's paid services are covered.

**European Commission UCPD Guidance (2021/C 526/01), section 4.2.4 "User reviews"**
([EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(05))):

- **Reviews of the trader count, not just reviews of a product.** Reviews whose main subject is "the
  qualities and performance of traders" are covered when they are used to promote the trader's
  products. A review of a specialist's treatment, published on the clinic's own site, is exactly that.
- **What the Art. 7(6) disclosure must cover.** Not just the verification steps, but "the processing of
  reviews more generally": whether all reviews are published, how they are sourced, how average scores
  are calculated, and whether sponsored reviews influence them.
- **Where the disclosure must appear.** It must be "clear, intelligible", and available "from the same
  interface where reviews are published", including through "clearly identified and prominently
  displayed hyperlinks".
- **Point 23b.** Even general labels like "customer reviews" can make the average consumer believe the
  reviews come from real customers. What counts as "reasonable and proportionate" depends on business
  model, scale and risk; smaller traders are expected to do less than large platforms. The steps
  "should not make the posting of reviews excessively difficult". The guidance gives these examples:
  - a booking number
  - registration
  - email or IP verification
  - clear rules for reviewers
  - fraud detection
  - handling complaints about suspicious reviews
- **Point 23c, "misrepresenting".** Banned practices explicitly include:
  - "Publishing only positive reviews and deleting the negative ones"
  - "only soliciting and making available positive reviews and obtaining the withdrawal of negative
    reviews"
  - providing "pre-filled positive review templates"
  - engaging with consumers "during the moderation process to incentivise them to change their reviews
    or withdraw the negative reviews"
  - presenting "consolidated review ratings on the basis of undisclosed and/or opaque criteria"
- **The one explicit safe harbour.** The ban "is without prejudice to the rights and obligation of the
  trader … to suppress fake negative reviews as part of the measures to ensure that reviews originate
  from consumers who have actually used or purchased the product." The guidance also condemns
  suppressing negative reviews "without valid reason". That implies removal *with* a valid, neutral
  reason is acceptable.
- **Precedent.** A national court found a **dental-products** trader's "guaranteed real customer reviews"
  claim misleading, because the linked review site favoured positive reviews over neutral or negative
  ones.

**Lithuania: Nesąžiningos komercinės veiklos vartotojams draudimo įstatymas (NKVVDĮ), No. X-1409**

The Omnibus review rules were transposed by **Law No. XIV-887 of 2021-12-23** (TAR 2022-00068),
in force since **2022-05-28**:

- **Art. 6(5)** is the Lithuanian Art. 7(6) duty. Where a trader lets consumers read reviews, the
  information on *ar ir kaip* (whether and how) it ensures that reviews come from consumers who
  actually used or bought the product is *esminė* (material).
  [Infolex consolidated text, Art. 6](https://www.infolex.lt/ta/69547:str6)
- **Art. 7 points 31 and 32** ("Klaidinanti komercinė veikla, kurios nereikia įrodinėti", misleading
  practices that need no proof) mirror Annex I points 23b and 23c.
  [Infolex consolidated text, Art. 7](https://www.infolex.lt/ta/69547:str7)

### 1.2 Answers

**Can negative reviews be deleted?** Not because they are negative, and not at the reviewed
specialist's discretion. This is a per-se ("blacklist") ban: deleting negatives is a "misrepresentation"
under point 23c / NKVVDĮ Art. 7(32), so no materiality test is needed. A related trap: the clinic
contacting an unhappy reviewer to get the review withdrawn or changed is also named as manipulative.

**What counts as misleading selective publication?** Any of these:

- publishing positives only
- silently dropping negatives
- holding negatives in pre-moderation indefinitely
- inviting only happy patients to review
- pre-filled positive templates
- pressing reviewers to edit or withdraw
- an average rating whose calculation isn't disclosed

**What must be disclosed?** A clear notice on the reviews page or section, or behind a prominent link
from it, covering:

- whether and how the clinic checks that reviewers are real patients, including saying so plainly if
  it does not check
- that all reviews are published, positive or negative, subject to the stated removal rules
- the removal rules themselves
- how any average is calculated
- that no incentives are given, or if they are, what they are

**Safe removal grounds.** These are neutral grounds, applied identically to positive and negative
reviews:

- a **fake** or not-from-a-patient review: the explicit safe harbour in the Commission guidance
- spam, advertising, or off-topic content
- abusive, insulting or hateful language
- unlawful content, such as defamation (false statements of fact) or threats
- personal or health data about **third parties** (see §2)
- the reviewer's own **consent withdrawal** (see §2)

Write these grounds down and publish them. Record a reason for every removal so the practice can be
shown to be neutral. The "fake" ground needs care. "I don't remember this patient" is weak, because
most bookings are made on paper. A matching booking record or staff confirmation is strong evidence
either way.

**Uncertain or not found:**

- I found **no VVTAT (State Consumer Rights Protection Authority) guidance specific to consumer
  reviews**. The searches returned only generic consumer warnings.
- e-tar.lt (the official register) blocked automated access behind a bot check. The Lithuanian article
  numbers above therefore come from **Infolex's mirror of the consolidated text**, not from e-tar
  directly. A 2025–2026 amendment (draft XVP-469(2), transposing the "green claims" Directive
  2024/825) renumbers points in Art. 7.
  [e-seimas draft](https://e-seimas.lrs.lt/rs/legalact/TAP/f0f3c9d0b00111f0b28af49e6544ad31/)
  Re-check the point numbers on e-tar before quoting them in any public text. **The substance is
  unaffected.**

---

## 2. GDPR: health data, consent basis, "Vardas P.", withdrawal and retention

### 2.1 Is a signed podiatry review health data?

**Almost certainly yes.** Three sources support this:

- **GDPR Art. 4(15)** defines "data concerning health" as personal data related to physical or mental
  health, "including the provision of health care services, which reveal information about his or her
  health status".
  **Recital 35** extends this to data revealing past, current or future health status, and to
  information collected in the course of providing health care services.
  [GDPR, EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679)
- **CJEU C-184/20 *OT v Vyriausioji tarnybinės etikos komisija*** (Grand Chamber, 1 Aug 2022, a
  Lithuanian reference), paras 123–128. Art. 9(1) covers data that reveals sensitive information
  **indirectly**, "following an intellectual operation involving deduction or cross-referencing".
  Publishing such data on a website is processing of special-category data.
  [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62020CJ0184)
- **CJEU C-21/23 *Lindenapotheke*** (Grand Chamber, 4 Oct 2024). A customer's name, address and
  product details entered when ordering pharmacy-only medicines are health data, even without a
  prescription. In the same judgment the Court held that **competitors may sue** for GDPR breaches
  through unfair-competition law.
  [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62023CJ0021)

So *"Lina treated my ingrown nail"* + a name is health data. Even *"I was with Lina at Baltic Foot,
very happy"* reveals that a named person received podiatry care. On the broad *OT* / *Lindenapotheke*
reading, treat that as health data too. Design for Art. 9 in all cases.

### 2.2 Which legal basis?

Art. 9(1) prohibits processing health data unless an Art. 9(2) exception applies. Two candidates:

- **Art. 9(2)(e), data "manifestly made public by the data subject": don't rely on it.** Art. 9(2)
  exceptions are interpreted strictly. Art. 9(2)(e) needs the data subject to have intended,
  "explicitly and by a clear affirmative action", to make the data public. (CJEU C-252/21 *Meta v
  Bundeskartellamt*, 4 Jul 2023, paras 76–77, 85.)
  [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62021CJ0252)
  A patient submitting a review is arguably doing exactly that. But at the moment of submission it is
  the **clinic** that makes the data public, and the clinic also keeps the unpublished parts (email,
  full name). Relying on (e) is untested and fragile.
- **Art. 9(2)(a), explicit consent: use this.** Article 6 also needs a basis. Use **Art. 6(1)(a)
  consent**, captured in the same act. Requirements:
  - **Definition (Art. 4(11)):** freely given, specific, informed, unambiguous, given by a statement or
    clear affirmative action.
  - **Proof and form (Art. 7(1)–(2)):** the controller must be able to *demonstrate* consent. The
    request must be clearly distinguishable from other matters (not bundled into a general ToS
    checkbox).
  - **Withdrawal (Art. 7(3)):** withdrawable at any time. The reviewer must be told this *before*
    consenting, and withdrawing must be "as easy … as to give consent".
  - **"Explicit" (EDPB Guidelines 05/2020 on consent v1.1):** means an express statement of consent
    (para 93). In an online context this can be "filling in an electronic form" (para 94). Two-stage
    verification, e.g. an email confirmation link, is a recognised way to make explicit consent robust
    (para 98). Pre-ticked boxes are invalid (para 79). One-click consent must be withdrawable equally
    easily (para 114).
    [EDPB PDF](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf)
  - **Children (Art. 8(1)):** information-society consent from under-16s needs parental authorisation
    unless a member state sets a lower age. Lithuania set **14** (Asmens duomenų teisinės apsaugos
    įstatymas Art. 6, per the e-seimas consolidated text). Simplest default: **reviewers must confirm
    they are 18+**, or 14+. Parents can review on behalf of a child, but then the child's health data is
    at stake. Advise against naming the child.

**Lithuanian overlay: Sveikatos sistemos įstatymas (Law on the Health System, No. I-552) Art. 52(2).**
The text says: *"Draudžiama skelbti visuomenės informavimo priemonėse informaciją apie asmens sveikatą
be raštiško jo sutikimo"* (publishing information about a person's health in public information media
without their written consent is prohibited).
[e-seimas consolidated text](https://e-seimas.lrs.lt/rs/actualedition/TAIS.5905/xSmjeTJHsn/)

The Visuomenės informavimo įstatymas (Law on Public Information) defines "informacinės visuomenės
informavimo priemonės" (information-society media) as a subtype of public information media.
[e-seimas](https://e-seimas.lrs.lt/rs/actualedition/TAIS.29884/NQeufgsudZ/) A public clinic website
plausibly qualifies. **Uncertain:** I found no authority applying Art. 52(2) to reviews a patient
submits about themselves. It does mean consent should be **written**. An e-form checkbox with a stored
record, ideally email-confirmed, is how EDPB treats online explicit consent. Lithuanian "written"
(raštiškas) consent may be read more strictly. **Flag for the lawyer.**

**Art. 52(3)** separately forbids health specialists from breaching the confidentiality of health
information they learn through their work. This matters for **clinic replies**: a reply must never add
treatment details or confirm anything the reviewer did not say. The Patients' Rights Law (Pacientų
teisių ir žalos sveikatai atlyginimo įstatymas, I-1562) has a privacy/confidentiality article
(currently Art. 10 per the e-seimas table of contents). I could not retrieve its text because e-seimas
blocked it, so it is **unverified**.

### 2.3 Does "Vardas P." (first name + initial) change it?

**No, not legally. Yes, it reduces the risk.**

- **Initials are still personal data.** Personal data includes anyone "identifiable, directly or
  indirectly" (Art. 4(1)). Recital 26 says identifiability is judged by "all the means reasonably
  likely to be used … by the controller or by another person", and pseudonymised data stays personal
  data. "Jonas K." + a named specialist + treatment + a small city (Šiauliai) + a review date is often
  identifiable to the reviewer's acquaintances. So publishing initials is still processing personal,
  and here health, data.
- **The clinic holds the full identity anyway.** It keeps the submitted full name and email, linked to
  the health statement. Art. 9 consent is needed **regardless of what is displayed**.
- **Data minimisation favours the initial.** Art. 5(1)(c) requires data to be "limited to what is
  necessary". The full surname adds identifiability without being needed for authenticity: the clinic
  can verify privately. So **"Vardas P." should be the default display**. Treat full-name display as an
  extra opt-in, if offered at all. (This conflicts with the "signed review" idea. The signature can be
  collected and verified privately rather than shown.)

### 2.4 Withdrawal, erasure, retention

- **On withdrawal, unpublish and delete.** Art. 17(1)(b) requires erasure "without undue delay" when
  the data subject withdraws Art. 6(1)(a) or Art. 9(2)(a) consent and there is no other legal ground.
  Give a self-service or email withdrawal path. A link in the confirmation email is as easy as the
  original checkbox.
- **Copies elsewhere.** If the clinic made the data public and must erase it, Art. 17(2) requires
  "reasonable steps" to tell other controllers that are copying it. Not having syndicated reviews or
  added schema markup keeps this simple.
- **Retention.** Art. 5(1)(e) says data must be kept no longer than necessary.
  - Published reviews: keep while consent stands. A fixed review horizon (e.g. 3 years, then
    auto-unpublish and delete) is a defensible choice, **not** a legal requirement.
  - Rejected or removed reviews: delete the text after a short period.
  - Consent evidence: keep a minimal log (review id, consent timestamp and wording version, withdrawal
    timestamp, removal reason) without the review text. This supports Art. 7(1) proof and the UCPD
    "neutral moderation" defence. *That log is a design inference, not a quoted rule.*

**Not found:**

- No **VDAI (State Data Protection Inspectorate) guidance on publishing customer or patient reviews**.
- One VDAI decision (3R-1194, 2026-06-29) concerns a negative online comment about a doctor, but
  vdai.lrv.lt blocked retrieval, so it is **unread**.
- The reviewed **specialist** is also a data subject. A negative review is personal data about her as
  well. The usual handling is the clinic's legitimate interest plus the removal grounds above
  (defamation, insults). I did not research this further.

---

## 3. Google rich results: is Review/AggregateRating markup worth it?

**No.** Google's own documentation rules it out.

- **Self-serving reviews are excluded.** Google's review-snippet guidelines say: if the entity being
  reviewed controls the reviews about itself, its pages using `LocalBusiness` or any other
  `Organization` structured data are "ineligible for star review feature". This includes reviews shown
  through an embedded third-party widget. `LocalBusiness`/`Organization` are valid only "for sites that
  capture reviews about other" businesses or organisations.
  [Google Search Central: Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)
- **The policy date.** It was introduced 16 Sep 2019: self-serving means "a review about entity A is
  placed on the website of entity A".
  [Google Search Central blog](https://developers.google.com/search/blog/2019/09/making-review-rich-results-more-helpful)
- **A specialist is not a valid reviewed item.** The valid `itemReviewed` types are Book, Course,
  CreativeWorkSeason, CreativeWorkSeries, Episode, Event, Game, HowTo, LocalBusiness, MediaObject,
  Movie, MusicPlaylist, MusicRecording, Organization, Product, Recipe and SoftwareApplication.
  **`Person` is not on the list**. Marking a staff member up as an Organization or LocalBusiness
  subtype would be both inaccurate and self-serving.
  [Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)
- **The risk.** Violations "can result in a manual action". A manual action removes rich-result
  eligibility but "doesn't affect how the page ranks". Marking up content not visible to readers is
  forbidden.
  [Structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)

**Recommendation.** Ship no `Review`/`AggregateRating` JSON-LD for these on-site reviews. The upside is
zero, because stars will never show, and the downside is a possible manual action. A second reason: it
would replicate patients' health data into Google's index, which works against Art. 17 erasure (§2.4).
If star ratings in search matter, they come from the clinic's **Google Business Profile** reviews,
which are third-party hosted. That is outside this ticket and not researched here.

---

## Hard constraints (for the moderation and submission tickets)

1. **No sentiment-based removal.** Neither the specialist nor the admin may remove a review because it
   is negative or low-rated. Removal is allowed only on published neutral grounds, applied the same to
   positive and negative reviews. Do not contact reviewers to get negatives changed or withdrawn.
   (UCPD Annex I 23c + Recital 49; NKVVDĮ Art. 7 p. 32; Commission guidance 4.2.4.)
2. **A mandatory disclosure on the reviews UI, or one click from it:**
   - whether and how reviewers are checked to be real patients
   - that all reviews are published subject to the stated rules
   - the removal rules
   - how any average is computed
   - whether incentives are given

   (UCPD Art. 7(6); NKVVDĮ Art. 6(5); guidance 4.2.4.)
3. **Don't overclaim.** Do not label reviews "patient", "verified" or "real customer" unless a real,
   proportionate check backs the label. (UCPD Annex I 23b; NKVVDĮ Art. 7 p. 31.)
4. **No fake or seeded reviews on any live site.** That includes demo or seed data on the Vilnius or
   Šiauliai production databases, and reviews written by staff or friends. (Annex I 23c.)
5. **Explicit, separate, unticked GDPR consent before publication:**
   - specific wording naming health information and public display
   - stored proof of the consent and its wording version
   - withdrawal as easy as giving consent

   (GDPR Art. 9(2)(a), 6(1)(a), 7; EDPB 05/2020 paras 79, 93–94, 114.) Treat it as **written**
   consent for Lithuania (Sveikatos sistemos įstatymas Art. 52(2)).
6. **Withdrawal → unpublish and erase without undue delay.** (GDPR Art. 17(1)(b).)
7. **Clinic replies must not disclose health information** beyond what the reviewer wrote, and must not
   confirm that someone is a patient. (Sveikatos sistemos įstatymas Art. 52(3).)
8. **No `Review`/`AggregateRating` schema markup** for these reviews. (Google self-serving policy.)

## Recommended safe defaults

- **Submission form**
  - Fields: first name + surname (stored privately), specialist (picker), text, optional rating, and
    email (for verification and withdrawal).
  - Two separate unticked checkboxes:
    1. Explicit consent to publishing the review and the health information it contains, with display
       as "Vardas P.".
    2. Confirmation that the reviewer is 18+ and a real patient.
  - Link to the review rules and the privacy notice.
  - No pre-filled text, no incentives.
- **Verification**
  - An email confirmation link before the review goes live. This doubles as the EDPB two-stage
    explicit consent and as a proportionate authenticity step.
  - Optionally match against `bookings` (email or phone) and show a "Patvirtintas vizitas" (verified
    visit) badge only on matched reviews.
  - If unmatched reviews are also shown, the disclosure must say that they are not verified.
- **Publication**
  - Immediate publication after email confirmation is compatible with the law. Pre-approval is not
    required.
  - If pre-moderation is used, apply it to every review and clear it within a stated time, so that
    holding reviews never becomes silent suppression.
- **Display**
  - "Vardas P." by default.
  - Show all ratings. Any average uses the plain mean of all published reviews, and the notice says so.
  - Chronological order by default.
- **Moderation (admin)**
  - Removal requires choosing a reason from the published list.
  - Every removal is logged (who, when, reason).
  - The reviewed specialist cannot remove reviews about herself. Removal belongs to an owner/admin
    role.
  - A public reply is allowed, under the confidentiality rule above.
- **Removal grounds (publish these)**
  - not a genuine patient / fake
  - spam or advertising
  - offensive or abusive language
  - defamatory or unlawful content
  - third parties' personal or health data
  - the reviewer's withdrawal request
- **Withdrawal and retention**
  - A one-click withdrawal link in the confirmation email, plus an email address for withdrawals.
  - Erase withdrawn and removed review text promptly. Keep only the minimal consent/moderation log.
  - Consider auto-expiring published reviews after a fixed horizon, e.g. 3 years.
- **SEO.** No review schema. Ordinary visible HTML only.

## Sources

**EU law**
- Directive (EU) 2019/2161 (Omnibus), incl. inserted UCPD Art. 7(6), Annex I 23b/23c, Recitals 47
  and 49: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L2161
- Commission UCPD Guidance 2021/C 526/01, §4.2.4:
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:52021XC1229(05)
- GDPR (EU) 2016/679, Arts 4, 5, 6, 7, 8, 9, 17; Recitals 26, 35, 42:
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679

**CJEU and EDPB**
- CJEU C-184/20 *OT*: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62020CJ0184
- CJEU C-252/21 *Meta v Bundeskartellamt*:
  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62021CJ0252
- CJEU C-21/23 *Lindenapotheke*: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:62023CJ0021
- EDPB Guidelines 05/2020 on consent v1.1:
  https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf

**Lithuanian law**
- NKVVDĮ X-1409 Art. 6 and Art. 7 (Infolex mirror of the TAR consolidated text; e-tar blocked automated
  access): https://www.infolex.lt/ta/69547:str6, https://www.infolex.lt/ta/69547:str7
- NKVVDĮ amendment draft XVP-469(2):
  https://e-seimas.lrs.lt/rs/legalact/TAP/f0f3c9d0b00111f0b28af49e6544ad31/
- Sveikatos sistemos įstatymas I-552, Art. 52:
  https://e-seimas.lrs.lt/rs/actualedition/TAIS.5905/xSmjeTJHsn/
- Visuomenės informavimo įstatymas, Art. 2 definitions:
  https://e-seimas.lrs.lt/rs/actualedition/TAIS.29884/NQeufgsudZ/

**Google**
- Review snippet guidelines:
  https://developers.google.com/search/docs/appearance/structured-data/review-snippet
- Self-serving reviews announcement (2019-09-16):
  https://developers.google.com/search/blog/2019/09/making-review-rich-results-more-helpful
- Structured data general policies:
  https://developers.google.com/search/docs/appearance/structured-data/sd-policies

## Open items / could not verify

- **e-tar.lt.** Bot-protected; consolidated NKVVDĮ point numbers taken from Infolex. Re-check after the
  Directive 2024/825 amendment renumbering.
- **VVTAT.** No review-specific guidance found.
- **VDAI.** No review-specific guidance found. Decision 3R-1194 (negative online comment about a doctor)
  is unread because the site blocked access.
- **Patients' Rights Law I-1562 privacy article.** Text not retrieved.
- **"Written consent" under Sveikatos sistemos įstatymas Art. 52(2).** Whether an e-form checkbox
  satisfies raštiškas sutikimas, and whether a clinic website is a "visuomenės informavimo priemonė"
  for this purpose. Ask a Lithuanian lawyer.
- **DSA.** Whether the Digital Services Act notice-and-action duties (Art. 16) apply to a clinic's own
  review section was **not researched**.
