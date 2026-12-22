import { buildConfig } from 'payload'
import { s3Storage } from '@payloadcms/storage-s3'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { lt } from '@payloadcms/translations/languages/lt'
import path from 'path'
import { fileURLToPath } from 'url'

import { Users } from './src/collections/Users'
import { Media } from './src/collections/Media'
import { Services } from './src/collections/Services'
import { BlogPosts } from './src/collections/BlogPosts'
import { Bookings } from './src/collections/Bookings'
import { AvailabilityWindows } from './src/collections/AvailabilityWindows'
import { AuditLog } from './src/collections/AuditLog'
import { Practitioners } from './src/collections/Practitioners'
import { PractitionerSchedules } from './src/collections/PractitionerSchedules'
import { PractitionerTimeOff } from './src/collections/PractitionerTimeOff'
import { Clients } from './src/collections/Clients'
import { Reviews } from './src/collections/Reviews'
import { GiftVouchers } from './src/collections/GiftVouchers'
import { ClinicSettings } from './src/globals/ClinicSettings'
import { registersPractitioners, resolveProfile } from './src/lib/profile'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Resolve the clinic profile once at boot (map #14 / ticket #15). Unset →
// siauliai (the live deploy, untouched); an unrecognised value throws here.
const profile = resolveProfile()

// Collection registration derives from the profile's flags — there is no
// separately maintained list. Shared collections are always registered; later
// Vilnius tickets slot their clinic-specific collections into the matching
// flag below (e.g. `...(profile.multiPractitioner ? [Practitioners] : [])`).
// Admin navigation follows the registered set, so it is flag-driven too. Under
// `siauliai` the Vilnius booking flags are off; `reviews` adds `practitioners`
// (its table already exists, empty, via the shared migration chain).
const collections = [
  Users,
  Media,
  Services,
  BlogPosts,
  Bookings,
  AvailabilityWindows,
  AuditLog,
  // Specialistai: bookable people (multiPractitioner) and/or review targets
  // (reviews). On Šiauliai only the latter applies — see Practitioners.ts.
  ...(registersPractitioners(profile) ? [Practitioners] : []),
  ...(profile.scheduleMode === 'grafikas' ? [PractitionerSchedules, PractitionerTimeOff] : []),
  ...(profile.clients ? [Clients] : []),
  // Atsiliepimai (map #37): per-specialist patient reviews.
  ...(profile.reviews ? [Reviews] : []),
  // Dovanų kuponai (spec #61).
  ...(profile.giftCards ? [GiftVouchers] : []),
]

const configPromise = buildConfig({
  admin: {
    user: Users.slug,
    components: {
      afterDashboard: ['@/components/admin/WeekSchedule#WeekScheduleAfterDashboard'],
    },
  },
  i18n: {
    supportedLanguages: { lt },
    fallbackLanguage: 'lt',
  },
  plugins: [
    s3Storage({
      // S3/R2 is the storage backend in every real deploy (both clinics set
      // S3_BUCKET). With no bucket configured — the devcontainer, tests, the
      // scratch-DB seed boot — the plugin is disabled so media falls back to
      // Payload's local-disk upload handler (otherwise the plugin disables local
      // storage and any media write fails). Not schema-neutral since Payload
      // 3.90: when enabled, the plugin adds `media._objectKey`, so check schema
      // changes with S3_BUCKET set as well (migration 20261222_180000).
      enabled: Boolean(process.env.S3_BUCKET),
      collections: {
        media: true,
      },
      bucket: process.env.S3_BUCKET || '',
      config: {
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
        region: 'auto',
        endpoint: process.env.S3_ENDPOINT || '',
        forcePathStyle: true,
      },
    }),
  ],
  collections,
  globals: [ClinicSettings],
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
  }),
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  upload: {
    limits: {
      fileSize: 5_000_000, // 5 MB
    },
  },
  // Seeding dispatches to the active profile's seed. The Šiauliai dataset
  // (users, ClinicSettings, service catalog) lives verbatim in `siauliaiSeed`;
  // Vilnius seeds from `vilniusSeed`. A fresh Šiauliai DB therefore seeds
  // identically to before this change.
  onInit: async (payload) => {
    await profile.seed(payload)
  },
})

export default configPromise
