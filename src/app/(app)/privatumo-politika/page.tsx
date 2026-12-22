import type { Metadata } from 'next'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import styles from './PrivatumoPage.module.css'
import { SITE_URL } from '@/lib/constants'
import { resolveProfile } from '@/lib/profile'
import ReviewsPrivacySection from './ReviewsPrivacySection'
import GiftVouchersPrivacySection from './GiftVouchersPrivacySection'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  return {
    title: `Privatumo politika — ${resolveProfile().site.brandName}`,
    alternates: { canonical: `${SITE_URL}/privatumo-politika` },
  }
}

export default async function PrivatumoPage() {
  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })
  const openDays = (settings.openDays ?? []) as string[]
  // Each section shows only where its feature is on; "Kontaktai" comes last.
  const { reviews: showReviews, giftCards, site } = resolveProfile()
  const giftVouchersNumber = showReviews ? 9 : 8

  return (
    <>
      <Navigation />
      <main>
        <div className="container">
          <div className={styles.content}>
              <h1>Privatumo politika</h1>
              <p className={styles.updated}>
                Paskutinį kartą atnaujinta:{' '}
                {giftCards
                  ? '2026 m. gruodžio 22 d.'
                  : showReviews ? '2026 m. gruodžio 14 d.' : '2026 m. kovo 30 d.'}
              </p>

              <h2>1. Duomenų valdytojas</h2>
              <p>
                {site.dataController} adresu {settings.address}.<br />
                Kontaktinis el. paštas: <a href={`mailto:${settings.email}`}>{settings.email}</a>
              </p>

              <h2>2. Kokie asmens duomenys renkami</h2>
              <p>Registruodamiesi vizitui renkame šiuos duomenis:</p>
              <ul>
                <li>Vardas ir pavardė</li>
                <li>Telefono numeris</li>
                <li>El. pašto adresas</li>
                <li>Pastabos apie vizitą (jei pateikiamos)</li>
              </ul>

              <h2>3. Duomenų tvarkymo tikslas</h2>
              <p>
                Jūsų asmens duomenys tvarkomi išimtinai vizitų valdymo tikslais: vizito
                patvirtinimui, priminimams siųsti bei susisiekti dėl su vizitu susijusių
                klausimų.
              </p>

              <h2>4. Duomenų saugojimo terminas</h2>
              <p>
                Asmens duomenys saugomi 2 (dvejus) metus nuo vizito datos, po to ištrinami.
              </p>

              <h2>5. Jūsų teisės</h2>
              <p>Turite teisę:</p>
              <ul>
                <li>
                  <strong>Susipažinti</strong> — gauti informaciją apie jūsų turimus duomenis.
                </li>
                <li>
                  <strong>Ištaisyti</strong> — prašyti ištaisyti netikslius duomenis.
                </li>
                <li>
                  <strong>Ištrinti</strong> — prašyti ištrinti jūsų asmens duomenis
                  (&bdquo;teisė būti pamirštam&ldquo;).
                </li>
              </ul>
              <p>
                Norėdami pasinaudoti šiomis teisėmis, susisiekite el. paštu:{' '}
                <a href={`mailto:${settings.email}`}>{settings.email}</a>.
              </p>

              <h2>6. Duomenų perdavimas trečiosioms šalims</h2>
              <p>
                Jūsų duomenys nėra parduodami, nuomojami ar perduodami trečiosioms šalims
                rinkodaros tikslais. Duomenys gali būti perduodami tik tuomet, jei to
                reikalauja teisės aktai.
              </p>

              <h2>7. Slapukai</h2>
              <p>
                Ši svetainė nenaudoja rinkodaros ar sekimo slapukų. Galimi tik techniniai
                slapukai, reikalingi svetainės veikimui.
              </p>

              {showReviews && <ReviewsPrivacySection number={8} email={settings.email} />}
              {giftCards && (
                <GiftVouchersPrivacySection
                  number={giftVouchersNumber}
                  email={settings.email}
                  sellerIdentity={settings.giftVouchers?.sellerIdentity}
                />
              )}

              <h2>{giftVouchersNumber + (giftCards ? 1 : 0)}. Kontaktai ir skundai</h2>
              <p>
                Klausimais dėl asmens duomenų tvarkymo kreipkitės el. paštu{' '}
                <a href={`mailto:${settings.email}`}>{settings.email}</a>. Jei manote, kad
                jūsų teisės pažeistos, turite teisę pateikti skundą Valstybinei duomenų
                apsaugos inspekcijai (
                <a
                  href="https://vdai.lrv.lt"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  vdai.lrv.lt
                </a>
                ).
              </p>
            </div>
        </div>
      </main>
      <Footer
        phone={settings.phone}
        email={settings.email}
        address={settings.address}
        workingHoursStart={settings.workingHoursStart}
        workingHoursEnd={settings.workingHoursEnd}
        openDays={openDays}
      />
    </>
  )
}
