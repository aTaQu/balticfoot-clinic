# Baltic Foot — Ubiquitous Language

Glossary of canonical Lithuanian terms used across the admin and patient-facing
surfaces. When in doubt, prefer the term defined here over a synonym.

## Language

**Rezervacija** (pl. **Rezervacijos**):
A patient's request for a specific service at a specific date and time. The same
noun is used in the admin (collection name, form labels, action buttons) and on
the patient-facing surface (`/rezervacija`, booking wizard). One Rezervacija
moves through statuses: `pending` → `confirmed` | `rejected` | `cancelled`.
_Avoid_: Vizitas, Užsakymas, Susitikimas.

**Paslauga** (pl. **Paslaugos**):
A bookable service offered by the clinic (e.g. konsultacija, medicininis
pedikiūras). A Rezervacija references exactly one Paslauga. Defined by name,
price, duration in minutes, and a URL slug.

**Variantas** (pl. **Variantai**):
One of a Paslauga's prices and durations by the number or size of the nails
("2 nagai", "Didelis nagas"). Vilnius only. A Paslauga that has any is always
booked online as one of them, and the Rezervacija keeps the chosen one's name,
price and minutes as they were at booking time.

**Darbo laikas** (pl. **Darbo laikai**):
A specific date + time range the owner publishes as open for online booking.
The clinic's default state is **closed**: no slot is bookable online unless it
falls fully inside a Darbo laikas window *and* isn't already taken by a
Rezervacija. Backed by the `availability-windows` collection. The exact inverse
of the former "blocked time" model — the owner exposes her free slots rather
than carving out busy ones, because the paper notebook is the primary
appointment book. **Register difference:** the owner manages *Darbo laikai* in
the admin; the patient never sees that term — the booking wizard shows the
resulting slots under **Laisvi laikai** ("available times"). Same concept, two
audiences.
_Avoid (as the admin/canonical name)_: Nedarbo laikas, Priėmimo laikas, Laisvas
laikas. (_Laisvi laikai_ is reserved for the patient-facing label above, not an
alias for the admin term.)
_Not to be confused with_ the advertising-only **Darbo dienos** / **Darbo
pradžia–pabaiga** in Klinikos nustatymai (see that entry and Flagged
ambiguities).

**Vartotojas** (pl. **Vartotojai**):
An admin user who can sign into the Payload admin (Veneta, Lina). Has a role of
`admin` or `staff`.

**Specialistas** (pl. **Specialistai**):
A podologist the clinic presents publicly — by name and photo — and about whom
patients write Atsiliepimai. Distinct from **Vartotojas** (an admin login): one
person may be both (Veneta, Lina), but a Specialistas need not log in and a
Vartotojas need not be a Specialistas. On Vilnius a Specialistas is also the
person a Rezervacija is booked with; on Šiauliai Rezervacijos are not assigned
to a Specialistas. A Specialistas who leaves is made inactive, not removed, so
her Atsiliepimai keep pointing at her.
_Avoid_: Darbuotojas, Gydytojas, Meistrė.

**Audito įrašas** (pl. **Audito žurnalas**):
An immutable record of a status-changing action a Vartotojas performed on a
Rezervacija (confirmed, rejected, cancelled, rescheduled). Written
programmatically only — never editable in the admin UI. The action enum also
carries two legacy values, `slot_blocked` / `slot_unblocked`, that predate the
Darbo laikai model and are never written — retained only to avoid an enum
migration.

**Tinklaraščio įrašas** (pl. **Tinklaraščio įrašai**):
A long-form article on the public blog (`/blog/[slug]`). Has a draft/published
status; only published entries render publicly.

**Nuotrauka** (pl. **Nuotraukos**):
An uploaded image (max 5 MB). Currently consumed only by Tinklaraščio įrašas as
the featured image. Backed by the `media` collection.

