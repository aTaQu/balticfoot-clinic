import type { Access, FieldAccess } from 'payload'

/**
 * Role checks shared by collections, globals and the admin API routes.
 *
 * `admin` runs the clinic; `staff` edits site content and never sees patient
 * data (docs/DECISIONS.md, "Roles"). These rules bind the admin UI and REST API.
 * Server code (public pages, online booking, seeds, crons) uses the local API,
 * which bypasses them.
 */
export function isAdmin(user: unknown): boolean {
  return (user as { role?: unknown } | null | undefined)?.role === 'admin'
}

export const adminOnly: Access = ({ req }) => isAdmin(req.user)

export const adminOnlyField: FieldAccess = ({ req }) => isAdmin(req.user)

export const loggedIn: Access = ({ req }) => Boolean(req.user)

/** `users` only: an admin reaches every record, anyone else just their own. */
export const adminOrSelf: Access = ({ req }) => {
  if (isAdmin(req.user)) return true
  return req.user ? { id: { equals: req.user.id } } : false
}
