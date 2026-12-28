import type { CollectionConfig } from 'payload'
import { adminOnly } from '../lib/access'

export const Media: CollectionConfig = {
  slug: 'media',
  upload: true,
  // Media is shown on the public site (blog images, specialist photos), so
  // anonymous visitors must read it. Create and update keep Payload's default
  // (logged-in only); deleting is the admin's.
  access: {
    read: () => true,
    delete: adminOnly,
  },
  labels: {
    singular: 'Nuotrauka',
    plural: 'Nuotraukos',
  },
  admin: {
    useAsTitle: 'filename',
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Alternatyvus tekstas',
      admin: {
        description: 'Alternatyvus tekstas (privaloma prieinamumui)',
      },
    },
  ],
}
