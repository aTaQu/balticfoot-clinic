# Legal and tax rules for selling gift vouchers (Dovanų kuponai) in Lithuania

Research for issue #55 (child of wayfinder map #54). Researched 2026-12-21.

> **Not legal or tax advice.** This summarises primary sources so we can design the feature. It is
> not a lawyer's or accountant's opinion. Each answer is tagged:
>
> - **Certain:** the source says it directly.
> - **Reasonable reading:** follows from the sources, but no authority has ruled on this exact case.
> - **Ask a lawyer / accountant:** depends on facts we don't have, or on how VMI or VVTAT would rule.

## The scenario

PODOTORIUM, a small foot-care practice in Vilnius with one specialist (Lilija Piruška), sells prepaid
gift vouchers (40 / 60 / 85 € or a custom amount) through a form on its website. The buyer pays by
bank transfer. Staff match the payment by hand and then email the voucher. The recipient uses it at
the clinic for its services. The payee on the client's bank details is a personal name ("Lijenite
Lilija Piruška"), with no MB, UAB or IĮ marker.

## TL;DR

1. **The 14-day withdrawal right applies.** The buyer may cancel within 14 days of the contract being
   concluded, with no reason given, and must be refunded within 14 days by the same method (a bank
   transfer back). The health-care exclusion in the consumer rules almost certainly does not cover
   this practice, because podology is not a regulated health profession in Lithuania. **Since
   2026-06-19 the website must also offer a "withdrawal function"**: a clearly labelled *„atsisakyti
   sutarties čia“* link that works for the whole 14 days, with a confirm step and an emailed
   acknowledgement. This is a build requirement for #57.
2. **The order button must say it creates an obligation to pay** (e.g. *„Užsakyti su prievole
   sumokėti“*). If it doesn't, the buyer owes nothing. The key terms (what the voucher covers, price,
   validity) must appear right above the button. The full pre-contract information list, including
   the withdrawal information, goes on the page and again in the confirmation email.
3. **Validity: no legal minimum, and expiry is allowed** if it is stated clearly before purchase.
   After a clearly stated expiry the clinic no longer has to honour the voucher, and the unused value
   is not refunded unless the terms say so. VVTAT says the right to a cash refund belongs to the
   **buyer** (the contracting party), not the recipient. A term like "not refundable" cannot override
   the 14-day withdrawal right.
4. **VAT is probably not an issue today, but it is not "exempt medical care".** The LT VAT exemption
   covers health-care services only when the provider has a legal right to provide them under
   health-care law. Podology has no such status (the profession's association is still seeking
   regulation), and Lilija is presented as a *pėdų ir nagų priežiūros specialistė*. So the services
   are most likely **standard-rated (21 %) if and when she is VAT-registered**. Below the 45 000 €
   registration threshold she charges no VAT, and the voucher classification doesn't change the
   price. It matters for when turnover counts toward the threshold: a **single-purpose voucher**
   (services only) counts at sale, while a **multi-purpose voucher** (also usable for shop products,
   or mixing exempt and taxed items) counts only at redemption.
5. **Business form: most likely a natural person**, with an individual activity certificate (*IV
   pažyma*) or a business licence (*verslo liudijimas*). An MB, UAB or IĮ must carry its legal form
   in its name. **Ask the client**: the order page must state the seller's identity (name and
   surname, or company name and legal form), and her tax regime decides which documents she issues.
6. **Documents:** paying by bank transfer most likely needs no cash-register receipt. The voucher
   plus the confirmation email serve as the purchase confirmation, and an invoice (*sąskaita
   faktūra*) is given on request. Income is recorded when the money arrives (for a natural person on
   the cash basis). If she is a VAT payer, the VAT invoice is due **at sale** for a single-purpose
   voucher and **at redemption** for a multi-purpose one. Ask an accountant.
7. **GDPR:** the buyer's name and email are processed to perform the contract (Art. 6(1)(b)). The
   recipient's name rests on legitimate interest (Art. 6(1)(f)), and the recipient must be told
   (Art. 14), most simply through a privacy line on the voucher itself. Keep the accounting trail
   (voucher number, amount, dates, payer, payment reference) for **10 years**. Drop or anonymise the
   email and recipient name once the voucher is closed and claims have lapsed.

---

## 1. Who is the seller? (business form)

### 1.1 The rules

