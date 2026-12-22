import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { loadGiftVoucherOffer } from '@/lib/giftVoucherOrder'
import { resolveProfile } from '@/lib/profile'
import NavigationClient from './NavigationClient'

/**
 * Server wrapper: the clinic profile is server-only (env var), so it is read
 * here and the brand handed to the client nav. Šiauliai sets no wordmark, so it
 * renders the Baltic Foot logo exactly as before.
 *
 * The gift voucher item shows only while the order page is up; a clinic without
 * gift vouchers never makes that query.
 */
export default async function Navigation() {
  const { giftCards, site } = resolveProfile()
  const giftVouchers =
    giftCards !== false && (await loadGiftVoucherOffer(await getPayload({ config: configPromise }))) !== null
  return <NavigationClient wordmark={site.wordmark} giftVouchers={giftVouchers} />
}
