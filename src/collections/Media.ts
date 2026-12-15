import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
  upload: true,
  // Media is shown on the public site (blog images, specialist photos), so
  // anonymous visitors must read it. Writes keep Payload's default: logged-in only.
  access: {
    read: () => true,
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