- A **mažoji bendrija** must have the words "mažoji bendrija" or "MB" in its name (Mažųjų bendrijų
  įstatymas Art. 2(3)). [Infolex MBĮ](https://www.infolex.lt/ta/158271)
- A **UAB** must have "uždaroji akcinė bendrovė" or "UAB" in its name (Akcinių bendrovių įstatymas
  Art. 2). [Infolex ABĮ](https://www.infolex.lt/ta/68110)
- An **individuali įmonė** must likewise show "IĮ" (Individualių įmonių įstatymas; not re-fetched).
- A **natural person** trading under an individual activity certificate (IV pažyma) or a business
  licence (verslo liudijimas) trades under her own name and surname, and has no company code.

### 1.2 Answer

**Reasonable reading:** a payee that is a personal name with no legal-form marker is a natural
person, most likely on an IV pažyma or a verslo liudijimas. "Lijenite" may be a second given name or
a bank-display artefact. It is not a registered entity form. **Ask the client** which regime she is
on, and get her IV pažyma / VL number or company code. The answers that change by form:

| | IV pažyma (natural person) | Verslo liudijimas | MB / UAB |
|---|---|---|---|
| Seller identity on the order page (CK 6.228⁷(1)(2)) | name + surname | name + surname | name + legal form + code |
| Income recognised | when received (cash basis), unless she chose accrual | fixed tax; income still logged | accrual: advance liability until redeemed or expired |
| VAT registration | above 45 000 € / 12 months | VL has its own income ceiling; VAT same threshold | same threshold |
| Accounting documents | VMI journal rules for individuals | VMI rules for VL | Buhalterinės apskaitos įstatymas |

The VL / IV specifics (journal, ceiling, accrual option) come from VMI pages that could not be
fetched. **Ask an accountant.** The website design does not depend on the regime, except for the
identity line and the invoice-on-request wording.

## 2. Validity, expiry and unused value

### 2.1 The rules

- No Lithuanian statute sets a minimum validity for gift vouchers. **Certain** as far as we can find.
  VVTAT's own guidance treats validity as a contract term the seller sets and must state in advance.
- **VVTAT (2019-01-25), "Ko derėtų nepamiršti perkant dovanų kuponą?":** a voucher is a kind of
  contract that obliges the trader to provide certain goods or services. It has a *naikinamasis
  terminas* (an expiry term), after which the trader no longer has to honour it, provided the expiry
  was not the trader's fault. Cash is given instead only if both sides agree. The voucher should name
  the provider, the service, the price and the validity.
  [VVTAT](https://vvtat.lrv.lt/lt/naujienos-ir-pranesimai-ziniasklaidai-377/ko-deretu-nepamirsti-perkant-dovanu-kupona-113/)
- **VVTAT (2025-12-11), "Apie dovanų kuponus nuo pratęsimo iki pinigų grąžinimo":**
  - if the terms provide for an extension, the buyer can demand it; otherwise extension is at the
    seller's goodwill;
  - if the seller did not state in advance that the voucher can't be exchanged for money, the buyer
    may ask for the price back, and that right belongs to the **buyer (the contracting party), not
    the recipient**.
  
  [VVTAT](https://vvtat.lrv.lt/lt/naujienos-ir-pranesimai-ziniasklaidai-377/apie-dovanu-kuponus-nuo-pratesimo-iki-pinigu-grazinimo-0QI/)
- Consumer-contract terms are binding only if they are not unfair (CK 6.228⁴, *nesąžiningos
  sąlygos*; not re-fetched). Consumer statutory rights can't be waived by contract.

> **Source caveat.** vvtat.lrv.lt blocks automated access (403), so the 2025 points are taken from
> the summary at [77.lt](https://77.lt/dovanu-kuponai), which links and dates both VVTAT pages, and
> from a press interview with a VVTAT official
> ([tv3.lt](https://www.tv3.lt/naujiena/s/ar-dera-ziureti-dovanotam-arkliui-i-dantis-n820026)).
> Read the VVTAT pages themselves before launch.

### 2.2 Answers

- **May the voucher expire?** Yes, if the validity is stated clearly before purchase, on the order
  page and on the voucher. **Certain** (VVTAT).
- **Minimum validity?** None in law. **Reasonable reading:** a very short validity, e.g. 1–3 months
  for a gift, risks being an unfair term. **12 months is the market norm and a safe default.**
- **Unused value at expiry:** the clinic keeps it, unless the terms promise a refund or extension.
  **Certain** (VVTAT), subject to the 14-day withdrawal right (§3). Tax-wise, unredeemed value is
  income. For a VAT payer it is not a VAT supply for a multi-purpose voucher, and it was already
  taxed at sale for a single-purpose one (§4).
- **Partial use / remaining balance:** not regulated. Decide it and state it. A balance carried
  over until expiry is the customer-friendly choice, and it is what a "custom amount" voucher
  implies.
- **Transferability:** not regulated. A gift voucher naturally passes from buyer to recipient. Saying
  "may be passed on to another person" avoids disputes when the recipient gives it to a relative.
- **Refunds:** state *„Kuponas į pinigus nekeičiamas, išskyrus teisę atsisakyti sutarties per 14
  dienų“*. Without such a statement VVTAT reads the buyer as entitled to a refund.

## 3. Distance sale: pre-contract information, order button, withdrawal

### 3.1 Does the consumer-contract regime apply at all? (health-care exclusion)

- The Consumer Rights Directive excludes contracts "for healthcare as defined in point (a) of
  Article 3 of Directive 2011/24/EU" (CRD Art. 3(3)(b)). Lithuania has a matching exclusion for
  *„sutartims dėl sveikatos priežiūros paslaugų“*; we found the wording but not the exact CK article.
- Directive 2011/24/EU Art. 3(a): "healthcare" means health services provided **by health
  professionals** to patients. Art. 3(f): a health professional is a doctor, nurse, dentist, midwife
  or pharmacist, or "another professional exercising activities in the healthcare sector which are
  restricted to a regulated profession".
  [Directive 2011/24/EU](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0024)
- **Podology is not a regulated health profession in Lithuania.** The Lietuvos podologų asociacija
  was registered on 2025-02-28. It describes its work as pursuing the development of professional
  standards and the regulation of podology, and as working with the Ministry of Health and VASPVT on
  health-profession regulation. [podoasociacija.lt/apie-mus](https://podoasociacija.lt/apie-mus/)
  We found no medical norm (MN) and no licence for podologists.

**Reasonable reading (strong):** the health-care exclusion does **not** apply, so the full
distance-contract rules do. Even if a specific procedure were medical, the voucher sale is a sale of
prepaid value for a mix of hygiene and care services. Treat it as consumer-protected. If Lilija in
fact holds a licence as a health-care specialist, or works under a licensed ASPĮ, revisit this. Ask
the client.

### 3.2 What the order page must show (CK 6.228⁷ and 6.228⁸)

**Certain.** CK 6.228⁷(1) lists the information to give *before* a distance contract is concluded.
The items relevant to a voucher:
[Infolex CK 6.228⁷](https://www.infolex.lt/ta/12755:str6.228-7) (version from 2026-09-27)

| Item | Content for the voucher |
|---|---|
| (1) main characteristics | what it is, which services/products it pays for, single- or multi-use, how to book |
| (2) trader identity | name and surname, or company name and legal form |
| (3) address, phone, email | registered/activity address, phone and email (+ complaint address if different) |
| (4) total price incl. taxes | the voucher amount; no extra fees |
| (6) payment, delivery, complaints | bank transfer, payment deadline, voucher emailed after payment arrives, how complaints are handled |
| (7) withdrawal right | conditions, 14-day deadline, procedure, **model withdrawal form** |
| (9) cost of services already provided | the buyer pays proportionally if they asked for use to start within 14 days and then withdraw |
| (16) duration | the validity period |
| (19) out-of-court redress | VVTAT as the consumer ADR body |

- Items (7)–(9) count as given if the trader provides the government-approved **model withdrawal
  information form**, filled in (CK 6.228⁷(2)).
- This information **becomes part of the contract** (CK 6.228⁷(3)), and the trader must prove it
  was given (6.228⁷(5)).
- **Right before the order** (CK 6.228⁸(3)): items (1), (4), (11), (16), (17) must be shown "clearly
  and prominently" directly before the buyer orders. For us that means what the voucher covers, the
  price and the validity. The buyer must expressly acknowledge that ordering means paying. The
  button must say something like **„užsakymas su prievole sumokėti“**. **If not, the buyer has no
  payment obligation.** [Infolex CK 6.228⁸](https://www.infolex.lt/ta/12755:str6.228-8)
- **Confirmation on a durable medium** (CK 6.228⁸(6)): within a reasonable time after conclusion,
  and before services start. It must contain all 6.228⁷(1) information not already given on a
  durable medium. **The order confirmation email is that confirmation**, so it must carry the
  terms, the withdrawal information and the model form, or a PDF of them. A link alone is not a
  durable medium.
- Other law (Informacinės visuomenės paslaugų įstatymas, not re-fetched) also requires a website to
  show the provider's name, address, email and registration/VAT details. These overlap with item
  (2)/(3).
- **No ODR-platform link is needed any more.** The EU ODR Regulation 524/2013 was repealed by
  Regulation (EU) 2024/3228 with effect from 20 July 2025 (not re-fetched). Naming VVTAT as the ADR
  body is still required under item (19).

### 3.3 Withdrawal right: does it apply, from when, exceptions (CK 6.228¹⁰, 6.228¹¹)

**Certain:**
[Infolex CK 6.228¹⁰](https://www.infolex.lt/ta/12755:str6.228-10),
[CK 6.228¹¹](https://www.infolex.lt/ta/12755:str6.228-11)

- 14 days, no reason needed (6.228¹⁰(1)). For a service contract the period runs **„nuo sutarties
  sudarymo dienos“**, from the day the contract is concluded (6.228¹⁰(3)(1)).
- If the withdrawal information was not given, the period extends by **12 months**
  (6.228¹⁰(4)–(5)).
- The exceptions (6.228¹⁰(2)) don't fit an unused voucher:
  - (1) "service fully performed" needs the service to have been delivered, with prior express
    consent and an acknowledgement of losing the right;
  - (12) "leisure services on a specific date" doesn't apply because the voucher has no fixed date.
- **Refund:** all sums, "without delay and no later than 14 days" after receiving the withdrawal
  notice, by the **same payment method** unless the consumer expressly agrees otherwise
  (6.228¹¹(2)). For us that is a bank transfer back to the paying account.
- **Use during the 14 days** (6.228¹⁰(9)–(10), 6.228¹¹(9)–(10)):
  - the trader may start the service early only on the consumer's **express request on a durable
    medium**, with an acknowledgement that the right is lost once the service is fully performed;
  - without that request, a buyer who withdraws pays **nothing** for services already given.

**Reasonable reading:**

- **The voucher sale is a service contract** (prepayment for the clinic's services), so the 14 days
  run from conclusion. A goods-style "from delivery" start does not apply.
- **When is the contract concluded?** When the clinic accepts the order. The flow sends an
  acknowledgement email with the payment instructions straight away. Treat that email as the
  acceptance, and count the 14 days from it. Counting from payment or from voucher issue is
  arguable, but a later start only gives the buyer more time.
- **The risk is small.** It arises only when the voucher is redeemed within 14 days of ordering and
  the buyer then withdraws. Three ways to handle it (a choice for the lifecycle ticket):
  1. accept the risk;
  2. add an optional checkbox ("I ask that the voucher can be used straight away and understand I
     lose the right to withdraw once the service is fully provided"), recorded with the order;
  3. let the voucher become usable only after day 14 (bad UX for last-minute gifts).

### 3.4 The withdrawal function (in force since 2026-06-19)

**Certain.** CK 6.228¹⁰(11)–(15) were added by Law XV-269 (2025), transposing Directive (EU)
2023/2673, which inserted CRD Art. 11a. They apply from **2026-06-19**.
[Infolex CK 6.228¹⁰](https://www.infolex.lt/ta/12755:str6.228-10)

- They apply to any distance contract **concluded through an electronic interface**, so to our web
  order form, whatever the payment method.
- The function must be **clearly visible and easy to reach**, labelled **„atsisakyti sutarties
  čia“** or equally unambiguous wording, and available **for the whole withdrawal period**.
- It must let the consumer send an online withdrawal statement with their **name**, the
  **identification of the contract** (for us, the voucher/order number) and **how they want the
  confirmation**.
- A confirm step is labelled **„patvirtinti sutarties atsisakymą“** or similar.
- The trader must **promptly send an acknowledgement on a durable medium** (email) stating the
  content of the withdrawal and the **date and time** it was submitted (6.228¹⁰(14)).

This is not optional and is easy to miss. It belongs in #57, and in #56 as a lifecycle transition.

## 4. VAT

### 4.1 Is podiatry VAT-exempt medical care?

- **PVM įstatymas Art. 20(1):** exempt are *„asmens ir visuomenės sveikatos priežiūros paslaugos,
  kurias teikia asmenys, atitinkamų teisės aktų nustatyta tvarka įgiję teisę teikti šias
  paslaugas“*, i.e. health-care services provided by persons who have acquired the right to provide
  them under the relevant legal acts. [Infolex PVMĮ 20](https://www.infolex.lt/ta/14401:str20)
- **VMI commentary on Art. 20:**
  - the purpose must be therapeutic; services for wellbeing or aesthetics are standard-rated;
  - a provider without the required licence or qualification can't use the exemption (example: a
    psychologist who is not a medical psychologist);
  - pool and sauna services without a doctor's recommendation are taxed.
- This implements VAT Directive Art. 132(1)(c), medical care "in the exercise of the medical and
  paramedical professions as defined by the Member State concerned"
  ([2006/112/EC](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32006L0112)).

**Reasonable reading (strong):** **not exempt.** Lithuania defines no podologist profession with a
right to provide health-care services (§3.1). The specialist is presented as a "foot and nail care
specialist", and several services are hygiene/cosmetic (*higieninė pėdų priežiūra*). The services are
therefore **standard-rated, 21 %**, once she is a VAT payer. The exemption would be available only if
the services were provided by a licensed health-care specialist or a licensed ASPĮ, with a medical
indication recorded. **Confirm with an accountant.** A written VMI explanation can be requested if
the client wants certainty.

### 4.2 Does VAT registration matter?

- **Registration threshold: 45 000 €** of consideration for supplies in Lithuania over the last 12
  months (PVMĮ Art. 71(2)). Exempt supplies are left out of the count.
  [Infolex PVMĮ 71](https://www.infolex.lt/ta/14401:str71) **Certain.**
- **Not VAT-registered (the likely case):** no VAT is charged on vouchers or services, there is no
  VAT invoice, and the voucher price is simply the amount. The SPV/MPV distinction only decides
  **when** voucher income counts toward the 45 000 €: an SPV at sale, an MPV at redemption.

### 4.3 Single-purpose vs multi-purpose voucher (Directive 2016/1065 → PVMĮ Art. 2 and 9¹)

**Certain:**

- **Kuponas** (PVMĮ Art. 2(13¹)): an instrument that must be accepted as consideration for goods or
  services, where the goods/services or the suppliers are named on it or in its terms.
  [Infolex PVMĮ 2](https://www.infolex.lt/ta/14401:str2)
- **Vienatipis kuponas** (single-purpose, Art. 2(39¹)): the place of supply **and** the VAT due are
  known when the voucher is issued. **Daugiatipis kuponas** (multi-purpose, Art. 2(7¹)): any other
  voucher.
- **Art. 9¹** ([Infolex PVMĮ 9¹](https://www.infolex.lt/ta/14401:str9-1), version from 2024-03-25):
  - each transfer of a single-purpose voucher **is** the supply of the underlying services, so VAT is
    due at sale, and redemption is not a separate supply;
  - transferring a multi-purpose voucher is **not** a supply, so VAT is due when it is redeemed for
    goods or services;
  - unredeemed single-purpose vouchers stay taxed at sale; unredeemed multi-purpose amounts are not
    a VAT object.
- **VMI examples:**
  - a voucher for a company's own **services and goods** is multi-purpose (Art. 2 commentary);
  - vouchers for **exempt** services (zoo, museum) can be single-purpose, because the treatment is
    known at issue;
  - a general gift card for any goods in a shop is not a supply at sale (Art. 14 commentary).

**Applied to PODOTORIUM (reasonable reading):**

| Voucher usable for | Classification | VAT (if registered) |
|---|---|---|
| clinic services only, all 21 %, supplied in LT | **single-purpose** | 21 % at sale; VAT invoice at sale |
| services **and** shop products, all 21 % | single-purpose (rate and place known) | at sale |
| services + products with **different** treatment (e.g. some exempt, some 21 %, or a reduced-rate product) | **multi-purpose** | at redemption, on what is actually taken |

The terms should say exactly what the voucher can be used for. That one sentence fixes the VAT
class, and it is also pre-contract item (1).

## 5. Documents: receipt or invoice, and when

- **Cash register:** required where payment is in cash or "by non-cash means using a payment
  instrument" at a point of sale. The exceptions are in Chapter IV of the Kasos aparatų diegimo ir
  naudojimo tvarkos aprašas (Government resolution No. 1283).
  [VMI](https://www.vmi.lt/evmi/kasos-aparat%C5%B3-ir-gryn%C5%B3j%C5%B3-pinig%C5%B3-pri%C4%97mimo-dokument%C5%B3-naudojimas)
  **Reasonable reading:** a credit transfer the buyer makes from their own bank is not a payment
  taken at a point of sale, so **no cash-register receipt** is needed for the online voucher sale.
  We could not fetch Chapter IV to confirm this. A **reception sale** paid in cash or by card does
  need the register or receipt the clinic already uses.
- **Not VAT-registered, natural person:** the income is recorded in the individual-activity journal,
  with the bank statement as the supporting document. **Reasonable reading:** the voucher and the
  confirmation email are the buyer's proof of purchase, and an invoice (*sąskaita faktūra*, no VAT)
  is issued **on request**, e.g. for a company buyer. **Ask an accountant** whether her regime needs
  a sales document for every sale.
- **VAT-registered:**
  - single-purpose: a **VAT invoice at sale**, since the supply is the transfer;
  - multi-purpose: **no** VAT invoice at sale, and the VAT document (cash receipt, or invoice on
    request) is issued at redemption, per VMI's shopping-centre example in the Art. 9¹ commentary.
- **MB / UAB:** every business transaction needs an accounting document (Buhalterinės apskaitos
  įstatymas). The voucher money is an **advance (liability)** until it is redeemed or expires; then
  it becomes revenue. **Ask an accountant.**
- **Stating the amount in words:** no rule found that requires it on a voucher or a non-VAT invoice.
  Not needed.

**When:** record the money **when it arrives** (cash basis, natural person). Issue documents at
payment, plus at redemption for an MPV. A coupon number that appears on the bank transfer reference,
the voucher and any invoice ties the trail together.

## 6. GDPR

The GDPR is [Regulation (EU) 2016/679](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679).
EUR-Lex blocked automated fetches this session (AWS challenge), so the article wording below is from
the published text, not re-fetched.

- **Buyer's first name and email:** Art. 6(1)(b), **necessary to perform the contract** (send payment
  instructions and the voucher, handle withdrawal and refunds). **Certain.**
- **Recipient's full name:** the recipient is not a party. The basis is **Art. 6(1)(f) legitimate
  interest**: personalising the gift and identifying the holder at the desk. The buyer's interest in
  a named gift and the clinic's interest in checking the holder outweigh a minimal intrusion.
  **Reasonable reading.** **Minimise:** the name only, no contact details, no health information
  about the recipient.
- **Informing the recipient (Art. 14):** data obtained from someone else must be explained to the
  data subject at the latest at the first communication with them (Art. 14(3)(b)). The voucher
  reaches the recipient through the buyer, so print **one privacy line and a link** on the voucher
  itself. **Reasonable reading.**
- **Is a podiatry voucher health data?** **Reasonable reading:** no. A gift voucher for "foot care"
  says nothing about a specific person's health. Don't let staff record health notes on the voucher
  record; those belong in the booking/visit.
- **Privacy notice for the buyer** (Art. 13): link it on the order form. No marketing consent should
  be bundled in, and no box pre-ticked.
- **Retention:**
  - **Accounting trail: 10 years.** Voucher number, amount, buyer name, order/payment/redemption
    dates and the payment reference support the income entry. Accounting documents are kept for 10
    years under the archives department's general document-retention index, which Buhalterinės
    apskaitos įstatymas Art. 19 points to. The tax-assessment limitation is shorter (Mokesčių
    administravimo įstatymas Art. 68: the current year plus 5). **Reasonable reading**; the 10-year
    item number was not re-fetched. **Ask an accountant.**
  - **Buyer email and recipient name:** needed while the voucher is live and during the withdrawal
    and complaint window. After the voucher is redeemed, expired or refunded and a buffer has passed
    (e.g. 12 months after closing, for disputes), **delete or anonymise** them. Keep only what the
    accounting trail needs. **Reasonable reading**, from Art. 5(1)(c) and (e).
  - The payer's IBAN arrives in the bank statement. **Don't copy it into the app.** Refunds are made
    from the bank.

VDAI has published no voucher-specific guidance that we could find.

## 7. Other things that shape the form, the coupon or the lifecycle

- **Language:** consumer information must be in Lithuanian (CK 6.228⁶). **Certain.**
- **Payment-services law:** a voucher usable only at one business falls under the PSD2
  "limited network" exclusion (Directive 2015/2366 Art. 3(k)). It is not e-money and needs no
  licence. **Reasonable reading**, not re-fetched.
- **Custom amount:** the total price must be stated before ordering. Set a minimum and maximum;
  there is no legal floor. The CK 6.228⁹ 25 € threshold applies only to off-premises contracts, not
  to distance ones.
- **Unpaid orders:** the law sets no payment deadline. State one, e.g. "unpaid orders are cancelled
  after 7 days" (pre-contract item (6)). Until payment the clinic has delivered nothing, so expiring
  an unpaid order cancels it with nothing to refund.
- **Forgery and double use:** not a legal rule, but the voucher is a bearer instrument of value.
  Use a unique number, check it at the desk, and mark it redeemed in one place.
- **Complaints:** the trader must answer a consumer's complaint. If unresolved, the consumer may go
  to VVTAT (out-of-court; VVTAT asks consumers to write to the trader first and allows 14 days for an
  answer). Name VVTAT on the page.

---

## Hard constraints (for the lifecycle and order-form tickets)

1. **The withdrawal right applies.** It runs 14 days from the order acceptance, with no reason
   needed. The refund goes back to the paying account within 14 days of the notice. Terms can't
   remove it. (CK 6.228¹⁰(1), (3); 6.228¹¹(2).)
2. **A withdrawal function on the site**, labelled „atsisakyti sutarties čia“:
   - available for the whole 14 days;
   - collects name + voucher/order number + confirmation channel;
   - a confirm step („patvirtinti sutarties atsisakymą“);
   - an emailed acknowledgement with the content and the date/time.

   (CK 6.228¹⁰(11)–(15), in force since 2026-06-19.)
3. **Order button wording**, e.g. „Užsakyti su prievole sumokėti“, with the voucher description,
   price and validity right above it. Otherwise the buyer owes nothing. (CK 6.228⁸(3).)
4. **Full pre-contract information** on the page, and again in the confirmation email (a durable
   medium):
   - seller identity, address, phone, email;
   - what the voucher covers and the price;
   - payment terms and the deadline;
   - the validity;
   - the withdrawal information + model form;
   - complaints and VVTAT.

   (CK 6.228⁷(1), 6.228⁸(6).)
5. **Validity stated before purchase**, on the page, in the email and on the voucher. Expiry is
   otherwise unenforceable. (VVTAT.)
6. **"Not exchangeable for money" must carve out the withdrawal right.** Refunds go to the **buyer**,
   not the recipient. (VVTAT 2025; CK 6.228¹⁰.)
7. **The voucher terms must say exactly what it can be used for.** That sets the VAT class
   (PVMĮ Art. 2(39¹), 9¹) and is pre-contract item (1).
8. **Recipient data minimised** (name only) **and informed** through a privacy line on the voucher.
   (GDPR Art. 5(1)(c), 14.)
9. **No bank account number of the payer stored in the app; no health notes on voucher records.**

## Recommended safe defaults

- **Validity: 12 months from issue**, multi-use until the balance runs out, transferable. Extension
  at the clinic's discretion; don't promise one.
- **Start of the 14 days:** the order-acknowledgement email (the acceptance). Show the deadline date
  in that email.
- **Use within the 14 days:** allowed. Either accept the small risk, or add the optional
  "use straight away" checkbox and record its wording and timestamp with the order.
- **Usable for:** services only (cleanest: a single-purpose voucher), or services and shop products.
  Make that a deliberate client decision.
- **Unpaid-order expiry:** 7 days, stated on the page and in the email.
- **Ask the client for:**
  - her tax regime (IV pažyma / VL / company) and identifier, for the seller-identity line;
  - whether she is VAT-registered;
  - whether any service is provided under a health-care licence.
- **Ask an accountant to confirm:**
  - not VAT-exempt;
  - no cash register for bank-transfer sales;
  - which sales document, if any, is needed per sale;
  - the 10-year retention.

## Sources

**Lithuanian law** (Infolex mirrors of the TAR consolidated texts; e-tar.lt and vvtat.lrv.lt block
automated access)

- Civilinis kodeksas (CK):
  - 6.228¹: https://www.infolex.lt/ta/12755:str6.228-1
  - 6.228⁶: https://www.infolex.lt/ta/12755:str6.228-6
  - 6.228⁷: https://www.infolex.lt/ta/12755:str6.228-7
  - 6.228⁸: https://www.infolex.lt/ta/12755:str6.228-8
  - 6.228⁹: https://www.infolex.lt/ta/12755:str6.228-9
  - 6.228¹⁰: https://www.infolex.lt/ta/12755:str6.228-10
  - 6.228¹¹: https://www.infolex.lt/ta/12755:str6.228-11
- PVM įstatymas (with VMI commentary):
  - Art. 2: https://www.infolex.lt/ta/14401:str2
  - Art. 9¹: https://www.infolex.lt/ta/14401:str9-1
  - Art. 14: https://www.infolex.lt/ta/14401:str14
  - Art. 20: https://www.infolex.lt/ta/14401:str20
  - Art. 71: https://www.infolex.lt/ta/14401:str71
- Mažųjų bendrijų įstatymas: https://www.infolex.lt/ta/158271
- Akcinių bendrovių įstatymas: https://www.infolex.lt/ta/68110
- Asmens sveikatos priežiūros praktikos įstatymas: https://www.infolex.lt/ta/613271

**Authorities**

- VVTAT, "Ko derėtų nepamiršti perkant dovanų kuponą?" (2019-01-25):
  https://vvtat.lrv.lt/lt/naujienos-ir-pranesimai-ziniasklaidai-377/ko-deretu-nepamirsti-perkant-dovanu-kupona-113/
- VVTAT, "Apie dovanų kuponus nuo pratęsimo iki pinigų grąžinimo" (2025-12-11):
  https://vvtat.lrv.lt/lt/naujienos-ir-pranesimai-ziniasklaidai-377/apie-dovanu-kuponus-nuo-pratesimo-iki-pinigu-grazinimo-0QI/
  (read via https://77.lt/dovanu-kuponai)
- VMI, cash registers:
  https://www.vmi.lt/evmi/kasos-aparat%C5%B3-ir-gryn%C5%B3j%C5%B3-pinig%C5%B3-pri%C4%97mimo-dokument%C5%B3-naudojimas
- Lietuvos podologų asociacija: https://podoasociacija.lt/apie-mus/

**EU law** (EUR-Lex blocked automated fetches this session)

- Consumer Rights Directive 2011/83/EU: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083
- Directive (EU) 2023/2673 (withdrawal function, CRD Art. 11a):
  https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32023L2673
- Patients' Rights Directive 2011/24/EU: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0024
- VAT Directive 2006/112/EC: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32006L0112
- Voucher Directive (EU) 2016/1065: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016L1065
- GDPR (EU) 2016/679: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679
- Regulation (EU) 2024/3228 (repeal of the ODR Regulation):
  https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R3228

## Open items / could not verify

- **Business form.** Inferred from the payee name only. Ask the client.
- **CK health-care exclusion article.** The LT wording exists, but we did not pin its article. It
  matters only if a licensed health-care provider is involved.
- **Podology's status.** No MN or licence found; the association says regulation is a goal. Recheck
  if the client says she holds a licence.
- **Cash-register Aprašas, Chapter IV** (the bank-transfer exception): not fetched.
- **Individual-activity and VL accounting rules** (journal, sales documents, cash vs accrual): VMI
  pages returned 404 to automated fetches. Ask an accountant.
- **10-year retention item** in the general document-retention index: not re-fetched.
- **VVTAT pages:** read through a secondary summary because of the 403. Read the originals.
- **The ODR repeal date** and the PSD2 limited-network exclusion: stated from the published texts,
  not re-fetched.

---

## What this means for the build

### #56: lifecycle, numbering, admin

- **States** need to cover withdrawal, not just pay → issue → redeem:
  - `ordered` → `paid` → `issued` → `redeemed` (or partly redeemed, if multi-use) / `expired`;
  - `withdrawn` (refund owed, then refunded) from `ordered`, `paid` or `issued`, within 14 days of
    the order acceptance;
  - `cancelled` for an unpaid order past its deadline.
- **Store the timestamps the law runs on:**
  - `orderedAt`: the acceptance, which starts the 14 days;
  - `paidAt`;
  - `issuedAt`;
  - `validUntil`: issue + 12 months, or whatever the client picks;
  - `withdrawnAt` and `refundedAt`, to show the refund was made within 14 days.
- **Withdrawal request handling:**
  - a submitted statement creates a record and sends the acknowledgement email at once;
  - staff see "refund owed by <date>" (notice + 14 days) and mark it refunded after making the bank
    transfer;
  - a redeemed voucher withdrawn within the 14 days is the edge case: decide with the client between
    accepting the risk and the optional "use straight away" consent.
- **Balance:** if the voucher is multi-use, keep the remaining amount and a redemption log (date,
  amount, staff). The log is also the multi-purpose-voucher VAT trail, if she ever registers for VAT.
- **Numbering (PD-YYYY-NNN):** no legal format rule. Keep it unique, gapless per year, never reused,
  and use it as the payment reference, so the bank statement, voucher and any invoice match.
  Reception sales share the sequence (already settled).
- **Retention job:** once a voucher is closed and a buffer has passed, null the buyer email and the
  recipient name. Keep the number, amount, dates, buyer first name and payment reference for 10
  years. This mirrors the reviews purge pattern.
- **Reporting** (map fog): an "outstanding value" view (issued, not redeemed, not expired) is the
  advance liability for an MB/UAB, and useful for anyone. Cheap to add once the states exist.
- **Desk check:** look up by number, show status, balance and validity, mark redeemed. Refuse
  `expired` and `withdrawn`.

### #57: order page, form, emails

- **The order page must carry the pre-contract information:**
  - seller identity: name and surname (or company and legal form, once the client confirms);
  - address, phone, email;
  - what the voucher covers, the amount, and the validity;
  - payment: bank transfer, deadline, voucher emailed once paid;
  - the withdrawal right + model form;
  - complaints → VVTAT;
  - "not exchangeable for money except the 14-day withdrawal right".
- **Directly above the button:** what it covers, the amount and the validity. **Button text:**
  „Užsakyti su prievole sumokėti“.
- **Form fields stay as specified** (amount, buyer's first name, email, recipient's full name). Add:
  - a privacy-notice link;
  - optionally the "use straight away" consent checkbox (unticked).

  Don't add marketing consent, don't pre-tick anything, and ask for nothing about the recipient
  beyond the name.
- **Order-acknowledgement email** (the durable-medium confirmation):
  - the payment instructions;
  - the order/voucher number as the payment reference;
  - the withdrawal deadline date;
  - the full terms + model withdrawal form, in the body or as a PDF attachment, **not just a link**;
  - a link to the withdrawal function.
- **Voucher email/PDF:**
  - number, amount, recipient name, validity date;
  - what it can be used for and how to book;
  - the clinic's identity and contacts;
  - "transferable / not exchangeable for money";
  - one privacy line + link (Art. 14).
- **New page: the withdrawal function.** A link labelled „Atsisakyti sutarties čia“, from the order
  page, the emails and the footer, available for 14 days per order:
  - fields: name, voucher/order number, email for the confirmation;
  - a confirm step „Patvirtinti sutarties atsisakymą“;
  - an immediate acknowledgement email with the content and the date/time.

  Reuse the reviews feature's honeypot and rate limiter (`src/lib/rateLimiter.ts`).
- **Reshaping flags for the map:**
  1. The withdrawal function and the withdrawal/refund states are **new scope** that the client's
     brief didn't mention.
  2. The seller-identity line and any invoice wording are **blocked on the client** confirming her
     business form.
  3. The validity period and "services only vs. services + products" are **client decisions** to
     make before the terms text is written.
  4. Have an accountant confirm the VAT and document points (§4–5) before launch. None of them
     blocks the build if she is not VAT-registered.
