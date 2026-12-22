import type { CollectionConfig } from 'payload'
import { adminOnly, adminOnlyField, adminOrSelf } from '../lib/access'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  labels: {
    singular: 'Vartotojas',
    plural: 'Vartotojai',
  },
  admin: {
    useAsTitle: 'name',
  },
  // Everyone keeps their own name, email and password; accounts are the admin's.
  access: {
    read: adminOrSelf,
    create: adminOnly,
    update: adminOrSelf,
    delete: adminOnly,
    unlock: adminOnly,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Vardas',
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'staff',
      label: 'Rolė',
      access: { create: adminOnlyField, update: adminOnlyField },
      options: [
        { label: 'Administratorius', value: 'admin' },
        { label: 'Personalas', value: 'staff' },
      ],
    },
  ],
}