**Atsiliepimas** (pl. **Atsiliepimai**):
A patient's written opinion about **one specific specialist** (e.g. "I was with
Lina, she did X, I'm happy"), signed with the patient's name and always shown
as first name + surname initial ("Rūta M."). Text only — no rating. Always
personal, never about the clinic in general — the public site groups Atsiliepimai under
the specialist they are about, headed by that specialist's name and photo (the
photo is the specialist's, never the patient's). Published immediately on
submission. It leaves public view only through **Pašalinimas** (by the clinic,
on a published ground) or **Sutikimo atšaukimas** (by the patient who wrote
it) — never because it is negative — and its text cannot be edited by the
clinic.
_Avoid_: Testimonial, Klientų atsiliepimas (as a general, clinic-wide quote),
Komentaras, Įvertinimas.

**Pašalinimas** (removal of an Atsiliepimas):
The clinic taking an Atsiliepimas down on one of its published neutral grounds
(fake, spam, abusive language, defamatory or unlawful content, other people's
data). Done by a Vartotojas other than the Specialistas the Atsiliepimas is
about; never because the Atsiliepimas is negative. Reversible for 30 days, after
which only a record that it existed and why it was removed remains. When staff
take one down because its author asked them to, that is a Sutikimo atšaukimas,
not a Pašalinimas: it is erased at once.
_Avoid_: Ištrynimas, Slėpimas, Moderavimas (as a synonym).

**Sutikimo atšaukimas** (withdrawal of consent for an Atsiliepimas):
The patient who wrote an Atsiliepimas withdrawing their consent to its
publication. The Atsiliepimas is erased at once and cannot be restored. Not to
be confused with Pašalinimas, which is the clinic's act.
_Avoid_: bare Atšaukimas for this — *atšaukti* already means cancelling a
Rezervacija (status *Atšaukta*).

**Dovanų kuponas** (pl. **Dovanų kuponai**):
A prepaid voucher for a set amount, bought for a named recipient and identified
by its number (e.g. PD-2026-001). One order is one Dovanų kuponas: ordering it
online, paying for it and using it at the clinic are stages of the same thing,
not separate records. Paid by bank transfer, or bought at the clinic's
reception. Used at the clinic, never in online booking.
_Avoid_: Dovanų kortelė, Sertifikatas, Užsakymas (as a separate thing from the
kuponas).

**Sutarties atsisakymas** (the buyer's withdrawal from a Dovanų kuponas purchase):
The buyer's legal right to back out of buying a Dovanų kuponas within 14 days,
without giving a reason, and get the money back. Only the buyer can withdraw,
never the recipient.
_Avoid_: Atšaukimas (already means cancelling a Rezervacija), Grąžinimas (that
is the refund that follows a withdrawal, not the withdrawal itself).

**Klinikos nustatymai** (always plural — a Payload global):
The clinic's contact details, advertised working hours, slot interval, and open
days. Single record. Since the move to Darbo laikai, **Darbo dienos** (open
days) and **Darbo pradžia/pabaiga** (working hours) are *display-only* — they
feed the public footer's "our hours" text but no longer gate bookability.
**Laiko intervalas** (slot interval) still defines the step between bookable
start times inside a Darbo laikas window.

### Flagged ambiguities

- **"Vizitas" in `BookingActions.tsx:127`** ("Atšaukti vizitą") — pre-dates this
  glossary. To be replaced with "Atšaukti rezervaciją" in the admin-translation
  pass.

- **"Darbo laikai" vs "Darbo dienos" / "Darbo pradžia–pabaiga"** — same _darbo_
  root, different concepts. *Darbo laikai* (the `availability-windows`
  collection) is the authoritative, per-date bookable availability. *Darbo
  dienos* / *Darbo pradžia–pabaiga* (Klinikos nustatymai) are advertising copy
  only. Flagged because the labels invite conflation; revisit the settings
  labels if real-world confusion surfaces.

- **Two Specialistai, yet not "multi-practitioner"** — Šiauliai presents two
  Specialistai (Veneta, Lina), but its Rezervacijos and Darbo laikai are not
  per-Specialistas. "Multi-practitioner" means *booking and schedules are
  per-Specialistas* (Vilnius), not *the clinic has more than one Specialistas*.
  Flagged because the head-count reading is the natural one.
