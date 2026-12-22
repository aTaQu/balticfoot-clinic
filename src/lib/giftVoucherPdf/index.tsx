import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import sharp from 'sharp'
import { formatDateLT } from '../format'
import { formatEuros } from '../giftVoucherRules'

/**
 * The coupon itself: a one-page A5 landscape PDF, prototype variant B (#58;
 * spec #61 "Coupon PDF", ticket G4 #65). The recipient holds it, so it takes no
 * buyer details and no withdrawal link: neither is among its inputs.
 *
 * Load this module with a dynamic import, so a clinic without gift vouchers
 * never loads the PDF library.
 */

export interface GiftVoucherPdfData {
  number: string
  amount: number
  /** Printed exactly as entered, never declined. */
  recipientName: string
  covers: string
  /** YYYY-MM-DD */
  validUntil: string
  phone: string
  address: string
  openingHours: string
  sellerIdentity?: string | null
  siteUrl: string
  brand: { name: string; tagline: string }
}

// process.cwd() is the app root (/app in the image, which ships src/ and public/).
const FONTS = path.join(process.cwd(), 'src', 'lib', 'giftVoucherPdf', 'fonts')
const PHOTO = path.join(process.cwd(), 'public', 'images', 'vilnius', 'registratura.webp')

// The site's own typefaces, embedded because the PDF standard fonts have no
// Lithuanian letters.
Font.register({ family: 'Cormorant Garamond', src: path.join(FONTS, 'CormorantGaramond-SemiBold.ttf') })
Font.register({
  family: 'DM Sans',
  fonts: [
    { src: path.join(FONTS, 'DMSans-Regular.ttf') },
    { src: path.join(FONTS, 'DMSans-SemiBold.ttf'), fontWeight: 600 },
  ],
})
// Never hyphenate: the library would break Lithuanian words by English rules.
Font.registerHyphenationCallback((word) => [word])

/** The library reads JPEG and PNG only; converted once per process. */
let photo: Promise<Buffer> | undefined
function loadPhoto(): Promise<Buffer> {
  photo ??= readFile(PHOTO)
    .then((file) => sharp(file).resize(700, 1300, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer())
    .catch((err) => {
      photo = undefined
      throw err
    })
  return photo
}

const SOIL = '#2C2420'
const STONE = '#6B5E52'
const TERRA = '#B5673D'
const SAGE = '#6F8472'

const s = StyleSheet.create({
  page: { flexDirection: 'row', fontFamily: 'DM Sans', fontSize: 9, lineHeight: 1.4, color: STONE },
  side: { width: '38%', height: '100%' },
  photo: { position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' },
  brand: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: SOIL, color: '#FFFFFF', padding: '12 18' },
  brandName: { fontFamily: 'Cormorant Garamond', fontSize: 17, letterSpacing: 2.5, lineHeight: 1.2 },
  brandTagline: { fontSize: 7.5, letterSpacing: 1.5, color: '#E8DDD0' },
  main: { width: '62%', height: '100%', padding: '24 26 18' },
  kind: { fontSize: 10, fontWeight: 600, color: SAGE },
  amount: { fontFamily: 'Cormorant Garamond', fontSize: 46, lineHeight: 1.1, color: TERRA, marginBottom: 10 },
  name: { fontFamily: 'Cormorant Garamond', lineHeight: 1.15, color: SOIL, marginBottom: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
  fact: { width: '50%', paddingRight: 10, marginBottom: 7 },
  value: { fontWeight: 600, color: SOIL },
  how: { fontSize: 8, marginTop: 2 },
  seller: { marginTop: 'auto', paddingTop: 5, borderTop: '0.5 solid #D9D2CA', fontSize: 7 },
})

/** Long names shrink rather than push the rest off the page. */
function nameSize(name: string): number {
  if (name.length <= 24) return 24
  return name.length <= 48 ? 18 : 13
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.fact}>
      <Text>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  )
}

export async function renderGiftVoucherPdf(d: GiftVoucherPdfData): Promise<Buffer> {
  const site = d.siteUrl.replace(/^https?:\/\//, '')
  return renderToBuffer(
    <Document title={`Dovanų kuponas ${d.number}`} author={d.brand.name} language="lt">
      <Page size="A5" orientation="landscape" wrap={false} style={s.page}>
        <View style={s.side}>
          <Image src={{ data: await loadPhoto(), format: 'jpg' }} style={s.photo} />
          <View style={s.brand}>
            <Text style={s.brandName}>{d.brand.name}</Text>
            <Text style={s.brandTagline}>{d.brand.tagline}</Text>
          </View>
        </View>
        <View style={s.main}>
          <Text style={s.kind}>{`Dovanų kuponas ${d.number}`}</Text>
          <Text style={s.amount}>{formatEuros(d.amount)}</Text>
          <Text>Skiriama</Text>
          <Text style={[s.name, { fontSize: nameSize(d.recipientName) }]}>{d.recipientName}</Text>
          <Text>{`Kuponas skirtas ${d.covers}.`}</Text>
          <View style={s.facts}>
            <Fact label="Galioja iki" value={formatDateLT(d.validUntil)} />
            <Fact label="Registracija" value={d.phone} />
            <Fact label="Adresas" value={d.address} />
            <Fact label="Darbo laikas" value={d.openingHours} />
          </View>
          <Text style={s.how}>
            {`Užsiregistruokite telefonu arba svetainėje ${site}/rezervacija, o atvykę parodykite šį kuponą, atspausdintą arba telefone. Visa suma panaudojama iš karto, likutis negrąžinamas.`}
          </Text>
          <View style={s.seller}>
            {d.sellerIdentity ? <Text>{`Pardavėjas: ${d.sellerIdentity}`}</Text> : null}
            {/* The recipient never sees the order page, so the coupon has to say it (GDPR Art. 14). */}
            <Text>{`Gavėjo vardą nurodė pirkėjas. Kaip tvarkome duomenis: ${site}/privatumo-politika`}</Text>
          </View>
        </View>
      </Page>
    </Document>,
  )
}
