import { resolveProfile } from '@/lib/profile'
import NavigationClient from './NavigationClient'

/**
 * Server wrapper: the clinic profile is server-only (env var), so it is read
 * here and the brand handed to the client nav. Šiauliai sets no wordmark, so it
 * renders the Baltic Foot logo exactly as before.
 */
export default function Navigation() {
  return <NavigationClient wordmark={resolveProfile().site.wordmark} />
}
