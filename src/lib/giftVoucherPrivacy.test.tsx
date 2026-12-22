import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import GiftVouchersPrivacySection from '@/app/(app)/privatumo-politika/GiftVouchersPrivacySection'

/** The privacy policy's gift voucher section — spec #61, ticket G7 (#68). */

const text = (sellerIdentity?: string) =>
  renderToStaticMarkup(
    <GiftVouchersPrivacySection number={8} email="kuponai@example.lt" sellerIdentity={sellerIdentity} />,
  )
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

describe('gift voucher privacy section', () => {
  it('says what is collected, on what basis and for how long', () => {
    for (const part of ['8. Dovanų kuponai', 'Pirkėjo vardas ir el. pašto adresas', 'Gavėjo vardas ir pavardė',
      '1 dalies b punktas', '1 dalies c punktas', '1 dalies f punktas', 'praėjus 6 mėnesiams', 'saugome 10 metų', 'kuponai@example.lt']) {
      expect(text()).toContain(part)
    }
  })

  it('tells the recipient that the buyer gave their name', () => {
    expect(text()).toContain('Jūsų vardą ir pavardę mums nurodė kupono pirkėjas')
  })

  it('names the seller once the settings do', () => {
    expect(text()).not.toContain('Kuponus parduoda')
    expect(text('Vardenė Pavardenė, pažyma Nr. 000000')).toContain('atsako Vardenė Pavardenė, pažyma Nr. 000000.')
  })
})
