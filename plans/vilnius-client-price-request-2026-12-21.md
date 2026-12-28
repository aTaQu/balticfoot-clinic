# Vilnius price request, 2026-12-21: apply after the fix merges

Branch `fix/vilnius-price-table-from-admin` (commit `02b144a`) makes the
homepage price table read the admin and stops the seed from overwriting prices.
After it merges to `main` and deploys, make the live table match what the client
asked for below.

## The client's request (verbatim, relayed by David)

> Koregavome kelias kainas, reikėtų pakeisti podotorium.lt kainų lentelėje:
>
> * Pirminė podologo konsultacija: 50 € (įskaičiuojama į procedūros kainą, jei procedūra atliekama tą patį vizitą)
> * Higieninė pėdų priežiūra: 65 €
> * Probleminių pėdų priežiūra: 90 €
> * Hiperkeratozės priežiūra: 70 €
> * Grybelio pažeistų nagų valdymas: 50 € (1-2 nagai), 70 € (3 ir daugiau)
> * Įaugusio nago korekcija: nuo 60 €, antras nagas +30 €
> * Korekcinės nagų sistemos: nuo 60 € už nagą
>
> Kitos kainos ir trukmės lieka tokios pačios. Jei registracijos sistemoje irgi
> suvestos kainos, prašau pakeisk ir ten, jei gali

## Where the live data stands (read 2026-12-21)

She saved the numbers herself in the live admin between 15:01 and 15:03 UTC
(snapshot: `vilnius-services-snapshot-2026-12-21.tsv`). A deploy of `main` at
16:26 UTC, before this fix, ran the old seed and reset her six prices. The fix's
one-time backfill writes them back on its first boot. The booking wizard reads
the same rows, so "registracijos sistema" gets them too.

| Service (slug) | She asked | `price` she saved | Number OK? | Wording, applied by the one-time backfill on deploy |
|---|---|---|---|---|
| Pirminė podologo konsultacija (`konsultacija`) | 50 € (įskaičiuojama…) | 50 | yes | note "įskaičiuojama į procedūros kainą, jei procedūra atliekama tą patį vizitą" (parentheses dropped: it prints as its own line) |
| Higieninė pėdų priežiūra (`higienine-pedu-prieziura`) | 65 € | 65 | yes | — |
| Probleminių pėdų priežiūra (`medicininis-pedikiuras`) | 90 € | 90 | yes | — |
| Hiperkeratozės priežiūra (`hiperkeratozes-prieziura`) | 70 € | 70 | yes | — |
| Grybelio pažeistų nagų valdymas (`nagu-grybelio-gydymas`) | 50 € (1-2 nagai), 70 € (3 ir daugiau) | 50 | yes | note "(1-2 nagai), 70 € (3 ir daugiau)" |
| Įaugusio nago korekcija (`iaugusio-nago-gydymas`) | nuo 60 €, antras nagas +30 € | 60 | yes | "nuo" ticked, note "antras nagas +30 €" |
| Korekcinės nagų sistemos (`korekcines-nagu-sistemos`) | nuo 60 € už nagą | 60 | yes | "nuo" ticked, note "už nagą" |

"Kitos kainos ir trukmės lieka tokios pačios": every other row in the snapshot
already equals the client doc. The backfill also restores the doc's wording on
two of them: Traumuoto nago korekcija "nuo 60 €" + "už nagą", Nago protezavimas
"nuo 50 €".

## How it's handled

David chose a "nuo" checkbox plus a note after the price. Her wording is in
`src/lib/services-catalog.vilnius.ts` and is written to the live rows by the
seed's one-time backfill on the first boot after deploy, so no hand edits on
the live admin. Verified on a scratch copy of the live rows.

## After deploy: checklist

1. Read live `/api/services`: every `price`/`duration` still equals the
   snapshot, and the seven rows above carry the "nuo"/note shown.
2. Load the homepage and compare each "Paslaugos ir kainos" row with her request.
3. If any row is wrong, fix it in /admin (ask David first).
